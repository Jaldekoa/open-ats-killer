from app.schemas import CVData, ExperienceItem, PersonalInfo, SkillGroups
from app.scoring.heuristics import heuristic_analysis
from app.scoring.stats import compute_stats


def test_quantified_cv_scores_higher_than_empty():
    empty = CVData()
    filled = CVData(
        personalInfo=PersonalInfo(
            nombre="Ana Pérez",
            cargo="Backend Engineer",
            email="ana@example.com",
        ),
        resumen="Backend con 5 años en Python y FastAPI. APIs y datos.",
        experiencia=[
            ExperienceItem(
                empresa="Acme",
                cargo="Backend",
                fechaInicio="2020-01",
                actual=True,
                bullets=["Lideré la migración y reduje la latencia un 40%."],
            )
        ],
        habilidades=SkillGroups(
            languages=["Python", "SQL"],
            frameworks=["FastAPI"],
            databases=["PostgreSQL", "Redis"],
            tools=["Docker", "pytest", "Linux"],
            practices=["TDD"],
        ),
    )
    empty_score, _, _ = heuristic_analysis(empty)
    filled_score, notes, seniority = heuristic_analysis(filled)
    assert filled_score.overall > empty_score.overall
    assert filled_score.overall >= 60
    assert seniority == "Senior"
    assert filled_score.label
    assert notes
    stats = compute_stats(filled)
    assert stats.words > 10
    assert stats.pages >= 1
