from app.schemas.extraction import (
    ExtractedParameter,
    ParameterStatus,
    ValidationSummary,
)


def validate_parameters(
    parameters: list[ExtractedParameter],
) -> tuple[list[ExtractedParameter], ValidationSummary]:
    """
    Deterministic medical validation engine.
    - Never invents missing reference ranges or units.
    - Flags low-confidence (< 0.75) extractions for manual review.
    - Computes counts of normal, low, high, and review_required findings.
    """
    validated: list[ExtractedParameter] = []
    normal_count = 0
    low_count = 0
    high_count = 0
    review_required_count = 0
    warnings: list[str] = []

    for param in parameters:
        updated = param.model_copy(deep=True)
        review_reasons: list[str] = []

        if updated.confidence < 0.75:
            review_reasons.append("Low OCR/extraction confidence")

        if updated.reference_range is None or (
            updated.reference_range.low is None
            and updated.reference_range.high is None
            and not updated.reference_range.raw_text
        ):
            review_reasons.append("No reference range printed on report")

        if updated.value is None and not updated.raw_value:
            review_reasons.append("Missing test value")

        if review_reasons and updated.status == ParameterStatus.REVIEW_REQUIRED:
            updated.review_reason = "; ".join(review_reasons)
        elif updated.confidence < 0.75:
            updated.status = ParameterStatus.REVIEW_REQUIRED
            updated.review_reason = "; ".join(review_reasons)

        if updated.status == ParameterStatus.NORMAL:
            normal_count += 1
        elif updated.status == ParameterStatus.LOW:
            low_count += 1
        elif updated.status == ParameterStatus.HIGH:
            high_count += 1
        else:
            review_required_count += 1

        validated.append(updated)

    if review_required_count > 0:
        warnings.append(
            f"{review_required_count} parameter(s) require manual review because reference ranges were missing or extraction confidence was low."
        )

    summary = ValidationSummary(
        total_parameters=len(validated),
        normal_count=normal_count,
        low_count=low_count,
        high_count=high_count,
        review_required_count=review_required_count,
        warnings=warnings,
    )
    return validated, summary
