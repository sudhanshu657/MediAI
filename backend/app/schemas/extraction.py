from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class ReportType(str, Enum):
    CBC = "CBC"
    LFT = "LFT"
    KFT = "KFT"
    LIPID_PROFILE = "LIPID_PROFILE"
    MICROBIOLOGY = "MICROBIOLOGY"
    UNKNOWN = "UNKNOWN"


class ParameterStatus(str, Enum):
    LOW = "low"
    NORMAL = "normal"
    HIGH = "high"
    REVIEW_REQUIRED = "review_required"


class ReferenceRange(BaseModel):
    low: Optional[float] = Field(default=None, description="Lower bound from the report")
    high: Optional[float] = Field(default=None, description="Upper bound from the report")
    raw_text: Optional[str] = Field(
        default=None, description="Original reference range string printed on the report"
    )


class PatientInfo(BaseModel):
    patient_name: Optional[str] = None
    age: Optional[str] = None
    sex: Optional[str] = None
    report_date: Optional[str] = None
    laboratory_name: Optional[str] = None


class ExtractedParameter(BaseModel):
    name: str = Field(..., description="Laboratory test parameter name")
    value: Optional[float] = Field(default=None, description="Parsed numeric value")
    raw_value: str = Field(..., description="Raw value text extracted from the report")
    unit: Optional[str] = Field(default=None, description="Measurement unit as printed")
    reference_range: Optional[ReferenceRange] = Field(
        default=None, description="Reference interval printed on the patient's report"
    )
    status: ParameterStatus = Field(
        default=ParameterStatus.REVIEW_REQUIRED,
        description="Comparison against the report's printed reference range",
    )
    review_reason: Optional[str] = Field(
        default=None, description="Reason if manual review is needed"
    )
    page_number: int = Field(..., ge=1, description="1-based page number")
    source_text: str = Field(..., description="Original source line/row from document")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Extraction confidence score")


class ValidationSummary(BaseModel):
    total_parameters: int = 0
    normal_count: int = 0
    low_count: int = 0
    high_count: int = 0
    review_required_count: int = 0
    warnings: list[str] = Field(default_factory=list)


class ParameterExplanation(BaseModel):
    parameter_name: str
    status: ParameterStatus
    what_it_measures: str
    result_meaning: str
    questions_for_doctor: list[str] = Field(default_factory=list)


class HumanHealthSummary(BaseModel):
    summary_paragraph: str
    precautions_paragraph: str
    diet_paragraph: str


class ReportExplanation(BaseModel):
    overview: str
    human_summary: Optional[HumanHealthSummary] = None
    parameter_explanations: list[ParameterExplanation] = Field(default_factory=list)
    general_guidance: list[str] = Field(default_factory=list)
    disclaimer: str = (
        "This educational summary is generated to help you understand your laboratory report. "
        "It is not a medical diagnosis or treatment plan. Please consult a qualified healthcare professional."
    )
    provider: str = "deterministic-safe-fallback"


class PageContent(BaseModel):
    page_number: int = Field(..., ge=1)
    text: str
    extraction_method: str
    confidence: float = Field(..., ge=0.0, le=1.0)


class ExtractionMetadata(BaseModel):
    filename: str
    mime_type: str
    file_size_bytes: int
    page_count: int
    parser_used: str
    ocr_backend: str
    warnings: list[str] = Field(default_factory=list)


class ExtractionResponse(BaseModel):
    report_type: ReportType
    report_type_confidence: float = Field(..., ge=0.0, le=1.0)
    overall_confidence: float = Field(..., ge=0.0, le=1.0)
    patient_info: PatientInfo = Field(default_factory=PatientInfo)
    parameters: list[ExtractedParameter] = Field(default_factory=list)
    validation: ValidationSummary = Field(default_factory=ValidationSummary)
    explanation: Optional[ReportExplanation] = None
    pages: list[PageContent] = Field(default_factory=list)
    unreadable_sections: list[str] = Field(default_factory=list)
    metadata: ExtractionMetadata


class UploadInfo(BaseModel):
    fileId: str
    storedFilename: str
    originalFilename: str
    mimeType: str
    sizeBytes: int
    pdfDownloadUrl: Optional[str] = None


class ReportUploadResponse(BaseModel):
    success: bool = True
    upload: UploadInfo
    extraction: ExtractionResponse
