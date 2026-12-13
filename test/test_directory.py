"""Check the upload archive, independent of local plugin discovery."""
import json
import struct
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]


class DirectoryPackage(unittest.TestCase):
    def test_claude_folder_keeps_links_in_listing_and_preserves_skill_metadata(self):
        with tempfile.TemporaryDirectory() as out:
            folder = Path(out) / "claude"
            script = ROOT / "scripts/package-directory.py"
            subprocess.run([sys.executable, script, "--claude", folder], check=True)
            subprocess.run([sys.executable, script, out], check=True)
            with ZipFile(next(Path(out).glob("*.zip"))) as bundle:
                manifest = json.loads((folder / ".claude-plugin/plugin.json").read_text())
                listing = json.loads(bundle.read("plugin.json"))["extensions"]["com.openai"]["interface"]
                self.assertEqual(manifest["displayName"], f"{listing['displayName']} by {manifest['author']['name']}")
                self.assertEqual(manifest["privacyPolicyUrl"], listing["privacyPolicyURL"])
                self.assertNotEqual(manifest["documentationUrl"], manifest["privacyPolicyUrl"])
                self.assertNotIn("mcpServers", manifest)
                self.assertEqual(manifest["icon"], "./.claude-plugin/icon.png")
                logo = listing["logo"].removeprefix("./")
                self.assertEqual((folder / manifest["icon"]).read_bytes(), bundle.read(logo))
                self.assertEqual((folder / "LICENSE").read_bytes(), bundle.read("LICENSE"))
                readme = (folder / "README.md").read_text()
                self.assertEqual(readme.splitlines()[0], "# " + manifest["displayName"])
                self.assertIn("Nell Cant", readme)
                self.assertIn("https://creativecommons.org/licenses/by/4.0/", readme)
                self.assertIn("https://www.inaturalist.org/observations/upload", readme)
                skills = {name for name in bundle.namelist() if name.endswith("/SKILL.md")}
                self.assertEqual(len(skills), 5)
                for name in skills:
                    with self.subTest(skill=name):
                        text = (folder / name).read_text()
                        metadata, _, body = text.partition("\n---\n")
                        self.assertEqual(metadata, bundle.read(name).decode().partition("\n---\n")[0])
                        self.assertNotRegex(text, r"(?i)://|@|\]\(|[a-z0-9-]+\.[a-z]{2,}\b|\$\w|```")
                        self.assertIn("Never sign in", body)
                        self.assertGreater(len(body.split()), 120)
                files = {p.relative_to(folder).as_posix() for p in folder.rglob("*") if p.is_file()}
                expected = {".claude-plugin/plugin.json", ".claude-plugin/icon.png", "README.md", "LICENSE"}
                self.assertEqual(files, skills | expected)
                self.assertTrue(all((folder / name).stat().st_size < 5 * 1024**2 for name in files))

    def test_skills_only_archive(self):
        with tempfile.TemporaryDirectory() as out:
            subprocess.run([sys.executable, ROOT / "scripts/package-directory.py", out], check=True)
            archive, = Path(out).glob("*.zip")
            with ZipFile(archive) as bundle:
                manifest = json.loads(bundle.read("plugin.json"))
                self.assertEqual(manifest["name"], "inaturalist-field-skills")
                self.assertEqual(archive.stem, f'{manifest["name"]}-{manifest["version"]}')
                self.assertNotIn("apps", manifest)
                settings = manifest["extensions"]["com.openai"]
                self.assertNotIn("apps", settings)
                self.assertEqual(settings["publication"]["countries"], [])
                self.assertIs(settings["review"]["commerce"], False)
                listing = settings["interface"]
                self.assertEqual(listing["category"], "Education & Research")
                for field in ("displayName", "shortDescription"):
                    self.assertTrue(0 < len(listing[field]) <= 30)
                for field in ("websiteURL", "privacyPolicyURL", "termsOfServiceURL", "supportURL"):
                    self.assertTrue(listing[field].startswith("https://"))
                sources = sorted((ROOT / "skills").glob("*/SKILL.md"))
                self.assertEqual(len(sources), 5)
                self.assertEqual(len(settings["review"]["prompts"]), len(sources))
                expected = {"plugin.json", "LICENSE", "assets/credits.md"}
                for key in ("logo", "composerIcon"):
                    path = listing[key].removeprefix("./")
                    expected.add(path)
                    image = bundle.read(path)
                    self.assertEqual(image[:8], b"\x89PNG\r\n\x1a\n")
                    self.assertEqual(struct.unpack(">II", image[16:24]), (512, 512))
                for source in sources:
                    path = source.relative_to(ROOT).as_posix()
                    guide = str(source.parent.relative_to(ROOT).as_posix()) + "/references/web.md"
                    expected.update([path, guide])
                    body = bundle.read(path).decode()
                    self.assertIn(f"name: {source.parent.name}\n", body)
                    self.assertIn("(references/web.md)", body)
                    self.assertNotRegex(body, r"inat-agent |CLI and MCP|install .*server|hotspot_sample")
                    self.assertIn(b"www.inaturalist.org", bundle.read(guide))
                self.assertCountEqual(bundle.namelist(), expected)
