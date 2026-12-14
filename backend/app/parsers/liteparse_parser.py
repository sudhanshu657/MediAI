from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional
import logging
import tempfile

from app.config import get_settings
from app.schemas.extraction import PageContent

logger = logging.getLogger(__name__)


@dataclass
class ParsedDocument:
    pages: list[PageContent] = field(default_factory=list)
    parser_used: str = "liteparse"
    ocr_backend: str = "ocria-nano"
    warnings: list[str] = field(default_factory=list)


class DocumentParser:
    """Document parser powered by LiteParse + OCRia-nano with PyMuPDF/pdfplumber fallback."""

    def __init__(self) -> None:
        self._settings = get_settings()

    def _create_liteparse(self, *, ocr_enabled: bool):
        from liteparse import LiteParse  # type: ignore

        return LiteParse(
            ocr_enabled=ocr_enabled,
            ocr_backend=self._settings.ocr_backend if ocr_enabled else None,
            output_format="markdown",
            quiet=True,
        )

    @staticmethod
    def _prepare_image_for_ocr(file_path: Path, warnings: list[str]) -> tuple[Path, bool]:
        """Upscale low-resolution images so OCRia-nano can read small lab text."""
        try:
            from PIL import Image, ImageEnhance, ImageOps

            with Image.open(file_path) as img:
                width, height = img.size
                if width >= 1800:
                    return file_path, False

                scale = min(3.0, max(2.0, 1800 / max(width, 1)))
                new_size = (int(width * scale), int(height * scale))
                processed = ImageOps.exif_transpose(img).convert("L")
                processed = processed.resize(new_size, Image.Resampling.LANCZOS)
                processed = ImageEnhance.Contrast(processed).enhance(1.4)

                tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".png")
                tmp_path = Path(tmp.name)
                tmp.close()
                processed.save(tmp_path, format="PNG")
                if width < 900:
                    warnings.append(
                        f"Low-resolution image ({width}x{height}px) was upscaled for OCR; uploading the original PDF or a higher-resolution photo improves accuracy."
                    )
                return tmp_path, True
        except Exception as exc:
            logger.warning("Image preprocessing skipped (%s).", exc)
            return file_path, False

    def parse(self, file_path: Path, mime_type: str) -> ParsedDocument:
        warnings: list[str] = []

        # 1. For digital PDFs, try LiteParse text/layout extraction first (fast, no OCR needed)
        if mime_type == "application/pdf":
            try:
                parser = self._create_liteparse(ocr_enabled=False)
                result = parser.parse(str(file_path))
                pages = self._normalize_liteparse_result(result, method="liteparse_text")
                if any(p.text.strip() for p in pages):
                    return ParsedDocument(
                        pages=pages,
                        parser_used="liteparse",
                        ocr_backend="none",
                        warnings=warnings,
                    )
                warnings.append("Digital PDF yielded no embedded text; running OCRia-nano.")
            except Exception as exc:
                logger.warning("LiteParse text pass failed (%s).", exc)
                warnings.append(f"LiteParse text pass fallback: {exc}")

        # 2. Scanned PDF or image: preprocess image if needed, then run LiteParse with OCRia-nano
        ocr_input_path = file_path
        cleanup_temp = False
        if mime_type.startswith("image/"):
            ocr_input_path, cleanup_temp = self._prepare_image_for_ocr(file_path, warnings)

        try:
            parser = self._create_liteparse(ocr_enabled=True)
            result = parser.parse(str(ocr_input_path))
            pages = self._normalize_liteparse_result(result, method="liteparse+ocria-nano")
            if any(p.text.strip() for p in pages):
                return ParsedDocument(
                    pages=pages,
                    parser_used="liteparse",
                    ocr_backend=self._settings.ocr_backend,
                    warnings=warnings,
                )
            warnings.append("LiteParse OCR returned empty text; attempting fallback parser.")
        except Exception as exc:
            logger.warning("LiteParse OCR failed (%s); falling back to PyMuPDF/pdfplumber.", exc)
            warnings.append(f"LiteParse OCR fallback triggered: {exc}")
        finally:
            if cleanup_temp:
                ocr_input_path.unlink(missing_ok=True)

        # 3. Fallback path for PDFs: PyMuPDF + pdfplumber
        if mime_type == "application/pdf":
            pages = self._parse_pdf_fallback(file_path, warnings)
            return ParsedDocument(
                pages=pages,
                parser_used="pymupdf+pdfplumber",
                ocr_backend="none",
                warnings=warnings,
            )

        return ParsedDocument(
            pages=[
                PageContent(
                    page_number=1,
                    text="",
                    extraction_method="none",
                    confidence=0.0,
                )
            ],
            parser_used="none",
            ocr_backend=self._settings.ocr_backend,
            warnings=warnings + ["Unable to extract text from image without active OCR backend."],
        )

    @staticmethod
    def _normalize_liteparse_result(result, method: str = "liteparse+ocria-nano") -> list[PageContent]:
        raw_pages = getattr(result, "pages", None)
        if raw_pages:
            pages: list[PageContent] = []
            for idx, page in enumerate(raw_pages, start=1):
                page_num = getattr(page, "page_number", None) or getattr(page, "page", None) or idx
                text = getattr(page, "text", None) or getattr(page, "markdown", None) or ""
                pages.append(
                    PageContent(
                        page_number=int(page_num),
                        text=str(text),
                        extraction_method=method,
                        confidence=0.94 if str(text).strip() else 0.0,
                    )
                )
            return pages

        full_text = getattr(result, "text", None) or getattr(result, "markdown", None) or str(result or "")
        return [
            PageContent(
                page_number=1,
                text=full_text,
                extraction_method=method,
                confidence=0.92 if full_text.strip() else 0.0,
            )
        ]

    @staticmethod
    def _parse_pdf_fallback(file_path: Path, warnings: list[str]) -> list[PageContent]:
        import pymupdf
        import pdfplumber

        pages: list[PageContent] = []
        with pymupdf.open(str(file_path)) as doc, pdfplumber.open(str(file_path)) as plumber_doc:
            for idx in range(len(doc)):
                page_num = idx + 1
                fitz_text = doc[idx].get_text("text") or ""

                # Extract tables with pdfplumber if available to preserve row structure
                table_lines: list[str] = []
                if idx < len(plumber_doc.pages):
                    tables = plumber_doc.pages[idx].extract_tables() or []
                    for table in tables:
                        for row in table:
                            cells = [str(c).strip() if c is not None else "" for c in row]
                            if any(cells):
                                table_lines.append(" | ".join(cells))

                combined = "\n".join(table_lines) if table_lines else fitz_text
                method = "pdfplumber_tables" if table_lines else "pymupdf_text"
                pages.append(
                    PageContent(
                        page_number=page_num,
                        text=combined,
                        extraction_method=method,
                        confidence=0.95 if combined.strip() else 0.0,
                    )
                )

        if not any(p.text.strip() for p in pages):
            warnings.append("PDF appears to be scanned or image-only; OCR is required.")
        return pages


_parser_singleton: Optional[DocumentParser] = None


def get_document_parser() -> DocumentParser:
    global _parser_singleton
    if _parser_singleton is None:
        _parser_singleton = DocumentParser()
    return _parser_singleton
