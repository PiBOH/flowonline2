#!/usr/bin/env python3
"""CHANGELOG.dev.md -> CHANGELOG.md.

CHANGELOG.dev.md is the record: every entry with the whole story, no word
limit. CHANGELOG.md is the generated short changelog: one line per change,
the entry's own head and nothing else. Never edit CHANGELOG.md by hand.

Rules, per line of the dev file:

  * a heading is copied as it is (a `### ... Commits` subsection is dropped
    with its list, because a commit list is history, not a change);
  * a blank line is copied as it is;
  * a note at column 0 (`> ...` or a `**bold**` paragraph) is copied as it is;
  * a bullet carrying a tag (`- [WEB] ...`) or a bold head is reduced to its
    head: a bold lead-in (`**Title:**`) keeps its first sentence of detail,
    otherwise the bold head or the first sentence of the bullet is used;
  * a heading with no lines left under it is dropped;
  * any other bullet (`- ...`, a sub-item) is dropped;
  * a continuation line (indented) belongs to the entry above it and is
    dropped.

The output starts with the project's Keep a Changelog header and uses CRLF
line endings. Run with `--check` to verify the two files are in sync without
writing anything.
"""
import re
import sys

SRC = "CHANGELOG.dev.md"
DST = "CHANGELOG.md"

HEADER = """# Changelog

All notable changes to Flowonline2 are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning.](https://semver.org/spec/v2.0.0.html).

---
"""

TAGGED = re.compile(r"^- \[([A-Z\]]+)\](?: \[([A-Z]+)\])?\s*(.*)$")
ANY_BULLET = re.compile(r"^- \s*(.*)$")
COMMITS = re.compile(r"^###\s.*Commits\s*$", re.IGNORECASE)


def _tidy(inner, limit=22):
    """One sentence: a long head stops at its first clause, and ends with a stop."""
    inner = inner.strip()
    if len(inner.split()) > limit:
        best = None
        for pat in (r"[.!?](\s|$)", r":\s", r"\s[—–]\s", r"\s-\s", r",\s", r";\s"):
            for m in re.finditer(pat, inner):
                head = inner[: m.end()]
                if len(head.split()) >= 6 and (best is None or len(head) < len(best)):
                    best = head
                break
        if best:
            inner = best.strip().rstrip(",;:-").strip()
    if not inner.endswith((".", "!", "?", ":")):
        inner += "."
    return inner


def _sentence(text):
    """The first sentence of a text, with a closing stop."""
    text = text.strip()
    m = re.match(r"(.{10,}?[.!?])(\s|$)", text)
    if m:
        text = m.group(1)
    if not text.endswith((".", "!", "?", ":")):
        text += "."
    return text


def head_of(rest):
    """The change itself: bold lead-in plus first sentence, or the first sentence."""
    r = rest.strip()
    if r.startswith("**"):
        end = r.find("**", 2)
        if end > 0:
            bold = r[2:end].strip()
            tail = r[end + 2:].strip()
            if tail:
                return f"**{bold}** " + _sentence(tail)
            return "**" + _tidy(bold) + "**"
    return _sentence(r)


def render(src):
    """Return (lines, stats) for the generated changelog body."""
    out = []
    stats = {"heads": 0, "sentences": 0, "dropped_bullets": 0, "continuations": 0, "notes": 0}
    skip_section = False
    for line in src:
        if not line.strip():
            out.append("")
            continue
        if line.startswith("#"):
            skip_section = bool(COMMITS.match(line))
            if not skip_section:
                out.append(line)
            continue
        if skip_section:
            continue
        if line.startswith(("  ", "\t")):
            stats["continuations"] += 1
            continue
        m = TAGGED.match(line)
        if m:
            tag, tag2, rest = m.group(1), m.group(2), m.group(3)
            prefix = f"[{tag}]" + (f" [{tag2}]" if tag2 else "")
            head = head_of(rest)
            stats["heads" if head.startswith("**") else "sentences"] += 1
            out.append(f"- {prefix} {head}".rstrip())
            continue
        m = ANY_BULLET.match(line)
        if m:
            rest = m.group(1).strip()
            if rest.startswith("**"):
                head = head_of(rest)
                stats["heads"] += 1
                out.append(f"- {head}".rstrip())
            else:
                stats["dropped_bullets"] += 1
            continue
        # a note at column 0
        if line.startswith(">") or line.startswith("**"):
            stats["notes"] += 1
            out.append(line)
            continue
        stats["continuations"] += 1

    clean = []
    for line in out:
        if line == "" and clean and clean[-1] == "":
            continue
        clean.append(line)
    while clean and clean[-1] == "":
        clean.pop()
    while clean and clean[0] == "":
        clean.pop(0)

    # Drop `###` subsections with no lines left under them; release headings stay.
    kept = []
    i = 0
    while i < len(clean):
        line = clean[i]
        if line.startswith("### "):
            j = i + 1
            while j < len(clean) and clean[j] == "":
                j += 1
            if j >= len(clean) or clean[j].startswith("#"):
                i += 1
                continue
        kept.append(line)
        i += 1
    clean = []
    for line in kept:
        if line == "" and clean and clean[-1] == "":
            continue
        clean.append(line)
    while clean and clean[-1] == "":
        clean.pop()
    return clean, stats


def main():
    src = open(SRC, "rb").read().decode("utf-8").replace("\r\n", "\n").split("\n")
    clean, stats = render(src)
    text = HEADER + "\n" + "\n".join(clean) + "\n"
    data = text.replace("\n", "\r\n").encode("utf-8")

    if "--check" in sys.argv[1:]:
        try:
            current = open(DST, "rb").read()
        except FileNotFoundError:
            current = b""
        if current != data:
            print(f"{DST} is out of date; run: python scripts/split_changelog.py")
            return 1
        print(f"{DST} is up to date ({len(clean)} lines, {sum(1 for l in clean if l.startswith('- '))} bullets)")
        return 0

    open(DST, "wb").write(data)
    print(stats)
    print(f"{DST}: {len(clean)} lines, {sum(1 for l in clean if l.startswith('- '))} bullets")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
