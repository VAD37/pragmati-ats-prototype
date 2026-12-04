# /// script
# requires-python = ">=3.9"
# dependencies = ["markdown>=3.5"]
# ///
"""Build the Week 3 delivery page: Overview, 10, 11, 12 and Source in one file.

Run from the repo root:  uv run .agents/docs/delivery/site/build.py
Output: .agents/docs/delivery/site/index.html (one self-contained page).

A copy of the course site's v2 builder (sources/reports/fde-proposal/v2/build.py),
cut down to these five files. Same front matter (tab, id, status, lint), same
internal tabs (split at named H2s), same prose lint and link check. Changes:
  - a leading "Agent draft." line is skipped before the front matter;
  - Source rows get id="ref-SR-NN" at build time, so a number links to its row;
  - images under img/ are embedded as data URIs, so the page needs no other file.
"""
import base64
import datetime
import html
import re
import sys
from pathlib import Path

import markdown
from markdown.extensions.toc import slugify

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[3]
TEMPLATE = HERE / "site-template.html"
OUT = HERE / "index.html"

STATUSES = ("stub", "draft", "ready", "submitted")

ARTIFACTS = [
    ("Week 3", [
        dict(id="overview", src=HERE / "00-overview.md", label="Overview"),
        dict(id="a10", src=HERE / "10-prototype.md", label="10 Prototype",
             split=[("picks", "Picks", "The three picks"), ("flows", "Flows", "The flows"),
                    ("impact", "Impact", "Impact Statements"), ("built", "Built", "What is built"),
                    ("proof", "Proof", "End-to-end proof"), ("left", "Left out", "Left out")]),
        dict(id="a11", src=HERE / "11-validation.md", label="11 Validation",
             split=[("audiences", "Audiences", "Two audiences"), ("hypotheses", "Hypotheses", "Hypotheses"),
                    ("script", "Script", "The clinic script"), ("log", "Change log", "Clinic Change Log")]),
        dict(id="a12", src=HERE / "12-telemetry.md", label="12 Telemetry",
             split=[("events", "Events", "The event shape"), ("trace", "Trace", "Each statement number"),
                    ("calls", "AI calls", "Cost and speed"), ("cost", "Cost", "Cost per evaluation")]),
    ]),
    ("Source", [
        dict(id="source", src=HERE / "90-source.md", label="Source"),
    ]),
]
DEFAULT = "overview"

# Patterns the reader must never see in the prose (outcome.md, rules 7 and 11).
BANNED = [
    (r"[\w.-]+\.(?:csv|jsonl?|md|log|sql|py|ts|mjs|yaml|pdf|xlsx|xlsm)\b", "file name"),
    (r"\[\d+\]", "bracket citation"),
    (r"§", "section mark"),
    (r"\bSH-\d", "stakeholder code"),
    (r"\bCC-\d{3}", "cost-centre code"),
    (r"\bTEN-[A-Z0-9]", "customer code"),
    (r"\bTCK-\d", "ticket code"),
    (r"\bD-\d\d", "defect code"),
    (r"CLUE-|RH-\d|\bUXR-|\bPOST-\d|\bSRV-|\bEVAL-\d", "case tag"),
    (r"\b(?:CB|SI|M)\d{1,2}\b", "clinic ID"),
    (r"\b(?:CB|SI)-F\d", "flow code"),
    (r"\bN\d{1,2}\b", "number-check code"),
    (r"\bSR-\d\d\b", "source code in prose"),
    (r"\bPL\d\b", "internal code"),
    (r"instructor_pack", "private source"),
    (r"vad37", "private handle"),
    (r"\bTODO\b", "todo mark"),
    (r"/api/", "route in prose"),
]
PUBLIC_SUBS = [(r"estimate by vad37", "our estimate")]


def split_front_matter(text):
    text = re.sub(r"^Agent draft\.\s*\n", "", text)
    meta = {}
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n", text, re.S)
    if m:
        for line in m.group(1).splitlines():
            if ":" in line:
                k, v = line.split(":", 1)
                meta[k.strip()] = v.strip()
        text = text[m.end():]
    return meta, text


def public(text):
    for pat, rep in PUBLIC_SUBS:
        text = re.sub(pat, rep, text)
    return text


