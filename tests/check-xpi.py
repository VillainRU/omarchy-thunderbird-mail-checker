"""Ensure the release XPI contains exactly the current extension sources."""
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1] / "thunderbird"
sources = {"manifest.json": root / "manifest.webextension.json", "background.js": root / "background.js"}
for path in (root / "_locales").rglob("messages.json"):
    sources[path.relative_to(root).as_posix()] = path

with ZipFile(root / "thunderbird-mail-checker.xpi") as package:
    files = [entry.filename for entry in package.infolist() if not entry.is_dir()]
    if sorted(files) != sorted(sources) or any(package.read(name) != path.read_bytes() for name, path in sources.items()):
        raise SystemExit("XPI does not match the extension sources; rebuild it with make xpi")
