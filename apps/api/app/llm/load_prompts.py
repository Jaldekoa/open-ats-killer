from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

PROMPTS_DIR = Path(__file__).resolve().parents[2] / "prompts"

_HEADING = re.compile(r"^#\s+(System|User)\s*$", re.IGNORECASE)


@dataclass(frozen=True)
class PromptPair:
    system: str
    user: str


def load_prompt(name: str) -> PromptPair:
    """Load apps/api/prompts/<name>.md split on '# System' / '# User'."""
    path = PROMPTS_DIR / f"{name}.md"
    if not path.is_file():
        raise FileNotFoundError(f"Falta el prompt {path}. Cópialo desde el repo.")
    system = ""
    user = ""
    section: str | None = None
    buf: list[str] = []

    def flush() -> None:
        nonlocal system, user, buf
        text = "\n".join(buf).strip()
        buf = []
        if section == "system":
            system = text
        elif section == "user":
            user = text

    for line in path.read_text(encoding="utf-8").splitlines():
        match = _HEADING.match(line)
        if match:
            flush()
            section = match.group(1).lower()
            continue
        buf.append(line)
    flush()

    if not system or not user:
        raise ValueError(f"{path} debe tener encabezados '# System' y '# User'.")
    return PromptPair(system=system, user=user)