def normalise(text):
    """Python-Markdown needs a blank line before a list that follows a paragraph."""
    lines, fence = [], False
    for line in text.splitlines():
        if line.lstrip().startswith("```"):
            fence = not fence
        is_item = re.match(r"\s*(?:[-*+]|\d+\.) ", line)
        if not fence and is_item and lines and lines[-1].strip() \
                and not re.match(r"\s*(?:[-*+]|\d+\.) ", lines[-1]) and not lines[-1].startswith((" ", "\t", "|")):
            lines.append("")
        lines.append(line)
    return "\n".join(lines)


def embed_images(text):
    """![alt](img/x.webp) becomes a data URI, so the page stays one file."""
    def sub(m):
        alt, path = m.group(1), m.group(2)
        f = HERE / path
        if not f.exists():
            sys.exit(f"image not found: {path}")
        kind = {"jpg": "jpeg", "jpeg": "jpeg", "webp": "webp", "png": "png"}[f.suffix[1:].lower()]
        data = base64.b64encode(f.read_bytes()).decode()
        return f'<img alt="{html.escape(alt)}" src="data:image/{kind};base64,{data}" loading="lazy">'
    return re.sub(r"!\[([^\]]*)\]\((img/[^)]+)\)", sub, text)


def md_to_html(text, prefix):
    md = markdown.Markdown(
        extensions=["tables", "fenced_code", "toc", "attr_list", "sane_lists", "md_in_html"],
        extension_configs={"toc": {"slugify": lambda v, sep: f"{prefix}-{slugify(v, sep)}"}},
    )
    out = md.convert(text)
    return out.replace("<table>", '<div class="tbl-wrap"><table>').replace("</table>", "</table></div>")


def lint(name, body):
    prose = re.sub(r"<!--.*?-->", "", body, flags=re.S)
    prose = re.sub(r"```.*?```", "", prose, flags=re.S)
    prose = re.sub(r"\]\([^)]*\)", "]", prose)
    found = []
    for line in prose.splitlines():
        for pat, label in BANNED:
            for hit in re.findall(pat, line):
                found.append(f"  {name}: {label} '{hit}'")
    return found


def take_h1(h):
    m = re.search(r"<h1[^>]*>.*?</h1>", h, re.S)
    if not m:
        return "", h
    return m.group(0), h[:m.start()] + h[m.end():]


def h2_split(h, split, aid, warnings):
    heads = [(m.start(), re.sub(r"<[^>]+>", "", m.group(1)))
             for m in re.finditer(r"^<h2[^>]*>(.*?)</h2>", h, re.M | re.S)]
    starts = []
    for slug, label, first in split:
        hit = next((pos for pos, txt in heads if html.unescape(txt).strip().startswith(first)), None)
        if hit is None:
            warnings.append(f"  {aid}: no H2 starting '{first}'; tabs off for this artifact")
            return h, []
        starts.append(hit)
    if starts != sorted(starts):
        warnings.append(f"  {aid}: split headings out of order; tabs off")
        return h, []
    panels = []
    for i, (slug, label, _) in enumerate(split):
        end = starts[i + 1] if i + 1 < len(split) else len(h)
        panels.append((slug, label, h[starts[i]:end]))
    return h[:starts[0]], panels


