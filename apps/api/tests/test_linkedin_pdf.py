from pathlib import Path

from app.llm.linkedin import _resolve_nombre
from app.parsers.linkedin_pdf import parse_linkedin_pdf

PROFILE = Path(__file__).resolve().parents[3] / "examples" / "Profile.pdf"


def test_linkedin_pdf_keeps_sidebar_out_of_about():
    text = parse_linkedin_pdf(PROFILE.read_bytes())
    assert "## Nombre" in text
    assert "Jon Aldekoa" in text
    assert "## Titular" in text
    assert "FastAPI" in text
    assert "## Extracto / About" in text

    about = text.split("## Extracto / About", 1)[1].split("## ", 1)[0]
    assert "Extensiones de Chrome" not in about
    assert "Programación de aplicaciones" not in about
    assert "I learned to program" in about

    assert "Extensiones de Chrome" in text
    assert "## Aptitudes" in text
    assert "## Certificaciones" in text
    assert "AWS Fundamentals" in text


def test_resolve_nombre_prefers_heading_over_placeholder():
    labeled = "## Nombre\nJon Aldekoa Vázquez\n\n## Titular\nBackend"
    assert _resolve_nombre("el candidato", labeled) == "Jon Aldekoa Vázquez"
    assert _resolve_nombre("María", labeled) == "Jon Aldekoa Vázquez"
    assert _resolve_nombre("Lucía Navarro", labeled) == "Lucía Navarro"
