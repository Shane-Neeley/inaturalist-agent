"""Build the portable web-based skill edition for plugin-directory upload."""
import json
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
REPO = "https://github.com/Shane-Neeley/inaturalist-agent"


def build(destination):
    manifest = json.loads((ROOT / "plugin.json").read_text())
    version = manifest["version"]
    manifest.update(
        name="inaturalist-field-skills",
        homepage="https://shane-neeley.github.io/inaturalist-agent/",
        description="Five field workflows for wildlife sightings, seasonal comparisons, media credits, bioblitz recaps, and individually reviewed contributions.",
        keywords=["wildlife", "citizen science", "field guide", "biodiversity", "iNaturalist"],
    )
    interface = manifest["extensions"]["com.openai"]["interface"]
    interface.update(
        displayName="Field Skills for iNaturalist",
        shortDescription="Wildlife records and credits",
        longDescription="Build a field guide, compare seasonal sightings, or find out who recorded that frog. Five independent skills guide you through public iNaturalist records and help you prepare an observation or comment for individual human review. Use a host with web access or bring your own records.",
        capabilities=["Build field guides", "Compare sightings", "Credit media", "Review projects", "Draft contributions"],
        websiteURL=manifest["homepage"],
        supportURL=REPO + "/issues",
        privacyPolicyURL=REPO + "/blob/main/docs/privacy.md",
        termsOfServiceURL=REPO + "/blob/main/LICENSE",
        logo="./assets/bullfrog-icon.jpg",
        composerIcon="./assets/bullfrog-icon.jpg",
    )
    destination.mkdir(parents=True, exist_ok=True)
    archive = destination / f"inaturalist-field-skills-{version}.zip"
    with ZipFile(archive, "w") as bundle:
        def add(name, data):
            info = ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            info.external_attr = 0o100644 << 16
            bundle.writestr(info, data, compress_type=ZIP_DEFLATED)

        add("plugin.json", json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")
        add("LICENSE", (ROOT / "LICENSE").read_bytes())
        add("assets/bullfrog-icon.jpg", (ROOT / "docs/assets/bullfrog-icon.jpg").read_bytes())
        add("assets/credits.md", (ROOT / "docs/credits.md").read_bytes())
        web_guide = (ROOT / "docs/field-tools-on-the-web.md").read_bytes()
        for skill in sorted((ROOT / "skills").glob("*/SKILL.md")):
            frontmatter, separator, instructions = skill.read_text().partition("\n---\n")
            if not frontmatter.startswith("---\n") or not separator:
                raise ValueError(f"Invalid skill metadata: {skill.name}")
            folder = "skills/" + skill.parent.name
            route = "Use [the web workflow](references/web.md) for every named tool below. This edition runs through public iNaturalist pages and private drafts in the conversation. The CLI and MCP commands describe optional tools in the full plugin.\n\n"
            add(folder + "/SKILL.md", frontmatter + separator + "\n" + route + instructions.lstrip())
            add(folder + "/references/web.md", web_guide)
    return archive


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 scripts/package-directory.py OUTPUT_DIRECTORY")
    print(build(Path(sys.argv[1])))
