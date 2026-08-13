from io import BytesIO

from docx import Document

from app.schemas import FormatSignals


def parse_docx(data: bytes) -> tuple[str, FormatSignals]:
    doc = Document(BytesIO(data))
    paragraphs = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
    table_cells: list[str] = []
    has_tables = False
    for table in doc.tables:
        if table.rows:
            has_tables = True
        for row in table.rows:
            for cell in row.cells:
                if cell.text.strip():
                    table_cells.append(cell.text.strip())

    text = "\n".join(paragraphs + table_cells)
    quality: str
    if not text.strip():
        quality = "empty"
    elif len(text.strip()) < 200:
        quality = "poor"
    else:
        quality = "good"

    signals = FormatSignals(
        file_type="docx",
        page_count=0,
        has_tables=has_tables,
        has_images=bool(doc.inline_shapes),
        has_multi_column=False,
        char_count=len(text),
        extraction_quality=quality,  # type: ignore[arg-type]
    )
    return text, signals
