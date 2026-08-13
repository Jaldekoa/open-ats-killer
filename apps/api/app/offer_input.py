from __future__ import annotations

import re
from html import unescape
from urllib.parse import urlparse

import httpx
from fastapi import HTTPException, UploadFile

from app.config import settings
from app.parsers import parse_upload


def html_to_text(html: str) -> str:
    html = re.sub(r"(?is)<(script|style).*?>.*?</\1>", " ", html)
    html = re.sub(r"(?s)<[^>]+>", " ", html)
    text = unescape(re.sub(r"\s+", " ", html)).strip()
    return text


async def fetch_url_text(url: str) -> str:
    parsed = urlparse(url.strip())
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise HTTPException(status_code=400, detail="La URL no es válida.")
    try:
        async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
            res = await client.get(
                url.strip(),
                headers={"User-Agent": "OpenATSKiller/0.3 (+local)"},
            )
            res.raise_for_status()
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=422, detail=f"No se pudo descargar la URL ({exc}).") from exc
    ctype = (res.headers.get("content-type") or "").lower()
    if "pdf" in ctype:
        raise HTTPException(status_code=422, detail="La URL apunta a un PDF. Súbelo como archivo.")
    text = html_to_text(res.text) if "html" in ctype else res.text
    text = text.strip()
    if len(text) < 40:
        raise HTTPException(
            status_code=422,
            detail="La página no devolvió texto útil (a menudo las ofertas cargan con JavaScript). Pega el texto.",
        )
    return text[: settings.max_chars]


async def resolve_offer(
    texto: str = "",
    url: str = "",
    file: UploadFile | None = None,
) -> str:
    if file is not None and file.filename:
        text, _ = await parse_upload(file)
        return text[: settings.max_chars]
    if url.strip():
        return (await fetch_url_text(url))[: settings.max_chars]
    body = (texto or "").strip()
    if len(body) < 40:
        raise HTTPException(status_code=400, detail="Pega el texto de la oferta, una URL o sube un PDF/DOCX.")
    return body[: settings.max_chars]
