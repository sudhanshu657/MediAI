import base64
import json
import logging
from typing import Optional
import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)

DEFAULT_DISCLAIMER = "AI-generated guidance, not a medical diagnosis or prescription."


def _fallback_chat_reply(
    doctor_name: str,
    specialty: str,
    history: list[dict[str, str]],
    patient_text: str,
) -> str:
    """Safe, warm, specialty-aware deterministic fallback when no LLM API key is configured."""
    lower = patient_text.lower()
    turns_so_far = len([m for m in history if m["role"] == "patient"])

    if "pediatric" in specialty.lower():
        if turns_so_far == 0:
            return (
                f"Hello, I am {doctor_name}, a virtual {specialty}. "
                "Could you tell me your child's age and approximate weight first? "
                "Also, how long have they had these symptoms and do they have a fever?"
            )
        if any(k in lower for k in ("month", "newborn", "infant")) and "fever" in lower:
            return (
                "If a baby under 3 months old has a fever, please go to the nearest hospital or call 108/112 right away for an urgent checkup. "
                "Do not give any fever medicine without a doctor examining the baby first."
            )
        return (
            "Thank you for sharing that. Keep your child hydrated with small sips of water or ORS, dress them lightly, and monitor their temperature. "
            "For any children's medicine, please check the package label or confirm the exact dose with a pharmacist or pediatrician, and visit a clinic if they seem unusually drowsy or refuse fluids."
        )

    if "dermatolog" in specialty.lower():
        if turns_so_far == 0:
            return (
                f"Hello, I am {doctor_name}, a virtual {specialty}. "
                "Can you describe the skin issue's colour, approximate size, and whether it is spreading or painful? "
                "Also let me know how long it has been there and if you have any fever or allergies."
            )
        if "fever" in lower and ("spread" in lower or "red" in lower):
            return (
                "Spreading redness along with a fever needs to be examined in person by a doctor today. "
                "Please avoid applying any leftover creams or steroid ointments and visit a nearby clinic promptly."
            )
        return (
            "Keep the area clean, dry, and cool, and avoid scratching or using harsh soaps or unprescribed steroid creams. "
            "A mild soothing moisturizer or calamine lotion can help itching, and you should see a dermatologist if it spreads or worsens over the next 2–3 days."
        )

    # General Physician default
    if turns_so_far == 0:
        return (
            f"Hello, I am {doctor_name}, a virtual {specialty}. "
            "How old are you, and how long have you been experiencing this? "
            "Please also let me know if you have a fever, any existing conditions like BP or diabetes, or any allergies."
        )
    return (
        "Thank you for those details—this could be due to a common viral infection or mild inflammation, though only an in-person exam can confirm. "
        "Focus on rest, warm fluids, and simple home care, and you may ask a pharmacist about a basic over-the-counter pain or fever reliever if appropriate for you. "
        "If symptoms worsen, high fever persists beyond 2–3 days, or you feel breathless, please see a doctor or call 108/112."
    )


def _fallback_report_json(
    specialty: str,
    status: str,
    transcript: list[dict[str, str]],
) -> dict:
    patient_msgs = [m["text"] for m in transcript if m["role"] == "patient"]
    doctor_msgs = [m["text"] for m in transcript if m["role"] == "doctor"]
    chief = patient_msgs[0][:160] if patient_msgs else "General health inquiry"

    joined_patient = " ".join(patient_msgs).lower()
    symptoms = [
        kw
        for kw in ("fever", "cough", "cold", "pain", "headache", "rash", "itching", "vomiting", "weakness")
        if kw in joined_patient
    ]

    urgency = "high" if status == "escalated" else ("medium" if len(symptoms) >= 2 else "low")
    return {
        "chiefComplaint": chief,
        "symptoms": symptoms or ([chief] if patient_msgs else []),
        "duration": "As discussed during consultation",
        "relevantHistory": f"Consulted virtual {specialty} ({len(patient_msgs)} patient message(s)).",
        "possibleCauses": [
            "Common viral or mild self-limiting cause (educational guidance only; requires clinical exam to confirm)"
        ],
        "adviceGiven": doctor_msgs[-2:] if doctor_msgs else ["Rest, hydration, and monitor symptoms."],
        "redFlagsToWatch": [
            "Difficulty breathing or chest pain",
            "High persistent fever or worsening pain",
            "Drowsiness, confusion, or inability to keep fluids down",
        ],
        "recommendedFollowUp": (
            "Seek emergency care (108/112) immediately."
            if status == "escalated"
            else "Follow up with a licensed doctor in person if symptoms persist or worsen."
        ),
        "urgency": urgency,
        "disclaimer": DEFAULT_DISCLAIMER,
    }


