import json
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import text

from app.db.database import Base, SessionLocal, engine, normalize_database_url
from app.db.models import ConsultationReport, Message
from app.db.seed import seed_doctors
from app.main import app


@pytest.fixture(scope="module")
def client() -> TestClient:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_doctors(db)
    finally:
        db.close()
    return TestClient(app)


def test_neon_url_normalization() -> None:
    assert (
        normalize_database_url("postgres://user:pass@ep-test.neon.tech/neondb?sslmode=require")
        == "postgresql+psycopg://user:pass@ep-test.neon.tech/neondb?sslmode=require"
    )
    assert (
        normalize_database_url("postgresql://user:pass@ep-test.neon.tech/neondb?sslmode=require")
        == "postgresql+psycopg://user:pass@ep-test.neon.tech/neondb?sslmode=require"
    )


def test_list_seeded_doctors(client: TestClient) -> None:
    res = client.get("/doctors")
    assert res.status_code == 200
    doctors = res.json()
    assert len(doctors) >= 3
    names = {d["name"] for d in doctors}
    assert {"Dr. Arjun Mehra", "Dr. Priya Sharma", "Dr. Kavya Iyer"} <= names
    images = {d["image_url"] for d in doctors}
    assert {"/doctors/gp.png", "/doctors/pediatrician.png", "/doctors/dermatologist.png"} <= images


def test_start_history_and_patient_consultations(client: TestClient) -> None:
    doctors = client.get("/doctors").json()
    gp = next(d for d in doctors if d["name"] == "Dr. Arjun Mehra")

    start_res = client.post(
        "/consult/start",
        json={"doctor_id": gp["id"], "patient_id": "patient-test-001"},
    )
    assert start_res.status_code == 200
    consult = start_res.json()
    assert consult["status"] == "active"
    consult_id = consult["id"]

    hist_res = client.get(f"/consult/{consult_id}/history")
    assert hist_res.status_code == 200
    assert hist_res.json()["consultation"]["doctor_name"] == "Dr. Arjun Mehra"
    assert hist_res.json()["messages"] == []

    list_res = client.get("/patients/patient-test-001/consultations")
    assert list_res.status_code == 200
    ids = {c["id"] for c in list_res.json()}
    assert consult_id in ids


def test_health_data_encrypted_at_rest(client: TestClient) -> None:
    doctors = client.get("/doctors").json()
    consult_id = client.post(
        "/consult/start",
        json={"doctor_id": doctors[0]["id"], "patient_id": "patient-enc-001"},
    ).json()["id"]

    secret_symptom = "Patient reports mild fever 101F for 2 days"
    secret_report = {"chiefComplaint": "Mild fever", "urgency": "low"}

    db = SessionLocal()
    try:
        db.add(Message(consultation_id=consult_id, role="patient", text=secret_symptom))
        db.add(
            ConsultationReport(
                consultation_id=consult_id,
                report_json=json.dumps(secret_report),
            )
        )
        db.commit()

        # Verify raw database column does NOT store plaintext
        raw_msg = db.execute(
            text("SELECT text FROM messages WHERE consultation_id = :cid"),
            {"cid": consult_id},
        ).scalar_one()
        assert raw_msg != secret_symptom
        assert "101F" not in raw_msg

        raw_rep = db.execute(
            text("SELECT report_json FROM reports WHERE consultation_id = :cid"),
            {"cid": consult_id},
        ).scalar_one()
        assert "Mild fever" not in raw_rep
    finally:
        db.close()

    # Verify API decrypts transparently on read
    hist = client.get(f"/consult/{consult_id}/history").json()
    assert hist["messages"][0]["text"] == secret_symptom

    rep = client.get(f"/consult/{consult_id}/report").json()
    assert rep["report"]["chiefComplaint"] == "Mild fever"


def test_text_turn_and_end_report_flow(client: TestClient) -> None:
    doctors = client.get("/doctors").json()
    gp = next(d for d in doctors if d["name"] == "Dr. Arjun Mehra")

    consult_id = client.post(
        "/consult/start",
        json={"doctor_id": gp["id"], "patient_id": "patient-turn-001"},
    ).json()["id"]

    # Turn 1
    t1 = client.post(
        f"/consult/{consult_id}/turn",
        data={"text": "I have mild fever and headache since yesterday"},
    )
    assert t1.status_code == 200
    body1 = t1.json()
    assert body1["emergency"] is False
    assert body1["patientText"] == "I have mild fever and headache since yesterday"
    assert len(body1["reply"]) > 10

    # End consultation and generate report
    end_res = client.post(f"/consult/{consult_id}/end")
    assert end_res.status_code == 200
    end_body = end_res.json()
    assert end_body["status"] == "completed"
    report = end_body["report"]
    for key in (
        "chiefComplaint",
        "symptoms",
        "duration",
        "relevantHistory",
        "possibleCauses",
        "adviceGiven",
        "redFlagsToWatch",
        "recommendedFollowUp",
        "urgency",
        "disclaimer",
    ):
        assert key in report

    # Subsequent turn on completed consultation must fail with 400
    t_after = client.post(
        f"/consult/{consult_id}/turn",
        data={"text": "Hello again"},
    )
    assert t_after.status_code == 400

    # Download consultation report as PDF
    pdf_res = client.get(f"/consult/{consult_id}/report/pdf")
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"].startswith("application/pdf")
    assert pdf_res.content[:4] == b"%PDF"


