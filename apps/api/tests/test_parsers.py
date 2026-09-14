from io import BytesIO

from docx import Document

from app.parsers.detect import kind_of
from app.parsers.docx import parse_docx
from app.parsers.pdf import parse_pdf
from app.parsers.text import parse_text


def _hello_pdf(text: str = "Lucia Navarro Backend Engineer Python FastAPI PostgreSQL") -> bytes:
    content = f"BT /F1 12 Tf 50 700 Td ({text}) Tj ET".encode("latin-1", "replace")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 5 0 R /Resources << /Font << /F1 4 0 R >> >> >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        b"<< /Length %d >>\nstream\n" % len(content) + content + b"\nendstream",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for i, obj in enumerate(objects, start=1):
        offsets.append(len(out))
        out += f"{i} 0 obj\n".encode() + obj + b"\nendobj\n"
    xref = len(out)
    out += f"xref\n0 {len(objects) + 1}\n".encode()
    out += b"0000000000 65535 f \n"
    for off in offsets[1:]:
        out += f"{off:010d} 00000 n \n".encode()
    out += (
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
    )
    return bytes(out)


def test_kind_of_by_extension_and_mime():
    assert kind_of("cv.pdf", "application/octet-stream") == "pdf"
    assert kind_of("cv.PDF", "") == "pdf"
    assert kind_of("cv.docx", "") == "docx"
    assert kind_of("notes.txt", "text/plain") == "txt"
    assert kind_of("cv.md", "") == "md"
    assert kind_of("cv.markdown", "") == "md"
    assert kind_of("file.bin", "application/pdf") == "pdf"


def test_parse_pdf_extracts_text():
    text, signals = parse_pdf(_hello_pdf())
    assert "Lucia Navarro" in text
    assert "Python" in text
    assert signals.file_type == "pdf"
    assert signals.page_count == 1
    assert signals.extraction_quality in {"good", "poor"}
    assert signals.char_count > 20


def test_parse_pdf_rejects_non_pdf_bytes():
    text, signals = parse_pdf(b"this is not a pdf")
    assert text == ""
    assert signals.extraction_quality == "empty"


def test_parse_markdown_and_txt():
    md = b"# Ana Perez\n\nBackend engineer con Python y FastAPI.\n"
    text, signals = parse_text(md, "md")
    assert "Ana Perez" in text
    assert signals.file_type == "md"
    assert signals.extraction_quality != "empty"

    txt, tsig = parse_text(b"Curriculum de Ana Perez, Python, Docker.", "txt")
    assert "Ana Perez" in txt
    assert tsig.file_type == "txt"


def test_parse_docx_extracts_paragraphs():
    doc = Document()
    doc.add_paragraph("Ana Perez")
    doc.add_paragraph("Backend Engineer. Python, FastAPI, PostgreSQL y Docker.")
    buf = BytesIO()
    doc.save(buf)
    text, signals = parse_docx(buf.getvalue())
    assert "Ana Perez" in text
    assert "FastAPI" in text
    assert signals.file_type == "docx"
    assert signals.extraction_quality != "empty"