def build_artifact(a, warnings):
    aid = a["id"]
    meta, text = split_front_matter(a["src"].read_text(encoding="utf-8"))
    status = meta.get("status") or a.get("status") or "stub"
    if status not in STATUSES:
        sys.exit(f"{a['src'].name}: status must be one of {STATUSES}")
    text = public(text)
    if meta.get("lint") != "off":
        warnings["lint"] += lint(a["src"].name, text)
    main_html = md_to_html(normalise(embed_images(text)), aid)
    if aid == "source":   # each Source row is a link target: #ref-SR-NN
        main_html = re.sub(r"<tr>(\s*<td>)(SR-\d\d)</td>", r'<tr id="ref-\2">\1\2</td>', main_html)
    h1, main_html = take_h1(main_html)
    label = a.get("label") or html.unescape(re.sub(r"<[^>]+>", "", h1)).strip() or aid

    panels, lead = [], main_html
    if a.get("split"):
        lead, panels = h2_split(main_html, a["split"], aid, warnings["build"])
        if not panels:
            lead = main_html
    num = re.match(r"(\d\d) ", label)
    h1_text = html.unescape(re.sub(r"<[^>]+>", "", h1)).strip()
    if num and h1 and not h1_text.startswith(num.group(1)):
        h1 = re.sub(r"^(<h1[^>]*>)", rf'\1<span class="num">{num.group(1)}</span> ', h1)
    parts = [f'<article class="art{" tabbed" if panels else ""}" id="{aid}" data-label="{html.escape(label)}" '
             f'data-group="{html.escape(a["group"])}" data-status="{status}">',
             f'<header class="art-head">{h1}</header>']
    if panels:
        tabs = "".join(
            f'<a role="tab" id="t-{aid}-{s}" href="#{aid}/{s}" aria-controls="p-{aid}-{s}" '
            f'data-tab="{s}" data-t="{html.escape(l)}">{html.escape(l)}</a>' for s, l, _ in panels)
        parts.append(f'<div class="tabbar" role="tablist" aria-label="{html.escape(label)}">{tabs}</div>')
        for i, (slug, plabel, body) in enumerate(panels):
            if i == 0 and lead.strip():
                body = lead + "\n" + body
            parts.append(f'<section class="panel" id="p-{aid}-{slug}" data-tab="{slug}" role="tabpanel" '
                         f'aria-labelledby="t-{aid}-{slug}" tabindex="0">\n{body}\n</section>')
    elif lead.strip():
        parts.append(f'<div class="lead">\n{lead}\n</div>')
    parts.append("</article>")
    return dict(id=aid, label=label, status=status, html="\n".join(parts), tabs=[s for s, _, _ in panels])


def check_links(page, arts):
    ids = set(re.findall(r'\sid="([^"]+)"', page))
    routes = set()
    for a in arts:
        routes.add(a["id"])
        routes.update(f"{a['id']}/{t}" for t in a["tabs"])
    bad = [t for t in (html.unescape(x) for x in re.findall(r'href="#([^"]*)"', page))
           if not (t in ids or t in routes)]
    return len(re.findall(r'href="#', page)), sorted(set(bad))


def main():
    warnings = {"lint": [], "build": []}
    arts, side, opts = [], [], []
    for group, items in ARTIFACTS:
        built = []
        for a in items:
            a["group"] = group
            b = build_artifact(a, warnings)
            built.append(b)
            arts.append(b)
        link = lambda b: (f'<a href="#{b["id"]}" data-art="{b["id"]}" data-status="{b["status"]}">'
                          f'<span class="lbl">{html.escape(b["label"])}</span>'
                          f'<span class="st">{b["status"]}</span></a>')
        opt = lambda b: f'<option value="{b["id"]}">{html.escape(b["label"])}</option>'
        if len(built) == 1 and built[0]["label"] == group:
            side.append(f'<div class="grp single">{link(built[0])}</div>')
            opts.append(opt(built[0]))
        else:
            side.append(f'<div class="grp"><div class="grp-name">{html.escape(group)}</div>'
                        + "".join(link(b) for b in built) + "</div>")
            opts.append(f'<optgroup label="{html.escape(group)}">' + "".join(opt(b) for b in built) + "</optgroup>")

    page = TEMPLATE.read_text(encoding="utf-8")
    page = (page.replace("{{SIDEBAR}}", "\n".join(side))
                .replace("{{OPTIONS}}", "\n".join(opts))
                .replace("{{ALIASES}}", "{}")
                .replace("{{DEFAULT}}", DEFAULT)
                .replace("{{BUILT}}", datetime.date.today().isoformat())
                .replace("{{ARTICLES}}", "\n".join(a["html"] for a in arts)))
    OUT.write_text(page, encoding="utf-8", newline="\n")
    print(f"built {OUT.relative_to(REPO).as_posix()}: {len(arts)} pages, "
          f"{sum(len(a['tabs']) for a in arts)} internal tabs, {len(page) // 1024} KB")
    for w in warnings["build"]:
        print(w)
    n, bad = check_links(page, arts)
    print(f"{n} #links checked, {len(bad)} unresolved" + (": " + ", ".join(bad) if bad else ""))
    if warnings["lint"]:
        print(f"{len(warnings['lint'])} prose warning(s):")
        print("\n".join(warnings["lint"]))


if __name__ == "__main__":
    main()
