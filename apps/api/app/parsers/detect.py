import logging

from fastapi import HTTPException, UploadFile

from app.config import settings
from app.parsers.docx import parse_docx
from app.parsers.pdf import parse_pdf
from app.parsers.text import parse_text
from app.schemas import FormatSignals

log = logging.getLogger("ats-killer")

ALLOWED = {
    ".pdf": "pdf",
    ".docx": "docx",
    ".txt": "txt",
    ".md": "md",
    ".markdown": "md",
}

MIME_TO_KIND = {
    "application/pdf": "pdf",
    "application/x-pdf": "pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
    "application/zip": "",  # solo si el nombre acaba en .docx
    "text/plain": "txt",
    "text/markdown": "md",
    "text/x-markdown": "md",
}


def extension_of(filename: str) -> str:
    name = (filename or "").lower()
    for ext in ALLOWED:
        if name.endswith(ext):
            return ext
    return ""


def kind_of(filename: str, content_type: str | None) -> str:
    ext = extension_of(filename)
    if ext:
        return ALLOWED[ext]
    mime = (content_type or "").split(";")[0].strip().lower()
    if mime in MIME_TO_KIND and MIME_TO_KIND[mime]:
        return MIME_TO_KIND[mime]
    return ""


async def parse_upload(file: UploadFile) -> tuple[str, FormatSignals]:
    if (file.filename or "").lower().endswith(".doc") and not (file.filename or "").lower().endswith(".docx"):
        raise HTTPException(
            status_code=400,
            detail="El .doc antiguo no está soportado. Guárdalo como .docx o PDF.",
        )
    kind = kind_of(file.filename or "", file.content_type)
    if not kind:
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

    log.info(
        "parse_upload name=%s kind=%s bytes=%s magic=%r",
        file.filename,
        kind,
        len(data),
        data[:12],
    )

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
