export type ParameterStatus = "low" | "normal" | "high" | "review_required";

export interface ReferenceRange {
  low: number | null;
  high: number | null;
  raw_text: string | null;
}

export interface PatientInfo {
  patient_name: string | null;
  age: string | null;
  sex: string | null;
  report_date: string | null;
  laboratory_name: string | null;
}

export interface ExtractedParameter {
  name: string;
  value: number | null;
  raw_value: string;
  unit: string | null;
  reference_range: ReferenceRange | null;
  status: ParameterStatus;
  review_reason?: string | null;
  page_number: number;
  source_text: string;
  confidence: number;
}

export interface ValidationSummary {
  total_parameters: number;
  normal_count: number;
  low_count: number;
  high_count: number;
  review_required_count: number;
  warnings: string[];
}

export interface ParameterExplanation {
  parameter_name: string;
  status: ParameterStatus;
  what_it_measures: string;
  result_meaning: string;
  questions_for_doctor: string[];
}

export interface HumanHealthSummary {
  summary_paragraph: string;
  precautions_paragraph: string;
  diet_paragraph: string;
}

export interface ReportExplanation {
  overview: string;
  human_summary?: HumanHealthSummary | null;
  parameter_explanations: ParameterExplanation[];
  general_guidance: string[];
  disclaimer: string;
  provider: string;
}

export interface UploadExtractionResponse {
  success: boolean;
  upload: {
    fileId: string;
    storedFilename: string;
    originalFilename: string;
    mimeType: string;
    sizeBytes: number;
    pdfDownloadUrl?: string | null;
  };
  extraction: {
    report_type: string;
    report_type_confidence: number;
    overall_confidence: number;
    patient_info: PatientInfo;
    parameters: ExtractedParameter[];
    validation: ValidationSummary;
    explanation?: ReportExplanation | null;
    pages: Array<{
      page_number: number;
      text: string;
      extraction_method: string;
      confidence: number;
    }>;
    unreadable_sections: string[];
    metadata: {
      filename: string;
      mime_type: string;
      file_size_bytes: number;
      page_count: number;
      parser_used: string;
      ocr_backend: string;
      warnings: string[];
    };
  };
}
