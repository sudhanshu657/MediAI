import json
import logging
import os
from typing import Optional
import httpx

from app.schemas.extraction import (
    ExtractedParameter,
    HumanHealthSummary,
    ParameterExplanation,
    ParameterStatus,
    ReportExplanation,
    ReportType,
    ValidationSummary,
)

logger = logging.getLogger(__name__)

_PARAMETER_EDUCATION: dict[str, str] = {
    "hemoglobin": "Hemoglobin is the oxygen-carrying protein inside red blood cells.",
    "wbc": "White blood cells help the immune system fight infections and inflammation.",
    "platelet": "Platelets are tiny blood cell fragments that help blood clot properly.",
    "rbc": "Red blood cells transport oxygen from your lungs to the rest of your body.",
    "mcv": "MCV measures the average size of your red blood cells.",
    "ast": "AST (SGOT) is an enzyme found primarily in the liver and muscles.",
    "alt": "ALT (SGPT) is an enzyme concentrated in liver cells.",
    "ggtp": "GGTP (GGT) is a liver enzyme that can reflect bile duct or liver stress.",
    "albumin": "Albumin is a major protein made by the liver that helps maintain fluid balance.",
    "globulin": "Globulins are blood proteins involved in immune function and transport.",
    "bilirubin": "Bilirubin is a yellow pigment processed by the liver from old red blood cells.",
    "creatinine": "Creatinine is a waste product filtered out of the blood by the kidneys.",
    "urea": "Blood urea reflects how effectively the kidneys filter nitrogen waste.",
    "cholesterol": "Total cholesterol measures the overall level of cholesterol in your blood.",
    "triglycerides": "Triglycerides are a type of fat (lipid) circulating in your blood.",
}


def _lookup_education(name: str) -> str:
    lowered = name.lower()
    for key, desc in _PARAMETER_EDUCATION.items():
        if key in lowered:
            return desc
    return f"{name} is a laboratory measurement included in your report."


