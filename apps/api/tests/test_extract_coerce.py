from app.llm.extract import coerce_extracted, _is_empty
from app.llm.score import _fix_greeting
from app.offer_input import html_to_text
from app.parsers.detect import kind_of
from app.schemas import CVData, PersonalInfo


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


def test_greeting_replaces_any_first_name():
    cv = CVData(personalInfo=PersonalInfo(nombre="Jon Aldekoa"))
    assert _fix_greeting("Hola María, tu CV alcanza un 72.", cv) == "Hola Jon, tu CV alcanza un 72."


def test_html_to_text_strips_tags():
    assert "hola" in html_to_text("<html><script>x</script><p>hola</p></html>").lower()


def test_kind_of_uses_mime_when_name_missing():
    assert kind_of("", "application/pdf") == "pdf"
    assert kind_of("cv.PDF", "application/octet-stream") == "pdf"
    assert kind_of("cv.docx", "application/zip") == "docx"
    assert kind_of("cv.doc", None) == ""
