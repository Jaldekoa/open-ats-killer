from app.llm.extract import coerce_extracted, _is_empty
from app.parsers.detect import kind_of
from app.schemas import CVData


def test_coerce_maps_aliases():
    payload = {
        "personal": {"full_name": "Ana Pérez", "title": "Backend"},
        "experience": [
            {
                "company": "Acme",
                "puesto": "Dev",
                "descripcion": "- Hizo algo\n- Otra cosa",
            }
        ],
        "skills": {"languages": ["Python"], "tools": ["Docker"]},
    }
    cv = CVData.model_validate(coerce_extracted(payload))
    assert cv.personalInfo.nombre == "Ana Pérez"
    assert cv.personalInfo.cargo == "Backend"
    assert cv.experiencia[0].empresa == "Acme"
    assert cv.experiencia[0].cargo == "Dev"
    assert len(cv.experiencia[0].bullets) == 2
    assert "Python" in cv.habilidades.languages
    assert not _is_empty(cv)


def test_empty_cv_detected():
    assert _is_empty(CVData())


def test_kind_of_uses_mime_when_name_missing():
    assert kind_of("", "application/pdf") == "pdf"
    assert kind_of("cv.PDF", "application/octet-stream") == "pdf"
    assert kind_of("cv.docx", "application/zip") == "docx"
    assert kind_of("cv.doc", None) == ""
