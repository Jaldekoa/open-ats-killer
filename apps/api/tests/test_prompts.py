from app.llm.load_prompts import PROMPTS_DIR, load_prompt
from app.scoring.stats import compute_stats
from app.schemas import CVData, ExperienceItem, PersonalInfo, SkillGroups


def test_prompts_exist_and_have_placeholders():
    extract = load_prompt("extract")
    assert "{cv_text}" in extract.user
    assert "languages" in extract.system.lower()

    score = load_prompt("score")
    assert "{cv_json}" in score.user
    assert "{signals_json}" in score.user
    assert "overall" in score.system.lower()

    translate = load_prompt("translate")
    assert "{target}" in translate.user
    assert "{cv_json}" in translate.user

    names = {p.name for p in PROMPTS_DIR.glob("*.md")}
    assert names == {"extract.md", "score.md", "translate.md"}


def test_stats_are_not_a_score():
    filled = CVData(
        personalInfo=PersonalInfo(nombre="Ana Pérez", cargo="Backend", email="ana@example.com"),
        experiencia=[
            ExperienceItem(empresa="Acme", cargo="Backend", fechaInicio="2020", actual=True, bullets=["Ship"])
        ],
        habilidades=SkillGroups(languages=["Python"], tools=["Docker"]),
    )
    stats = compute_stats(filled)
    assert stats.words > 5
    assert stats.pages >= 1
