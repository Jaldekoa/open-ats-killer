from typing import Literal

from pydantic import BaseModel, Field, model_validator

from app.ids import new_id


class PersonalInfo(BaseModel):
    nombre: str = ""
    cargo: str = ""
    email: str = ""
    telefono: str = ""
    linkedin: str = ""
    ubicacion: str = ""
    website: str = ""
    foto: str = ""


class ExperienceItem(BaseModel):
    id: str = ""
    empresa: str = ""
    cargo: str = ""
    ubicacion: str = ""
    fechaInicio: str = ""
    fechaFin: str = ""
    actual: bool = False
    bullets: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def ensure_id(self):
        if not self.id:
            self.id = new_id("exp")
        return self


class ProjectItem(BaseModel):
    id: str = ""
    nombre: str = ""
    descripcion: str = ""
    url: str = ""

    @model_validator(mode="after")
    def ensure_id(self):
        if not self.id:
            self.id = new_id("proj")
        return self


class EducationItem(BaseModel):
    id: str = ""
    institucion: str = ""
    titulo: str = ""
    campo: str = ""
    fechaInicio: str = ""
    fechaFin: str = ""
    logros: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def ensure_id(self):
        if not self.id:
            self.id = new_id("edu")
        return self


class SkillGroups(BaseModel):
    languages: list[str] = Field(default_factory=list)
    frameworks: list[str] = Field(default_factory=list)
    databases: list[str] = Field(default_factory=list)
    tools: list[str] = Field(default_factory=list)
    practices: list[str] = Field(default_factory=list)


class LanguageItem(BaseModel):
    id: str = ""
    idioma: str = ""
    nivel: str = ""

    @model_validator(mode="after")
    def ensure_id(self):
        if not self.id:
            self.id = new_id("lang")
        return self


class CertificationItem(BaseModel):
    id: str = ""
    nombre: str = ""
    emisor: str = ""
    fecha: str = ""
    url: str = ""

    @model_validator(mode="after")
    def ensure_id(self):
        if not self.id:
            self.id = new_id("cert")
        return self


DEFAULT_SECTION_ORDER = [
    "resumen",
    "habilidades",
    "experiencia",
    "proyectos",
    "educacion",
    "certificados",
    "idiomas",
]


class CVLayout(BaseModel):
    order: list[str] = Field(default_factory=lambda: list(DEFAULT_SECTION_ORDER))
    hidden: list[str] = Field(default_factory=list)


class CVData(BaseModel):
    """Borrador del editor. Compatible con cv-editor-draft de nan.builders."""

    personalInfo: PersonalInfo = Field(default_factory=PersonalInfo)
    resumen: str = ""
    experiencia: list[ExperienceItem] = Field(default_factory=list)
    proyectos: list[ProjectItem] = Field(default_factory=list)
    educacion: list[EducationItem] = Field(default_factory=list)
    habilidades: SkillGroups = Field(default_factory=SkillGroups)
    idiomas: list[LanguageItem] = Field(default_factory=list)
    certificados: list[CertificationItem] = Field(default_factory=list)
    layout: CVLayout = Field(default_factory=CVLayout)


class FormatSignals(BaseModel):
    file_type: str = "unknown"
    page_count: int = 0
    has_tables: bool = False
    has_images: bool = False
    has_multi_column: bool = False
    char_count: int = 0
    extraction_quality: Literal["good", "poor", "empty"] = "good"


class ScoreBreakdown(BaseModel):
    overall: int = Field(ge=0, le=100)
    keywords: int = Field(ge=0, le=100)
    format: int = Field(ge=0, le=100)
    experience: int = Field(ge=0, le=100)
    stack: int = Field(ge=0, le=100)
    label: str = ""
    summary: str = ""


class AnalysisStats(BaseModel):
    words: int = 0
    pages: int = 1
    keyword_density: float = 0.0


class Improvement(BaseModel):
    severity: Literal["alta", "media", "baja"] = "media"
    title: str
    items: list[str] = Field(default_factory=list)


class LLMScoreResult(BaseModel):
    """What the model must return when scoring. LangChain binds this schema."""

    overall: int = Field(ge=0, le=100)
    keywords: int = Field(ge=0, le=100)
    format: int = Field(ge=0, le=100)
    experience: int = Field(ge=0, le=100)
    stack: int = Field(ge=0, le=100)
    label: str = ""
    summary: str = ""
    seniority: str = ""
    improvements: list[Improvement] = Field(default_factory=list)
    skills_detected: list[str] = Field(default_factory=list)


class AnalysisResult(BaseModel):
    cv: CVData
    score: ScoreBreakdown
    stats: AnalysisStats = Field(default_factory=AnalysisStats)
    improvements: list[Improvement] = Field(default_factory=list)
    seniority: str = ""
    skills_detected: list[str] = Field(default_factory=list)
    format_signals: FormatSignals = Field(default_factory=FormatSignals)
    model: str = ""


class ScoreRequest(BaseModel):
    cv: CVData
    format_signals: FormatSignals | None = None


class TranslateRequest(BaseModel):
    cv: CVData
    target: Literal["en", "es"]


class HealthResponse(BaseModel):
    ok: bool
    ollama: bool
    model: str
    default_model: str = ""
    models: list[str] = Field(default_factory=list)
    ollama_url: str
    detail: str = ""


class LinkedInScore(BaseModel):
    overall: int = Field(ge=0, le=100)
    headline: int = Field(ge=0, le=100)
    about: int = Field(ge=0, le=100)
    experience: int = Field(ge=0, le=100)
    skills: int = Field(ge=0, le=100)
    visibility: int = Field(ge=0, le=100)
    label: str = ""
    summary: str = ""


class LinkedInResult(BaseModel):
    nombre: str = ""
    headline: str = ""
    about: str = ""
    score: LinkedInScore
    improvements: list[Improvement] = Field(default_factory=list)
    skills_detected: list[str] = Field(default_factory=list)
    pdf_no_incluye: list[str] = Field(default_factory=list)
    model: str = ""


class MatchResult(BaseModel):
    overall: int = Field(ge=0, le=100)
    label: str = ""
    summary: str = ""
    oferta_titulo: str = ""
    keywords_ok: list[str] = Field(default_factory=list)
    keywords_faltan: list[str] = Field(default_factory=list)
    fortalezas: list[str] = Field(default_factory=list)
    gaps: list[Improvement] = Field(default_factory=list)
    cambios: list[Improvement] = Field(default_factory=list)
    model: str = ""


class MatchRequest(BaseModel):
    cv: CVData
    oferta: str


class OfferResult(BaseModel):
    titulo: str = ""
    empresa: str = ""
    worth_score: int = Field(ge=0, le=100)
    worth_label: str = ""
    summary: str = ""
    dice: list[str] = Field(default_factory=list)
    no_dice: list[str] = Field(default_factory=list)
    green_flags: list[str] = Field(default_factory=list)
    red_flags: list[str] = Field(default_factory=list)
    salario: str = ""
    modalidad: str = ""
    preguntas: list[str] = Field(default_factory=list)
    model: str = ""


class OfferRequest(BaseModel):
    texto: str = ""
    url: str = ""
