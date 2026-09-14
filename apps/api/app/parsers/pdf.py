from __future__ import annotations

import logging
from io import BytesIO

import pdfplumber
import pypdfium2 as pdfium
from pdfminer.high_level import extract_text as pdfminer_extract

from app.schemas import FormatSignals

log = logging.getLogger("ats-killer")


def parse_pdf(data: bytes) -> tuple[str, FormatSignals]:
    if not data.lstrip().startswith(b"%PDF"):
        log.warning("Upload named PDF but magic is %r", data[:16])
        signals = _signals(page_count=0, char_count=0, quality="empty")
        return "", signals

    page_count = 0
    has_tables = False
    has_images = False
    has_multi_column = False
    text = ""

    try:
        text, page_count, has_tables, has_images, has_multi_column = _extract_pdfplumber(data)
    except Exception:
        log.exception("pdfplumber failed on %s-byte PDF", len(data))

    if not text.strip():
        try:
            fallback, n = _extract_pypdfium(data)
            if fallback.strip():
                log.info("PDF text via pypdfium2 (%s chars, %s pages)", len(fallback), n)
                text, page_count = fallback, n or page_count
        except Exception:
            log.exception("pypdfium2 failed on %s-byte PDF", len(data))

    if not text.strip():
        try:
            fallback = (pdfminer_extract(BytesIO(data)) or "").strip()
            if fallback:
                log.info("PDF text via pdfminer (%s chars)", len(fallback))
                text = fallback
        except Exception:
            log.exception("pdfminer failed on %s-byte PDF", len(data))

    text = text.strip()
    if not text:
        quality = "empty"
    elif len(text) < 200:
        quality = "poor"
    else:
        quality = "good"

    log.info(
        "PDF parsed bytes=%s pages=%s chars=%s quality=%s",
        len(data),
        page_count,
        len(text),
        quality,
    )
    return text, _signals(
        page_count=page_count,
        has_tables=has_tables,
        has_images=has_images,
        has_multi_column=has_multi_column,
        char_count=len(text),
        quality=quality,
    )


def _signals(
    *,
    page_count: int,
    char_count: int,
    quality: str,
    has_tables: bool = False,
    has_images: bool = False,
    has_multi_column: bool = False,
) -> FormatSignals:
    return FormatSignals(
        file_type="pdf",
        page_count=page_count,
        has_tables=has_tables,
        has_images=has_images,
        has_multi_column=has_multi_column,
        char_count=char_count,
        extraction_quality=quality,  # type: ignore[arg-type]
    )


def _extract_pdfplumber(data: bytes) -> tuple[str, int, bool, bool, bool]:
    pages_text: list[str] = []
    has_tables = False
    has_images = False
    has_multi_column = False
    page_count = 0

    with pdfplumber.open(BytesIO(data)) as pdf:
        page_count = len(pdf.pages)
        for page in pdf.pages:
            pages_text.append(_page_text(page))
            try:
                tables = page.extract_tables() or []
                if any(t for t in tables if t and len(t) > 1):
                    has_tables = True
            except Exception:
                log.debug("extract_tables failed on a page", exc_info=True)
            try:
                if page.images:
                    has_images = True
            except Exception:
                log.debug("page.images failed", exc_info=True)
            try:
                if _looks_multicolumn(page):
                    has_multi_column = True
            except Exception:
                log.debug("multicolumn check failed", exc_info=True)

    text = "\n\n".join(t.strip() for t in pages_text if t.strip())
    return text, page_count, has_tables, has_images, has_multi_column


def _page_text(page) -> str:
    for kwargs in ({}, {"layout": True}, {"use_text_flow": True}):
        try:
            got = page.extract_text(**kwargs) or ""
        except Exception:
            got = ""
        if got.strip():
            return got
    try:
        words = page.extract_words() or []
    except Exception:
        words = []
    if words:
        return " ".join(str(w.get("text") or "") for w in words if w.get("text"))
    try:
        chars = page.chars or []
    except Exception:
        chars = []
    if chars:
        return "".join(str(c.get("text") or "") for c in chars)
    return ""


def _extract_pypdfium(data: bytes) -> tuple[str, int]:
    pdf = pdfium.PdfDocument(data)
    parts: list[str] = []
    try:
        n = len(pdf)
        for i in range(n):
            page = pdf[i]
            chunk = ""
            try:
                textpage = page.get_textpage()
                try:
                    chunk = textpage.get_text_range() or textpage.get_text_bounded() or ""
                finally:
                    textpage.close()
            finally:
                page.close()
            if chunk.strip():
                parts.append(chunk.strip())
        return "\n\n".join(parts), n
    finally:
        pdf.close()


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
