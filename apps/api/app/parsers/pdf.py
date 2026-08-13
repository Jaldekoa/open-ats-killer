from io import BytesIO

import pdfplumber

from app.schemas import FormatSignals


def parse_pdf(data: bytes) -> tuple[str, FormatSignals]:
    pages_text: list[str] = []
    has_tables = False
    has_images = False
    has_multi_column = False
    page_count = 0

    with pdfplumber.open(BytesIO(data)) as pdf:
        page_count = len(pdf.pages)
        for page in pdf.pages:
            text = page.extract_text() or ""
            pages_text.append(text)
            tables = page.extract_tables() or []
            if any(t for t in tables if t and len(t) > 1):
                has_tables = True
            if page.images:
                has_images = True
            if _looks_multicolumn(page):
                has_multi_column = True

    text = "\n\n".join(t.strip() for t in pages_text if t.strip())
    quality: str
    if not text.strip():
        quality = "empty"
    elif len(text.strip()) < 200:
        quality = "poor"
    else:
        quality = "good"

    signals = FormatSignals(
        file_type="pdf",
        page_count=page_count,
        has_tables=has_tables,
        has_images=has_images,
        has_multi_column=has_multi_column,
        char_count=len(text),
        extraction_quality=quality,  # type: ignore[arg-type]
    )
    return text, signals


def _looks_multicolumn(page) -> bool:
    words = page.extract_words() or []
    if len(words) < 30:
        return False
    width = float(page.width or 1)
    xs = [float(w["x0"]) for w in words]
    left = sum(1 for x in xs if x < width * 0.42)
    right = sum(1 for x in xs if x > width * 0.52)
    if left < 15 or right < 15:
        return False
    return min(left, right) / max(left, right) > 0.35
