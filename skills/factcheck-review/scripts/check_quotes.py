#!/usr/bin/env python3
"""Check that each quotation appears word for word in the saved source text.

Usage: python3 check_quotes.py quotes.json
Input: [{"id": "1", "quote": "exact words", "url": "https://...", "file": "sources/1.txt"}]
File paths are relative to the JSON file. An ellipsis (... or …) in a quotation
marks a cut: the parts must appear in that order.
Exit code: 0 all found, 1 a quotation is missing or not verified, 2 bad input.
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

MARKS = str.maketrans({"‘": "'", "’": "'", "“": '"', "”": '"', "‐": "-", "‑": "-", "–": "-", "—": "-"})
LATIN = "a-zA-Z0-9\u00c0-\u024f"


def plain(text):
    """Ignore differences in typography and spacing, never in words, case or numbers."""
    text = unicodedata.normalize("NFC", text).translate(MARKS)
    return re.sub(r"\s+", " ", re.sub("[\u200b\u00ad\ufeff]", "", text)).strip()


def find(part, text, start):
    """Find whole words and numbers only, so that 5% is not found inside 15%.

    Chinese and Japanese have no spaces, so they may touch a Latin word or number.
    """
    before = f"(?<![{LATIN}])(?<![0-9][.,])" if re.match(f"[{LATIN}]", part) else ""
    after = f"(?![{LATIN}])(?![.,][0-9])" if re.search(f"[{LATIN}]$", part) else ""
    return re.compile(before + re.escape(part) + after).search(text, start)


def check(item, folder):
    parts = [p for p in (plain(x) for x in re.split(r"\.{3}|…", item["quote"])) if p]
    if not parts:
        return "MISSING", "the quotation is empty"
    if not item.get("file"):
        return "NOT VERIFIED", "no saved text"
    path = folder / item["file"]
    if not path.is_file():
        return "NOT VERIFIED", f"no file at {item['file']}"
    text, start = plain(path.read_text(encoding="utf-8")), 0
    for part in parts:
        match = find(part, text, start)
        if not match:
            return "MISSING", f"not in {item['file']}: {part}"
        start = match.end()
    return "FOUND", ""


def main():
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    path = Path(sys.argv[1])
    try:
        items = json.loads(path.read_text(encoding="utf-8"))
        assert isinstance(items, list) and items, "expected a list with at least one quotation"
        for item in items:
            assert isinstance(item, dict) and isinstance(item.get("quote"), str), "each entry needs a quote"
        results = [(item, *check(item, path.parent)) for item in items]
    except (OSError, ValueError, AssertionError) as error:
        print(f"Cannot check {path}: {error}")
        return 2
    for item, status, reason in results:
        print(f"{status:12} {item.get('id', '-')}  {reason}".rstrip())
    found = sum(status == "FOUND" for _, status, _ in results)
    print(f"{found} of {len(results)} quotations found")
    return 0 if found == len(results) else 1


if __name__ == "__main__":
    sys.exit(main())
