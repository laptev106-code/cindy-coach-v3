#!/usr/bin/env python3
"""Build a clean static deployment bundle in dist/ excluding tests, seeds, and docs."""

from __future__ import annotations

import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"

RUNTIME_FILES = [
    "index.html",
    "manifest.webmanifest",
    "service-worker.js",
]

RUNTIME_DIRS = [
    "styles",
    "src",
    "coach_core_v3",
    "icons",
]


def parse_app_shell(sw_text: str) -> list[str]:
    match = re.search(r"const\s+APP_SHELL\s*=\s*(\[[^\]]+\])", sw_text)
    if not match:
        raise RuntimeError("APP_SHELL not found in service-worker.js")
    return json.loads(match.group(1))


def main() -> int:
    if DIST.exists():
        shutil.rmtree(DIST)
    DIST.mkdir(parents=True, exist_ok=True)

    copied = 0
    total_bytes = 0

    for rel in RUNTIME_FILES:
        src = ROOT / rel
        if not src.is_file():
            raise FileNotFoundError(f"Missing runtime file: {rel}")
        dst = DIST / rel
        shutil.copy2(src, dst)
        copied += 1
        total_bytes += dst.stat().st_size

    for rel_dir in RUNTIME_DIRS:
        src_dir = ROOT / rel_dir
        if not src_dir.is_dir():
            raise FileNotFoundError(f"Missing runtime dir: {rel_dir}")
        for path in src_dir.rglob("*"):
            if not path.is_file() or "__pycache__" in path.parts:
                continue
            rel = path.relative_to(ROOT)
            dst = DIST / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(path, dst)
            copied += 1
            total_bytes += dst.stat().st_size

    sw_assets = parse_app_shell((DIST / "service-worker.js").read_text(encoding="utf-8"))
    missing_shell = []
    for asset in sw_assets:
        clean = asset.lstrip("./")
        target = DIST / ("index.html" if clean == "" else clean)
        if not target.exists():
            missing_shell.append(asset)
    if missing_shell:
        raise RuntimeError(f"APP_SHELL assets missing in dist/: {missing_shell}")

    print(
        json.dumps(
            {
                "dist": str(DIST),
                "files": copied,
                "totalBytes": total_bytes,
                "appShellVerified": len(sw_assets),
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
