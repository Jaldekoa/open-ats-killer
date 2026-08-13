from app.schemas import FormatSignals


def parse_text(data: bytes, file_type: str) -> tuple[str, FormatSignals]:
    text = data.decode("utf-8", errors="replace").strip()
    quality: str
    if not text:
        quality = "empty"
    elif len(text) < 200:
        quality = "poor"
    else:
        quality = "good"

    signals = FormatSignals(
        file_type=file_type,
        page_count=1,
        has_tables="|" in text and text.count("|") > 8,
        has_images=False,
        has_multi_column=False,
        char_count=len(text),
        extraction_quality=quality,  # type: ignore[arg-type]
    )
    return text, signals
