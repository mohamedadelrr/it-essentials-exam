#!/usr/bin/env python3
"""Rebuild assets/js/data.js from a students JSON export.

Usage:
    python3 scripts/build-data.py path/to/students.json

Input shape (same as the sheet export):
{
  "course": "IT Essentials",
  "committees": [{"committee": "101", "hall": "101", "capacity": 250}, ...],
  "students":   [{"seat": 1, "name": "...", "id": "2620001", "committee": "101"}, ...]
}

Output is a compact JS global (window.__EXAM__) so the page also works when
opened without a server for the JSON itself.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "js" / "data.js"


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 2

    src = Path(sys.argv[1])
    data = json.loads(src.read_text(encoding="utf-8"))

    committees = [[c["committee"], c["hall"], c["capacity"]] for c in data["committees"]]
    students = [[s["id"], s["name"], s["committee"], s["seat"]] for s in data["students"]]

    ids = [s[0] for s in students]
    if len(set(ids)) != len(ids):
        raise SystemExit("Duplicate academic numbers in the input - fix before building.")

    payload = {"course": data["course"], "committees": committees, "students": students}
    js = "window.__EXAM__=" + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n"
    OUT.write_text(js, encoding="utf-8")

    print(f"{OUT} written: {len(students)} students, {len(committees)} committees, "
          f"{len(js.encode('utf-8'))} bytes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