def _build_human_summary(
    report_type: ReportType,
    parameters: list[ExtractedParameter],
    validation: ValidationSummary,
) -> HumanHealthSummary:
    low_params = [p for p in parameters if p.status == ParameterStatus.LOW]
    high_params = [p for p in parameters if p.status == ParameterStatus.HIGH]
    abnormal_names = " ".join(p.name.lower() for p in low_params + high_params)

    # 1. Summary paragraph in plain, everyday human language
    if not low_params and not high_params:
        if validation.review_required_count > 0:
            summary_paragraph = (
                "Most of the test values in your report look steady, though a few items "
                "did not have a printed reference range on the sheet so they are marked for a quick check with your doctor."
            )
        else:
            summary_paragraph = (
                "All of the measured values in your report fall within the normal ranges printed by the lab. "
                "Even when numbers look normal, it is always good to review them alongside how you are feeling day to day."
            )
    else:
        parts: list[str] = []
        if low_params:
            low_list = ", ".join(p.name for p in low_params[:4])
            parts.append(f"a few values are on the lower side ({low_list})")
        if high_params:
            high_list = ", ".join(p.name for p in high_params[:4])
            parts.append(f"some values are higher than usual ({high_list})")
        joined = " and ".join(parts)
        summary_paragraph = (
            f"Looking at your report, {joined}. "
            "Small shifts like these are common and can happen due to diet, hydration, stress, recent illness, or medications, "
            "so sharing these numbers with your doctor will help clarify what needs attention."
        )

    # 2. Precautions paragraph
    precaution_bits: list[str] = []
    if any(k in abnormal_names for k in ("hemoglobin", "rbc", "mcv", "hct", "pcv")):
        precaution_bits.append(
            "try not to skip meals, avoid starting high-dose iron pills without a doctor's advice, and watch for signs like tiredness or dizziness"
        )
    if any(k in abnormal_names for k in ("ast", "alt", "sgot", "sgpt", "ggtp", "bilirubin", "alkaline", "albumin", "globulin")):
        precaution_bits.append(
            "avoid alcohol completely for now, skip unnecessary painkillers or herbal supplements that can strain the liver, and get enough rest"
        )
    if any(k in abnormal_names for k in ("creatinine", "urea", "uric", "bun")):
        precaution_bits.append(
            "keep yourself well hydrated with plain water through the day and avoid taking over-the-counter painkillers without checking with your doctor"
        )
    if any(k in abnormal_names for k in ("cholesterol", "triglyceride", "ldl", "hdl")):
        precaution_bits.append(
            "cut back on deep-fried snacks, sugary drinks, and late-night heavy meals, and aim for a 20–30 minute daily walk"
        )
    if report_type == ReportType.MICROBIOLOGY or any(k in abnormal_names for k in ("penicillin", "erythromycin", "bacteria", "wbc")):
        precaution_bits.append(
            "do not self-medicate with leftover antibiotics—always finish the exact course your doctor prescribes"
        )

    if precaution_bits:
        precautions_paragraph = (
            "As a simple precaution while you wait to speak with your doctor, "
            + "; ".join(precaution_bits)
            + ". Avoid making sudden changes to any regular medicines on your own."
        )
    else:
        precautions_paragraph = (
            "Keep up with regular sleep, stay hydrated, and avoid self-medicating with over-the-counter pills or supplements. "
            "Bring this report to your next routine checkup so your doctor can keep track of your baseline."
        )

    # 3. Diet paragraph
    diet_bits: list[str] = []
    if any(k in abnormal_names for k in ("hemoglobin", "rbc", "mcv", "hct", "pcv")):
        diet_bits.append(
            "iron- and folate-rich foods like spinach, lentils (dal), chickpeas, dates, beetroot, and pomegranate, paired with vitamin C foods like lemon, oranges, or amla to help your body absorb iron better"
        )
    if any(k in abnormal_names for k in ("ast", "alt", "sgot", "sgpt", "ggtp", "bilirubin", "alkaline", "albumin", "globulin")):
        diet_bits.append(
            "light, fresh home-cooked meals with green leafy vegetables, oats, papaya, berries, garlic, and plenty of water while keeping oily and processed foods to a minimum"
        )
    if any(k in abnormal_names for k in ("creatinine", "urea", "uric", "bun")):
        diet_bits.append(
            "fresh vegetables, apples, berries, moderate portions of whole grains, and steady water intake while keeping extra table salt and packaged salty snacks low"
        )
    if any(k in abnormal_names for k in ("cholesterol", "triglyceride", "ldl", "hdl")):
        diet_bits.append(
            "fiber-rich oats, whole grains, beans, walnuts, flaxseeds, and fresh fruits instead of butter, cream, and fried foods"
        )

    if diet_bits:
        diet_paragraph = (
            "To support your recovery and overall energy through everyday food, focus on "
            + ", along with ".join(diet_bits)
            + ". Balanced, home-cooked meals eaten on time make a real difference alongside medical care."
        )
    else:
        diet_paragraph = (
            "Focus on balanced, home-cooked meals with plenty of seasonal vegetables, fresh fruits, whole grains, lentils or lean proteins, and enough water every day. "
            "Limiting sugary drinks and ultra-processed snacks helps keep your blood markers steady."
        )

    return HumanHealthSummary(
        summary_paragraph=summary_paragraph,
        precautions_paragraph=precautions_paragraph,
        diet_paragraph=diet_paragraph,
    )


