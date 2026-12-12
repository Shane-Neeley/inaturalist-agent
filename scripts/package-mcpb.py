"""Build the one-click desktop MCP server and its official registry record."""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
REPO = "https://github.com/Shane-Neeley/inaturalist-agent"
SITE = "https://shane-neeley.github.io/inaturalist-agent/"
NAME = "io.github.Shane-Neeley/inaturalist-agent"
DESCRIPTION = "Explore wildlife sightings, credit field recordings, and draft a contribution for human review."


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def build(output):
    package = json.loads((ROOT / "package.json").read_text())
    version = package["version"]
    archive = output / f"inaturalist-agent-{version}.mcpb"
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as workspace:
        stage = Path(workspace) / "source"
        stage.mkdir()
        for name in ["package.json", "package-lock.json", "LICENSE"]:
            shutil.copy(ROOT / name, stage)
        subprocess.run(["npm", "ci", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund"],
                       cwd=stage, check=True)
        (stage / "src").mkdir()
        for name in ["mcp", "api", "api-schema", "api-transport", "contribution-input"]:
            shutil.copy(ROOT / "src" / f"{name}.mjs", stage / "src")
        shutil.copy(ROOT / "src" / "hotspot-samples.json", stage / "src")
        (stage / "server.mjs").write_text(
            "import { startStdio } from './src/mcp.mjs';\nawait startStdio();\n", encoding="utf-8")
        shutil.copy(ROOT / "docs/assets/bullfrog-icon.png", stage / "icon.png")
        shutil.copy(ROOT / "docs/credits.md", stage / "CREDITS.md")
        tools = json.loads(subprocess.check_output(["node", "bin/inat.mjs", "tools"], cwd=ROOT))
        write_json(stage / "manifest.json", {
            "manifest_version": "0.3", "name": package["name"], "display_name": "iNaturalist Agent",
            "version": version, "description": DESCRIPTION, "author": {"name": "Shane Neeley"},
            "homepage": SITE, "repository": {"type": "git", "url": REPO},
            "documentation": f"{REPO}/blob/v{version}/docs/setup.md", "support": f"{REPO}/issues",
            "privacy_policies": [f"{REPO}/blob/v{version}/docs/privacy.md", "https://www.inaturalist.org/pages/privacy"],
            "icon": "icon.png", "license": "MIT",
            "server": {"type": "node", "entry_point": "server.mjs",
                       "mcp_config": {"command": "node", "args": ["${__dirname}/server.mjs"]}},
            "tools": tools, "compatibility": {"runtimes": {"node": package["engines"]["node"]}}
        })
        with zipfile.ZipFile(archive, "w") as bundle:
            for path in sorted(stage.rglob("*")):
                if path.is_file() and not path.is_symlink():
                    # Stable timestamps, paths and modes keep the content hash reproducible.
                    member = zipfile.ZipInfo(path.relative_to(stage).as_posix())
                    member.create_system = 3
                    member.external_attr = 0o100644 << 16
                    bundle.writestr(member, path.read_bytes(), compress_type=zipfile.ZIP_DEFLATED)
        installed = Path(workspace) / "desktop install"
        with zipfile.ZipFile(archive) as bundle:
            bundle.extractall(installed)
        subprocess.run(["node", str(ROOT / "scripts/check-mcpb.mjs"), str(installed)], check=True)
    write_json(output / "server.json", {
        "$schema": "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
        "name": NAME, "title": "iNaturalist Agent", "version": version, "description": DESCRIPTION,
        "websiteUrl": SITE, "repository": {"url": REPO, "source": "github"},
        "icons": [{"src": f"https://raw.githubusercontent.com/Shane-Neeley/inaturalist-agent/v{version}/docs/assets/bullfrog-icon.png",
                   "mimeType": "image/png", "sizes": ["512x512"]}],
        "packages": [{"registryType": "mcpb", "identifier": f"{REPO}/releases/download/v{version}/{archive.name}",
                      "fileSha256": hashlib.sha256(archive.read_bytes()).hexdigest(), "transport": {"type": "stdio"}}]
    })


if __name__ == "__main__":
    build(Path(sys.argv[1]).resolve())
