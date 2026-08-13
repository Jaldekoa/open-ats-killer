from fastapi import HTTPException, UploadFile

from app.config import settings
from app.parsers.docx import parse_docx
from app.parsers.pdf import parse_pdf
from app.parsers.text import parse_text
from app.schemas import FormatSignals

ALLOWED = {
    ".pdf": "pdf",
    ".docx": "docx",
    ".txt": "txt",
    ".md": "md",
    ".markdown": "md",
}


def extension_of(filename: str) -> str:
    name = (filename or "").lower()
    for ext in ALLOWED:
        if name.endswith(ext):
            return ext
    return ""


async def parse_upload(file: UploadFile) -> tuple[str, FormatSignals]:
    ext = extension_of(file.filename or "")
    if not ext:
        raise HTTPException(
            status_code=400,
            detail="Formato no soportado. Usa PDF, DOCX, TXT o MD.",
        )

    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="El archivo está vacío.")
    if len(data) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=400,
            detail=f"El archivo supera {settings.max_upload_mb} MB.",
        )

    kind = ALLOWED[ext]
    if kind == "pdf":
        text, signals = parse_pdf(data)
    elif kind == "docx":
        text, signals = parse_docx(data)
    else:
        text, signals = parse_text(data, kind)

    if signals.extraction_quality == "empty":
        raise HTTPException(
            status_code=422,
            detail="No se pudo extraer texto. Si es un PDF escaneado, necesitarás OCR en una versión posterior.",
        )
    return text, signals
