import html
from pathlib import Path
import pymupdf

from app.schemas.extraction import ExtractionResponse, ParameterStatus


def _status_badge_html(status: ParameterStatus) -> str:
    colors = {
        ParameterStatus.NORMAL: ("#ecfdf5", "#047857", "Normal"),
        ParameterStatus.LOW: ("#fffbeb", "#b45309", "Low"),
        ParameterStatus.HIGH: ("#fff1f2", "#be123c", "High"),
        ParameterStatus.REVIEW_REQUIRED: ("#f1f5f9", "#334155", "Review Required"),
    }
    bg, fg, label = colors[status]
    return (
        f'<span style="background:{bg}; color:{fg}; padding:2px 8px; '
        f'border-radius:10px; font-size:9px; font-weight:bold;">{label}</span>'
    )


def render_personalized_pdf(extraction: ExtractionResponse, output_path: Path) -> Path:
    """Generate a clean, personalized patient-friendly PDF report using PyMuPDF Story."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    pinfo = extraction.patient_info
    val = extraction.validation

    rows_html = ""
    for p in extraction.parameters:
        ref_txt = (
            html.escape(p.reference_range.raw_text)
            if p.reference_range and p.reference_range.raw_text
            else "Not printed"
        )
        rows_html += (
            "<tr>"
            f"<td><b>{html.escape(p.name)}</b></td>"
            f"<td>{html.escape(p.raw_value)}</td>"
            f"<td>{html.escape(p.unit or '—')}</td>"
            f"<td>{ref_txt}</td>"
            f"<td>{_status_badge_html(p.status)}</td>"
            "</tr>"
        )

    if not rows_html:
        rows_html = (
            '<tr><td colspan="5" style="text-align:center; color:#64748b;">'
            "No structured parameters extracted. Review the original report."
            "</td></tr>"
        )

    explanations_html = ""
    if extraction.explanation:
        for item in extraction.explanation.parameter_explanations:
            q_html = ""
            if item.questions_for_doctor:
                q_items = "".join(
                    f"<li>{html.escape(q)}</li>" for q in item.questions_for_doctor
                )
                q_html = f"<div style='margin-top:4px; color:#1e40af;'><b>Questions for your doctor:</b><ul>{q_items}</ul></div>"

            explanations_html += (
                "<div class='exp-card'>"
                f"<div class='exp-title'>{html.escape(item.parameter_name)} &nbsp; {_status_badge_html(item.status)}</div>"
                f"<p><b>What it measures:</b> {html.escape(item.what_it_measures)}</p>"
                f"<p><b>What your result shows:</b> {html.escape(item.result_meaning)}</p>"
                f"{q_html}"
                "</div>"
            )

    human_summary_html = ""
    if extraction.explanation and extraction.explanation.human_summary:
        hs = extraction.explanation.human_summary
        human_summary_html = (
            "<h2>Health Summary (Plain Language)</h2>"
            "<div class='exp-card'>"
            f"<p><b>What Your Report Shows:</b> {html.escape(hs.summary_paragraph)}</p>"
            f"<p><b>Precautions:</b> {html.escape(hs.precautions_paragraph)}</p>"
            f"<p><b>What You Can Eat:</b> {html.escape(hs.diet_paragraph)}</p>"
            "</div>"
        )

    overview_text = (
        html.escape(extraction.explanation.overview)
        if extraction.explanation
        else f"Extracted {val.total_parameters} parameter(s) from {extraction.report_type.value} report."
    )
    disclaimer_text = (
        html.escape(extraction.explanation.disclaimer)
        if extraction.explanation
        else "This report is an educational summary, not a medical diagnosis. Consult a qualified doctor."
    )

    html_doc = f"""
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body {{ font-family: sans-serif; color: #0f172a; font-size: 10.5px; line-height: 1.45; }}
        .header {{ border-bottom: 2px solid #2563eb; padding-bottom: 8px; margin-bottom: 14px; }}
        .brand {{ font-size: 18px; font-weight: bold; color: #1d4ed8; }}
        .sub {{ font-size: 10px; color: #475569; }}
        h2 {{ font-size: 13px; color: #0f172a; margin-top: 14px; margin-bottom: 6px; border-bottom: 1px solid #e2e8f0; padding-bottom: 3px; }}
        .meta-box {{ background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; margin-bottom: 10px; }}
        .summary-grid {{ width: 100%; border-collapse: collapse; margin-bottom: 10px; }}
        .summary-grid td {{ border: 1px solid #e2e8f0; padding: 6px 8px; text-align: center; background: #f8fafc; }}
        table.params {{ width: 100%; border-collapse: collapse; margin-top: 6px; }}
        table.params th {{ background: #f1f5f9; color: #334155; text-align: left; font-size: 9.5px; padding: 6px; border-bottom: 1px solid #cbd5e1; }}
        table.params td {{ padding: 6px; border-bottom: 1px solid #e2e8f0; font-size: 9.5px; }}
        .exp-card {{ border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; margin-bottom: 8px; background: #ffffff; }}
        .exp-title {{ font-size: 11px; font-weight: bold; margin-bottom: 4px; }}
        .disclaimer {{ margin-top: 14px; background: #fffbeb; border: 1px solid #fde68a; padding: 8px 10px; border-radius: 6px; font-size: 9.5px; color: #78350f; }}
      </style>
    </head>
    <body>
      <div class="header">
        <div class="brand">Medico · MediScan AI</div>
        <div class="sub">Personalized Medical Report Summary · Educational Use Only</div>
      </div>

      <div class="meta-box">
        <b>Report Type:</b> {html.escape(extraction.report_type.value)} &nbsp;|&nbsp;
        <b>Source File:</b> {html.escape(extraction.metadata.filename)}
      </div>

      <h2>Report Overview</h2>
      <p>{overview_text}</p>
      {human_summary_html}

      <table class="summary-grid">
        <tr>
          <td><b>Normal</b><br/>{val.normal_count}</td>
          <td><b>Low</b><br/>{val.low_count}</td>
          <td><b>High</b><br/>{val.high_count}</td>
          <td><b>Review Required</b><br/>{val.review_required_count}</td>
        </tr>
      </table>

      <h2>Detailed Test Parameters</h2>
      <table class="params">
        <thead>
          <tr>
            <th>Parameter</th>
            <th>Value</th>
            <th>Unit</th>
            <th>Lab Reference Range</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows_html}
        </tbody>
      </table>

      <h2>Plain-Language Explanations</h2>
      {explanations_html or '<p>No individual parameter explanations available.</p>'}

      <div class="disclaimer">
        <b>Important Medical Disclaimer:</b> {disclaimer_text}
      </div>
    </body>
    </html>
    """

    story = pymupdf.Story(html=html_doc)
    mediabox = pymupdf.paper_rect("a4")
    where = mediabox + (36, 36, -36, -36)
    writer = pymupdf.DocumentWriter(str(output_path))
    more = 1
    while more:
        dev = writer.begin_page(mediabox)
        more, _ = story.place(where)
        story.draw(dev, pymupdf.Identity)
        writer.end_page()
    writer.close()
    return output_path


def render_consultation_report_pdf(
    *,
    doctor_name: str,
    specialty: str,
    status: str,
    report: dict,
    output_path: Path,
) -> Path:
    """Render an Instant Doctor consultation JSON report into a downloadable A4 PDF."""
    output_path.parent.mkdir(parents=True, exist_ok=True)

    def _ul(items: list[str]) -> str:
        if not items:
            return "<p style='color:#64748b;'>None noted.</p>"
        return "<ul>" + "".join(f"<li>{html.escape(str(i))}</li>" for i in items) + "</ul>"

    urgency = str(report.get("urgency", "low")).upper()
    html_doc = f"""
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body {{ font-family: sans-serif; color: #0f172a; font-size: 10.5px; line-height: 1.45; }}
        .header {{ border-bottom: 2px solid #2563eb; padding-bottom: 8px; margin-bottom: 12px; }}
        .brand {{ font-size: 18px; font-weight: bold; color: #1d4ed8; }}
        .sub {{ font-size: 10px; color: #475569; }}
        .meta {{ background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; margin-bottom: 12px; }}
        h2 {{ font-size: 12px; color: #0f172a; margin-top: 12px; margin-bottom: 4px; border-bottom: 1px solid #e2e8f0; padding-bottom: 2px; }}
        .disclaimer {{ margin-top: 14px; background: #fffbeb; border: 1px solid #fde68a; padding: 8px 10px; border-radius: 6px; font-size: 9.5px; color: #78350f; }}
      </style>
    </head>
    <body>
      <div class="header">
        <div class="brand">Medico · Instant AI Doctor Consultation Report</div>
        <div class="sub">Educational Guidance Summary · Not a Medical Diagnosis</div>
      </div>
      <div class="meta">
        <b>Doctor:</b> {html.escape(doctor_name)} ({html.escape(specialty)}) &nbsp;|&nbsp;
        <b>Status:</b> {html.escape(status.upper())} &nbsp;|&nbsp;
        <b>Urgency:</b> {html.escape(urgency)}
      </div>
      <h2>Chief Complaint</h2>
      <p>{html.escape(str(report.get("chiefComplaint", "")))}</p>
      <h2>Symptoms &amp; Duration</h2>
      {_ul(report.get("symptoms", []))}
      <p><b>Duration:</b> {html.escape(str(report.get("duration", "")))}</p>
      <h2>Relevant History</h2>
      <p>{html.escape(str(report.get("relevantHistory", "")))}</p>
      <h2>Possible Causes (Educational)</h2>
      {_ul(report.get("possibleCauses", []))}
      <h2>Advice Given</h2>
      {_ul(report.get("adviceGiven", []))}
      <h2>Red Flags to Watch</h2>
      {_ul(report.get("redFlagsToWatch", []))}
      <h2>Recommended Follow-Up</h2>
      <p>{html.escape(str(report.get("recommendedFollowUp", "")))}</p>
      <div class="disclaimer">
        <b>Disclaimer:</b> {html.escape(str(report.get("disclaimer", "")))}
      </div>
    </body>
    </html>
    """
    story = pymupdf.Story(html=html_doc)
    mediabox = pymupdf.paper_rect("a4")
    where = mediabox + (36, 36, -36, -36)
    writer = pymupdf.DocumentWriter(str(output_path))
    more = 1
    while more:
        dev = writer.begin_page(mediabox)
        more, _ = story.place(where)
        story.draw(dev, pymupdf.Identity)
        writer.end_page()
    writer.close()
    return output_path