def test_emergency_escalation_english_and_hinglish(client: TestClient) -> None:
    doctors = client.get("/doctors").json()
    gp = next(d for d in doctors if d["name"] == "Dr. Arjun Mehra")

    for phrase in ("I have severe chest pain", "Mujhe seene me dard aur saans nahi aa rahi"):
        consult_id = client.post(
            "/consult/start",
            json={"doctor_id": gp["id"], "patient_id": "patient-emg-001"},
        ).json()["id"]

        res = client.post(f"/consult/{consult_id}/turn", data={"text": phrase})
        assert res.status_code == 200
        body = res.json()
        assert body["emergency"] is True
        assert "108" in body["message"]

        hist = client.get(f"/consult/{consult_id}/history").json()
        assert hist["consultation"]["status"] == "escalated"


def test_voice_audio_turn_with_stt_and_tts(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    import base64
    from app.services.ai_provider import get_ai_provider

    provider = get_ai_provider()

    async def fake_stt(*, audio_bytes: bytes, filename: str, content_type: str) -> str:
        assert audio_bytes == b"WEBM_FAKE_AUDIO"
        return "My child has mild cough since morning"

    async def fake_tts(*, text: str, voice: str) -> str:
        assert voice == "nova"
        return base64.b64encode(b"FAKE_MP3_BYTES").decode("ascii")

    monkeypatch.setattr(provider, "speech_to_text", fake_stt)
    monkeypatch.setattr(provider, "text_to_speech", fake_tts)

    doctors = client.get("/doctors").json()
    ped = next(d for d in doctors if d["name"] == "Dr. Priya Sharma")
    consult_id = client.post(
        "/consult/start",
        json={"doctor_id": ped["id"], "patient_id": "patient-voice-001"},
    ).json()["id"]

    res = client.post(
        f"/consult/{consult_id}/turn",
        files={"audio": ("recording.webm", b"WEBM_FAKE_AUDIO", "audio/webm")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["emergency"] is False
    assert body["patientText"] == "My child has mild cough since morning"
    assert "age" in body["reply"].lower()
    assert base64.b64decode(body["audio"]) == b"FAKE_MP3_BYTES"


@pytest.mark.anyio
async def test_groq_gemini_elevenlabs_provider_routing(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import base64
    from app.config import get_settings
    from app.services.ai_provider import AIProviderService

    settings = get_settings()
    monkeypatch.setattr(settings, "groq_api_key", "gsk_test_key")
    monkeypatch.setattr(settings, "gemini_api_key", "AIza_test_key")
    monkeypatch.setattr(settings, "elevenlabs_api_key", "xi_test_key")

    called_urls: list[str] = []

    class FakeResp:
        def __init__(self, payload=None, content: bytes = b"") -> None:
            self._payload = payload
            self.content = content
            self.status_code = 200

        def raise_for_status(self) -> None:
            return None

        def json(self):
            return self._payload

    class FakeClient:
        def __init__(self, *args, **kwargs) -> None:
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return None

        async def post(self, url: str, **kwargs):
            called_urls.append(url)
            if "api.groq.com" in url:
                return FakeResp({"text": "I have mild fever"})
            if "generativelanguage.googleapis.com" in url:
                return FakeResp(
                    {
                        "candidates": [
                            {"content": {"parts": [{"text": "How long have you had this fever?"}]}}
                        ]
                    }
                )
            if "api.elevenlabs.io" in url:
                return FakeResp(content=b"ELEVEN_MP3")
            raise AssertionError(f"Unexpected URL: {url}")

    import app.services.ai_provider as ai_mod

    monkeypatch.setattr(ai_mod.httpx, "AsyncClient", FakeClient)

    svc = AIProviderService()
    transcript = await svc.speech_to_text(audio_bytes=b"X" * 3000)
    reply = await svc.chat_reply(
        doctor_name="Dr. Arjun Mehra",
        specialty="General Physician",
        system_prompt="You are Dr. Arjun Mehra",
        history=[],
        patient_text=transcript,
    )
    audio_b64 = await svc.text_to_speech(text=reply, voice="onyx")

    assert transcript == "I have mild fever"
    assert reply == "How long have you had this fever?"
    assert base64.b64decode(audio_b64) == b"ELEVEN_MP3"
    assert any("api.groq.com/openai/v1/audio/transcriptions" in u for u in called_urls)
    assert any("generativelanguage.googleapis.com" in u for u in called_urls)
    assert any("api.elevenlabs.io/v1/text-to-speech/" in u for u in called_urls)
