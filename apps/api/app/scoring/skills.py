from __future__ import annotations

from app.schemas import CVData, SkillGroups

LANGUAGES = {
    "java",
    "javascript",
    "typescript",
    "python",
    "sql",
    "html",
    "css",
    "go",
    "golang",
    "rust",
    "php",
    "c++",
    "c#",
    "csharp",
    "kotlin",
    "swift",
    "ruby",
    "scala",
    "r",
    "bash",
    "shell",
    "matlab",
}
FRAMEWORKS = {
    "spring",
    "spring boot",
    "angular",
    "react",
    "vue",
    "svelte",
    "django",
    "flask",
    "fastapi",
    "rails",
    "next.js",
    "nextjs",
    "nuxt",
    "laravel",
    ".net",
    "dotnet",
    "express",
    "nestjs",
    "flutter",
    "langchain",
}
DATABASES = {
    "mysql",
    "postgresql",
    "postgres",
    "mongodb",
    "mongo",
    "redis",
    "neo4j",
    "oracle",
    "sqlite",
    "dynamodb",
    "elasticsearch",
    "cassandra",
    "mariadb",
}
TOOLS = {
    "docker",
    "kubernetes",
    "k8s",
    "jenkins",
    "kafka",
    "rabbitmq",
    "sonarqube",
    "maven",
    "git",
    "github",
    "gitlab",
    "aws",
    "gcp",
    "azure",
    "terraform",
    "ansible",
    "linux",
    "nginx",
    "flink",
    "ollama",
    "figma",
    "jira",
    "notion",
    "sketch",
}
PRACTICES = {
    "agile",
    "scrum",
    "kanban",
    "solid",
    "solid principles",
    "tdd",
    "bdd",
    "code reviews",
    "ci/cd",
    "devops",
    "pair programming",
    "ddd",
}


def flatten_skills(cv: CVData) -> list[str]:
    h = cv.habilidades
    seen: set[str] = set()
    out: list[str] = []
    for group in (h.languages, h.frameworks, h.databases, h.tools, h.practices):
        for item in group:
            key = item.strip()
            if not key:
                continue
            low = key.lower()
            if low in seen:
                continue
            seen.add(low)
            out.append(key)
    return out


def categorize_flat(items: list[str]) -> SkillGroups:
    groups = SkillGroups()
    for raw in items:
        item = raw.strip()
        if not item:
            continue
        key = item.lower()
        if key in LANGUAGES:
            groups.languages.append(item)
        elif key in FRAMEWORKS:
            groups.frameworks.append(item)
        elif key in DATABASES:
            groups.databases.append(item)
        elif key in PRACTICES or "solid" in key or "review" in key:
            groups.practices.append(item)
        else:
            groups.tools.append(item)
    return groups
