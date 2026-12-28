"""Рендер .puml через публичный сервер PlantUML без локальной установки.

Запуск:
    python3 docs/architecture/render.py docs/architecture/activity_diagram.puml
        -> сохранит docs/architecture/activity_diagram.png и .svg
"""

from __future__ import annotations

import sys
import zlib
import urllib.request
from pathlib import Path

PLANTUML_SERVER = "https://www.plantuml.com/plantuml"

_PLANTUML_ALPHABET = (
    "0123456789"
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    "abcdefghijklmnopqrstuvwxyz"
    "-_"
)


def _encode6bit(b: int) -> str:
    return _PLANTUML_ALPHABET[b & 0x3F]


def _append3bytes(b1: int, b2: int, b3: int) -> str:
    c1 = b1 >> 2
    c2 = ((b1 & 0x3) << 4) | (b2 >> 4)
    c3 = ((b2 & 0xF) << 2) | (b3 >> 6)
    c4 = b3 & 0x3F
    return _encode6bit(c1) + _encode6bit(c2) + _encode6bit(c3) + _encode6bit(c4)


def plantuml_encode(text: str) -> str:
    data = text.encode("utf-8")
    compressed = zlib.compress(data)[2:-4]  # deflate без заголовка/контрольной суммы
    out = []
    i = 0
    while i < len(compressed):
        b1 = compressed[i]
        b2 = compressed[i + 1] if i + 1 < len(compressed) else 0
        b3 = compressed[i + 2] if i + 2 < len(compressed) else 0
        out.append(_append3bytes(b1, b2, b3))
        i += 3
    return "".join(out)


def render(puml_path: Path, fmt: str = "png") -> Path:
    text = puml_path.read_text(encoding="utf-8")
    encoded = plantuml_encode(text)
    url = f"{PLANTUML_SERVER}/{fmt}/{encoded}"
    out_path = puml_path.with_suffix(f".{fmt}")
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "Mozilla/5.0 (plantuml-render-script)"},
    )
    with urllib.request.urlopen(req, timeout=30) as resp:  # noqa: S310
        out_path.write_bytes(resp.read())
    return out_path


def main() -> int:
    if len(sys.argv) < 2:
        print("usage: render.py path/to/file.puml [png|svg]", file=sys.stderr)
        return 2
    src = Path(sys.argv[1])
    fmts = [sys.argv[2]] if len(sys.argv) >= 3 else ["png", "svg"]
    for fmt in fmts:
        out = render(src, fmt)
        print(f"-> {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