def _build_deterministic_explanation(
    report_type: ReportType,
    parameters: list[ExtractedParameter],
    validation: ValidationSummary,
) -> ReportExplanation:
    explanations: list[ParameterExplanation] = []

    for param in parameters:
        # Prioritize explaining abnormal and review-required findings (and key normal ones up to 12)
        if param.status == ParameterStatus.NORMAL and len(explanations) >= 12:
            continue

        what_it_measures = _lookup_education(param.name)
        ref_str = (
            param.reference_range.raw_text
            if param.reference_range and param.reference_range.raw_text
            else "no printed reference range"
        )
        unit_str = f" {param.unit}" if param.unit else ""

        if param.status == ParameterStatus.LOW:
            meaning = (
                f"Your recorded value ({param.raw_value}{unit_str}) is below the "
                f"reference range printed on this report ({ref_str}). "
                "Values below the printed range can be influenced by hydration, nutrition, recent illness, or lab-specific factors."
            )
            questions = [
                f"Is my {param.name} result of {param.raw_value}{unit_str} clinically significant for me?",
                "Should this test be repeated or followed up with additional evaluation?",
            ]
        elif param.status == ParameterStatus.HIGH:
            meaning = (
                f"Your recorded value ({param.raw_value}{unit_str}) is above the "
                f"reference range printed on this report ({ref_str}). "
                "Elevated values can reflect temporary physiological factors, medications, or underlying conditions that a doctor should evaluate."
            )
            questions = [
                f"What could explain my elevated {param.name} ({param.raw_value}{unit_str})?",
                "Do I need any follow-up tests or lifestyle adjustments?",
            ]
        elif param.status == ParameterStatus.REVIEW_REQUIRED:
            meaning = (
                f"Your recorded value is {param.raw_value}{unit_str}. "
                f"Manual review is recommended ({param.review_reason or 'reference interval unavailable or uncertain extraction'})."
            )
            questions = [
                f"How should my {param.name} result ({param.raw_value}{unit_str}) be interpreted alongside my clinical history?"
            ]
        else:
            meaning = (
                f"Your recorded value ({param.raw_value}{unit_str}) falls within the "
                f"reference range printed on this report ({ref_str})."
            )
            questions = []

        explanations.append(
            ParameterExplanation(
                parameter_name=param.name,
                status=param.status,
                what_it_measures=what_it_measures,
                result_meaning=meaning,
                questions_for_doctor=questions,
            )
        )

    overview = (
        f"This {report_type.value} report contains {validation.total_parameters} extracted parameter(s): "
        f"{validation.normal_count} within the printed reference range, "
        f"{validation.low_count} below range, {validation.high_count} above range, and "
        f"{validation.review_required_count} marked for manual review."
    )

    guidance = [
        "Bring both this summary and your original laboratory report to your healthcare appointment.",
        "Laboratory results are always interpreted alongside your symptoms, age, medical history, and medications.",
        "Do not start, stop, or change any medication based solely on automated report summaries.",
    ]

    human_summary = _build_human_summary(report_type, parameters, validation)

    return ReportExplanation(
        overview=overview,
        human_summary=human_summary,
        parameter_explanations=explanations,
        general_guidance=guidance,
        provider="deterministic-safe-fallback",
    )


async def generate_report_explanation(
    report_type: ReportType,
    parameters: list[ExtractedParameter],
    validation: ValidationSummary,
) -> ReportExplanation:
    """
    Generate patient-friendly educational explanations using an LLM provider when configured,
    or a strict deterministic educational fallback otherwise.
    """
    openai_key: Optional[str] = os.getenv("OPENAI_API_KEY")
    if not openai_key:
        return _build_deterministic_explanation(report_type, parameters, validation)

    system_prompt = (
        "You are a cautious medical report education assistant. "
        "Explain laboratory results in plain language. "
        "STRICT RULES: Never diagnose diseases, never prescribe medicines or dosages, "
        "never invent reference ranges, and never claim someone is completely healthy. "
        "Return valid JSON matching: {overview, parameter_explanations: [{parameter_name, status, what_it_measures, result_meaning, questions_for_doctor}], general_guidance}."
    )
    user_payload = {
        "report_type": report_type.value,
        "validation": validation.model_dump(),
        "parameters": [p.model_dump() for p in parameters[:25]],
    }

    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            resp = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {openai_key}"},
                json={
                    "model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
                    "response_format": {"type": "json_object"},
                    "temperature": 0.2,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": json.dumps(user_payload)},
                    ],
                },
            )
            resp.raise_for_status()
            content = resp.json()["choices"][0]["message"]["content"]
            parsed = json.loads(content)
            parsed["provider"] = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
            return ReportExplanation.model_validate(parsed)
    except Exception as exc:
        logger.warning("LLM provider failed (%s); using safe deterministic fallback.", exc)
        return _build_deterministic_explanation(report_type, parameters, validation)