def _resolve_elevenlabs_voice(voice_hint: str) -> str:
    """Map doctor voice key ('onyx'/'nova'/'shimmer') or direct voice ID to ElevenLabs voice_id."""
    settings = get_settings()
    mapping = {
        "onyx": settings.elevenlabs_voice_gp,
        "nova": settings.elevenlabs_voice_pediatrician,
        "shimmer": settings.elevenlabs_voice_dermatologist,
    }
    return mapping.get(voice_hint.lower().strip(), voice_hint or settings.elevenlabs_voice_gp)


class AIProviderService:
    """
    Single abstraction for STT (Groq Whisper), Chat LLM (Google Gemini), and TTS (ElevenLabs),
    with optional OpenAI fallback and safe deterministic local fallback.
    """

    async def chat_reply(
        self,
        *,
        doctor_name: str,
        specialty: str,
        system_prompt: str,
        history: list[dict[str, str]],
        patient_text: str,
    ) -> str:
        settings = get_settings()

        # 1. Primary: Google Gemini
        if settings.gemini_api_key.strip():
            contents = [
                {
                    "role": "model" if item["role"] == "doctor" else "user",
                    "parts": [{"text": item["text"]}],
                }
                for item in history[-20:]
            ]
            contents.append({"role": "user", "parts": [{"text": patient_text}]})
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/"
                f"{settings.gemini_model}:generateContent?key={settings.gemini_api_key.strip()}"
            )
            try:
                async with httpx.AsyncClient(timeout=30.0) as client:
                    resp = await client.post(
                        url,
                        json={
                            "systemInstruction": {"parts": [{"text": system_prompt}]},
                            "contents": contents,
                            "generationConfig": {"temperature": 0.3},
                        },
                    )
                    resp.raise_for_status()
                    data = resp.json()
                    return data["candidates"][0]["content"]["parts"][0]["text"].strip()
            except Exception as exc:
                logger.warning("Gemini chat_reply failed (%s); falling back.", exc)

        # 2. Secondary: OpenAI
        if settings.openai_api_key.strip():
            messages: list[dict[str, str]] = [{"role": "system", "content": system_prompt}]
            for item in history[-20:]:
                role = "assistant" if item["role"] == "doctor" else "user"
                messages.append({"role": role, "content": item["text"]})
            messages.append({"role": "user", "content": patient_text})

            try:
                async with httpx.AsyncClient(timeout=30.0) as client:
                    resp = await client.post(
                        "https://api.openai.com/v1/chat/completions",
                        headers={"Authorization": f"Bearer {settings.openai_api_key.strip()}"},
                        json={
                            "model": settings.llm_model,
                            "temperature": 0.3,
                            "messages": messages,
                        },
                    )
                    resp.raise_for_status()
                    return resp.json()["choices"][0]["message"]["content"].strip()
            except Exception as exc:
                logger.warning("OpenAI chat_reply failed (%s); using safe fallback.", exc)

        return _fallback_chat_reply(doctor_name, specialty, history, patient_text)

    async def generate_consultation_report(
        self,
        *,
        specialty: str,
        status: str,
        transcript: list[dict[str, str]],
    ) -> dict:
        settings = get_settings()
        system_prompt = (
            "Convert this medical consultation transcript into a structured JSON report with exact keys: "
            "chiefComplaint (string), symptoms (array of strings), duration (string), relevantHistory (string), "
            "possibleCauses (array of strings), adviceGiven (array of strings), redFlagsToWatch (array of strings), "
            "recommendedFollowUp (string), urgency ('low'|'medium'|'high'), "
            f"disclaimer ('{DEFAULT_DISCLAIMER}'). Do not diagnose or prescribe."
        )
        transcript_text = "\n".join(
            f"{m['role'].upper()}: {m['text']}" for m in transcript
        )

        # 1. Primary: Google Gemini
        if settings.gemini_api_key.strip():
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/"
                f"{settings.gemini_model}:generateContent?key={settings.gemini_api_key.strip()}"
            )
            try:
                async with httpx.AsyncClient(timeout=30.0) as client:
                    resp = await client.post(
                        url,
                        json={
                            "systemInstruction": {"parts": [{"text": system_prompt}]},
                            "contents": [
                                {
                                    "role": "user",
                                    "parts": [{"text": transcript_text or "No messages recorded."}],
                                }
                            ],
                            "generationConfig": {
                                "temperature": 0.2,
                                "responseMimeType": "application/json",
                            },
                        },
                    )
                    resp.raise_for_status()
                    raw_text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
                    data = json.loads(raw_text)
                    data["disclaimer"] = DEFAULT_DISCLAIMER
                    return data
            except Exception as exc:
                logger.warning("Gemini report generation failed (%s); falling back.", exc)

        # 2. Secondary: OpenAI
        if settings.openai_api_key.strip():
            try:
                async with httpx.AsyncClient(timeout=30.0) as client:
                    resp = await client.post(
                        "https://api.openai.com/v1/chat/completions",
                        headers={"Authorization": f"Bearer {settings.openai_api_key.strip()}"},
                        json={
                            "model": settings.llm_model,
                            "response_format": {"type": "json_object"},
                            "temperature": 0.2,
                            "messages": [
                                {"role": "system", "content": system_prompt},
                                {"role": "user", "content": transcript_text or "No messages recorded."},
                            ],
                        },
                    )
                    resp.raise_for_status()
                    data = json.loads(resp.json()["choices"][0]["message"]["content"])
                    data["disclaimer"] = DEFAULT_DISCLAIMER
                    return data
            except Exception as exc:
                logger.warning("OpenAI report generation failed (%s); using safe fallback.", exc)

        return _fallback_report_json(specialty, status, transcript)

    async def speech_to_text(
        self,
        *,
        audio_bytes: bytes,
        filename: str = "recording.webm",
        content_type: str = "audio/webm",
    ) -> str:
        settings = get_settings()

        # 1. Primary: Groq Whisper Large V3 Turbo
        if settings.groq_api_key.strip():
            if len(audio_bytes) < 2000:
                return ""
            async with httpx.AsyncClient(timeout=45.0) as client:
                resp = await client.post(
                    "https://api.groq.com/openai/v1/audio/transcriptions",
                    headers={"Authorization": f"Bearer {settings.groq_api_key.strip()}"},
                    data={
                        "model": settings.groq_stt_model,
                        "response_format": "verbose_json",
                        "temperature": "0",
                    },
                    files={"file": (filename, audio_bytes, content_type)},
                )
                if resp.status_code == 429:
                    raise RuntimeError(
                        "Groq speech-to-text rate limit reached (429). Please retry shortly or use text/browser voice."
                    )
                resp.raise_for_status()
                payload = resp.json()
                text = (payload.get("text") or "").strip()
                segments = payload.get("segments") or []
                if segments and all(seg.get("no_speech_prob", 0.0) > 0.75 for seg in segments):
                    return ""
                if text.lower() in {"thank you.", "thank you", "bye.", "bye", "thanks for watching."}:
                    if len(audio_bytes) < 12000 or (
                        segments and max(seg.get("no_speech_prob", 0.0) for seg in segments) > 0.4
                    ):
                        return ""
                return text

        # 2. Secondary: OpenAI Whisper
        if settings.openai_api_key.strip():
            async with httpx.AsyncClient(timeout=45.0) as client:
                resp = await client.post(
                    "https://api.openai.com/v1/audio/transcriptions",
                    headers={"Authorization": f"Bearer {settings.openai_api_key.strip()}"},
                    data={"model": settings.stt_model},
                    files={"file": (filename, audio_bytes, content_type)},
                )
                if resp.status_code == 429:
                    raise RuntimeError(
                        "OpenAI speech-to-text quota/rate limit reached (429). Add GROQ_API_KEY or use text/browser voice."
                    )
                resp.raise_for_status()
                return resp.json().get("text", "").strip()

        raise RuntimeError(
            "Speech-to-text requires GROQ_API_KEY (recommended) or OPENAI_API_KEY in backend/.env."
        )

    async def text_to_speech(self, *, text: str, voice: str) -> Optional[str]:
        settings = get_settings()
        if not text.strip():
            return None

        # 1. Primary: ElevenLabs
        if settings.elevenlabs_api_key.strip():
            voice_id = _resolve_elevenlabs_voice(voice)
            url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"
            try:
                async with httpx.AsyncClient(timeout=45.0) as client:
                    resp = await client.post(
                        url,
                        headers={
                            "xi-api-key": settings.elevenlabs_api_key.strip(),
                            "Accept": "audio/mpeg",
                            "Content-Type": "application/json",
                        },
                        json={
                            "text": text,
                            "model_id": settings.elevenlabs_model_id,
                            "voice_settings": {
                                "stability": 0.5,
                                "similarity_boost": 0.75,
                            },
                        },
                    )
                    resp.raise_for_status()
                    return base64.b64encode(resp.content).decode("ascii")
            except Exception as exc:
                logger.warning("ElevenLabs TTS failed (%s); falling back.", exc)

        # 2. Secondary: OpenAI TTS
        if settings.openai_api_key.strip():
            try:
                async with httpx.AsyncClient(timeout=45.0) as client:
                    resp = await client.post(
                        "https://api.openai.com/v1/audio/speech",
                        headers={"Authorization": f"Bearer {settings.openai_api_key.strip()}"},
                        json={
                            "model": settings.tts_model,
                            "voice": voice or "alloy",
                            "input": text,
                            "response_format": "mp3",
                        },
                    )
                    resp.raise_for_status()
                    return base64.b64encode(resp.content).decode("ascii")
            except Exception as exc:
                logger.warning("OpenAI TTS failed (%s); returning text-only reply.", exc)

        return None


_ai_provider_singleton: Optional[AIProviderService] = None


def get_ai_provider() -> AIProviderService:
    global _ai_provider_singleton
    if _ai_provider_singleton is None:
        _ai_provider_singleton = AIProviderService()
    return _ai_provider_singleton
