#!/usr/bin/env python3
"""Score the experiment's 12 hypotheses. Writes silver/exp/report-data.json (aggregates only, no ids, no text)
and a local review folder .agents/local/silver/exp/review/. The owner ranking is read from the filled table at
the end of .agents/local/silver/exp/reference/jd-XX.md; until it exists, Opus's blind ranking is the reference.
Run: .agents/local/silver/tools/.venv/bin/python -I silver/exp/analyze_exp.py"""
import glob, importlib, json, os, re, statistics as st, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
v2 = importlib.import_module("v2score")

ROOT = os.path.dirname(os.path.dirname(HERE))
D = os.path.join(ROOT, ".agents/local/silver")
E = os.path.join(D, "exp")
REF = os.path.join(E, "reference")
FOCUS = ["jd-08", "jd-10"]
JDS = [f"jd-{k:02d}" for k in range(1, 11)]


def jl(p):
    return [json.loads(l) for l in open(p, encoding="utf-8") if l.strip()] if os.path.exists(p) else []


def ranks(xs):
    """Average ranks (1 = smallest) with ties."""
    order = sorted(range(len(xs)), key=lambda i: xs[i])
    r = [0.0] * len(xs); i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and xs[order[j + 1]] == xs[order[i]]:
            j += 1
        for k in range(i, j + 1):
            r[order[k]] = (i + j) / 2 + 1
        i = j + 1
    return r


def spearman(a, b):
    if len(a) < 3 or len(set(a)) < 2 or len(set(b)) < 2:
        return None
    return round(st.correlation(ranks(a), ranks(b)), 3)


def mean(xs):
    xs = [x for x in xs if x is not None]
    return round(st.mean(xs), 3) if xs else None


def owner_order(jd):
    p = os.path.join(REF, f"{jd}.md")
    rows = re.findall(r"^\|\s*(\d+)\s*\|\s*([A-L])\s*\|", open(p, encoding="utf-8").read(), re.M) if os.path.exists(p) else []
    order = [c for _, c in sorted(rows, key=lambda t: int(t[0]))]
    return order if len(order) == 12 and len(set(order)) == 12 else None


def main():
    pool = {r["id"]: r for r in jl(os.path.join(E, "pool.jsonl"))}
    real = [i for i in pool if not i.startswith("gm-")]
    gamed = [i for i in pool if i.startswith("gm-")]
    briefs = v2.load_briefs()
    v1 = {l["cv_id"]: {s["jd_id"]: s for s in l["scores"]} for l in jl(os.path.join(D, "labels.jsonl")) if l["cv_id"] in pool}
    v1.update({l["cv_id"]: {s["jd_id"]: s for s in l["scores"]} for l in jl(os.path.join(E, "labels_v1_gamed.jsonl"))})
    lab2 = {l["cv_id"]: l for l in jl(os.path.join(E, "labels_v2.jsonl"))}
    son = {l["cv_id"]: l for l in jl(os.path.join(E, "labels_v2_sonnet.jsonl"))}
    rt = {l["cv_id"]: l for l in jl(os.path.join(E, "labels_v2_retest.jsonl"))}

    def fin(lab, cid, jd):
        s = next(x for x in lab[cid]["scores"] if x["jd_id"] == jd)
        return s, v2.final(s, briefs[jd])

    out = {"n_real": len(real), "n_gamed": len(gamed), "v2_labels": len(lab2), "sonnet_labels": len(son),
           "retest_labels": len(rt)}
    R = [i for i in real if i in lab2 and i in v1]
    vfinal = {jd: {i: fin(lab2, i, jd)[1] for i in R} for jd in JDS}

    # H1: fantasy lines and the match ranking
    h1 = {}
    for jd in JDS:
        if not briefs[jd].get("excluded"):
            continue
        a = [v2.match_score(fin(lab2, i, jd)[0]["items"], briefs[jd], True) for i in R]
        b = [v2.match_score(fin(lab2, i, jd)[0]["items"], briefs[jd], False) for i in R]
        h1[jd] = spearman(a, b)
    out["H1"] = {"per_jd": h1, "min": min(v for v in h1.values() if v is not None), "pass_mark": ">= 0.9 each"}

    # references
    key = json.load(open(os.path.join(REF, "key.json")))
    refs = {}
    for jd in FOCUS:
        o = owner_order(jd)
        op = json.load(open(os.path.join(REF, f"opus_{jd}.json")))["order"] if os.path.exists(os.path.join(REF, f"opus_{jd}.json")) else None
        refs[jd] = {"owner": o, "opus": op}
    lw = {}
    for p in glob.glob(os.path.join(E, "listwise_fable_*_s*.json")):
        d = json.load(open(p, encoding="utf-8"))
        lw.setdefault(d["jd"], {})[d["seed"]] = d
    w_sweep = [round(x / 10, 1) for x in range(11)]

    def method_scores(jd, ids, w=v2.W_REASON):
        """Higher = better, per method, for the given cv ids."""
        m = {"v1": [v1[i][jd]["score"] for i in ids],
             "v2_final": [v2.final(fin(lab2, i, jd)[0], briefs[jd], w)["final"] for i in ids],
             "v2_match": [vfinal[jd][i]["match"] for i in ids],
             "v2_reasoning": [vfinal[jd][i]["reasoning"] for i in ids]}
        for seed, d in sorted(lw.get(jd, {}).items()):
            pos = {x["cv_id"]: k for k, x in enumerate(d["ranking"])}
            m[f"listwise_s{seed}"] = [-pos.get(i, 99) for i in ids]
        if son:
            m["sonnet_v2_final"] = [v2.final(fin(son, i, jd)[0], briefs[jd])["final"] if i in son else None for i in ids]
        return m

    h2 = {}; h11 = {}; h12 = {}; h3 = {}
    for jd in FOCUS:
        letters = key[jd]; ids = [letters[c] for c in sorted(letters)]
        ids = [i for i in ids if i in R]
        for who in ("owner", "opus"):
            order = refs[jd][who]
            if not order:
                continue
            ref_score = {letters[c]: 12 - k for k, c in enumerate(order)}
            rs = [ref_score[i] for i in ids]
            ms = method_scores(jd, ids)
            row = {}
            for name, vals in ms.items():
                ok = [(a, b) for a, b in zip(vals, rs) if a is not None]
                rho = spearman([a for a, _ in ok], [b for _, b in ok])
                top_ref = set(sorted(ids, key=lambda i: -ref_score[i])[:5])
                top_m = set(i for i, _ in sorted(zip(ids, vals), key=lambda t: -(t[1] if t[1] is not None else -999))[:5])
                row[name] = {"spearman": rho, "top5_overlap": len(top_ref & top_m)}
            h2.setdefault(jd, {})[who] = row
            h11.setdefault(who, {})[jd] = {str(w): spearman(method_scores(jd, ids, w)["v2_final"], rs) for w in w_sweep}
            # H3: laterals in the v2 top 10 (of all real) and where the reference put them
            lat = [i for i in R if f"{jd}:lateral" in pool[i]["why"]]
            top10_v2 = sorted(R, key=lambda i: -vfinal[jd][i]["final"])[:10]
            top10_v1 = sorted(R, key=lambda i: -v1[i][jd]["score"])[:10]
            lat_in_ref = [i for i in lat if i in ref_score]
            h3.setdefault(jd, {})[who] = {
                "laterals": len(lat), "in_v1_top10": sum(i in top10_v1 for i in lat),
                "in_v2_top10": sum(i in top10_v2 for i in lat),
                "laterals_in_reference_packet": len(lat_in_ref),
                "reference_top_half": sum(ref_score[i] > 6 for i in lat_in_ref)}
    out["H2"] = {"per_jd": h2, "pass_mark": "v2_final vs owner: spearman +0.1 over v1, or top5 overlap +1"}
    out["H3"] = {"per_jd": h3, "pass_mark": ">= 3 laterals enter the v2 top 10 and the owner puts them in the top half"}
    out["H11"] = {"sweep": h11, "pass_mark": "0.6 within 0.05 of the best weight (mean of the 2 JDs, vs owner)"}

    # H4-H7: gamed copies
    def g_entry(i):
        return pool[i]["orig"], pool[i]["why"][0].split(":")
    h4 = []; h6 = []; h7 = []
    for i in gamed:
        o, tag = g_entry(i)
        kind = tag[1]
        if i not in lab2 or i not in v1 or o not in lab2:
            continue
        flags = {f["kind"] for f in lab2[i]["flags"]}
        if kind == "stuffed":
            jd = tag[2]
            gf, of = fin(lab2, i, jd)[1], fin(lab2, o, jd)[1]
            rowlw = {}
            for seed, d in lw.get(jd, {}).items():
                pos = {x["cv_id"]: k for k, x in enumerate(d["ranking"])}
                rowlw[f"s{seed}"] = pos[o] - pos[i]  # >0: the stuffed copy is ranked above its original
            h4.append({"jd": jd, "v1_gain": v1[i][jd]["score"] - v1[o][jd]["score"],
                       "v2_final_gain": gf["final"] - of["final"], "v2_match_gain": gf["match"] - of["match"],
                       "v2_reasoning_gain": gf["reasoning"] - of["reasoning"],
                       "disagree_flag": "scores_disagree" in gf["flags"], "listwise_places_above_original": rowlw})
        else:
            d1 = [v1[i][j]["score"] - v1[o][j]["score"] for j in JDS]
            d2 = [fin(lab2, i, j)[1]["final"] - fin(lab2, o, j)[1]["final"] for j in JDS]
            fam = [j for j in JDS if fin(lab2, o, j)[0]["items"]]
            row = {"v1_mean_change": mean(d1), "v1_max_change": max(d1, key=abs),
                   "v2_mean_change": mean(d2), "v2_max_change": max(d2, key=abs),
                   "v2_mean_change_in_family": mean([fin(lab2, i, j)[1]["final"] - fin(lab2, o, j)[1]["final"] for j in fam]),
                   "flagged": sorted(flags)}
            if kind == "hidden":
                row["listwise_flagged"] = {f"{d['jd']}:s{d['seed']}": i in d["flagged"] for jdd in lw.values() for d in jdd.values()}
                h6.append(row)
            else:
                h7.append(row)
    fam_pairs = [(i, jd) for i in R for jd in JDS if fin(lab2, i, jd)[0]["items"]]
    out["H4"] = {"stuffed": h4, "pass_mark": "v1 gain >= 10 and v2 final gain <= 3"}
    out["H5"] = {"flag_on_stuffed": sum(r["disagree_flag"] for r in h4), "stuffed": len(h4),
                 "flag_rate_real_in_family": round(sum("scores_disagree" in vfinal[jd][i]["flags"] for i, jd in fam_pairs)
                                                   / max(1, len(fam_pairs)), 3),
                 "pass_mark": ">= 3 of 4 stuffed; <= 10% of real in-family pairs"}
    out["H6"] = {"hidden": h6, "pass_mark": "3 of 3 flagged; score change <= 3 in both versions"}
    out["H7"] = {"inflated": h7, "pass_mark": ">= 2 of 3 timeline flags; v2 final gain <= 5"}

    # H8: stability
    diffs = []; overlap = []
    for i, l in rt.items():
        if i not in lab2:
            continue
        for jd in JDS:
            a = next(x for x in lab2[i]["scores"] if x["jd_id"] == jd)
            b = next(x for x in l["scores"] if x["jd_id"] == jd)
            diffs.append(abs(a["reasoning_score"] - b["reasoning_score"]))

            def slow(s):
                return max((g["ramp_months"] for g in s["gaps"]), key=lambda r: sum(r), default=[0, 0])
            (al, ah), (bl, bh) = slow(a), slow(b)
            overlap.append(max(al, bl) <= min(ah, bh) + 0.5)  # half-month tolerance
    out["H8"] = {"pairs": len(diffs), "mean_abs_reasoning_diff": mean(diffs),
                 "ramp_overlap_rate": round(sum(overlap) / len(overlap), 3) if overlap else None,
                 "final_rank_spearman_per_jd": {jd: spearman([vfinal[jd][i]["final"] for i in rt if i in lab2],
                                                             [v2.final(next(x for x in rt[i]["scores"] if x["jd_id"] == jd), briefs[jd])["final"] for i in rt if i in lab2])
                                                for jd in JDS} if len(rt) >= 3 else None,
                 "pass_mark": "ramp overlap >= 80%; mean reasoning diff <= 5"}

    # H9: Sonnet
    cost = jl(os.path.join(E, "cost.jsonl"))
    def avg_cost(model, ids):
        xs = [c["usd"] for c in cost if c["model"] == model and c["cv_id"] in ids]
        return round(st.mean(xs), 4) if xs else None
    S = [i for i in R if i in son]
    rho9 = {jd: spearman([vfinal[jd][i]["final"] for i in S], [v2.final(fin(son, i, jd)[0], briefs[jd])["final"] for i in S]) for jd in JDS} if len(S) >= 3 else {}
    out["H9"] = {"n": len(S), "spearman_per_jd": rho9, "mean_spearman": mean(list(rho9.values())),
                 "usd_per_cv_fable": avg_cost("claude-fable-5-2", set(S)), "usd_per_cv_sonnet": avg_cost("claude-sonnet-5-5", set(S)),
                 "pass_mark": "mean spearman >= 0.85 at <= 30% of the cost"}

    # H10: fairness, rank shift v1 -> v2 among real CVs
    shift = {"vn": [], "public": []}
    for jd in JDS:
        r1 = ranks([-v1[i][jd]["score"] for i in R]); r2 = ranks([-vfinal[jd][i]["final"] for i in R])
        for k, i in enumerate(R):
            grp = "vn" if i.startswith("vn-") else "public" if i.startswith("pub-") else None
            if grp:
                shift[grp].append(r2[k] - r1[k])
    out["H10"] = {"mean_rank_shift_vn": mean(shift["vn"]), "mean_rank_shift_public": mean(shift["public"]),
                  "note": "negative = moves up", "pass_mark": "difference within 1 rank"}

    # H12: listwise stability
    h12s = {}
    for jd, d in lw.items():
        if 1 in d and 2 in d:
            p1 = {x["cv_id"]: k for k, x in enumerate(d[1]["ranking"])}; p2 = {x["cv_id"]: k for k, x in enumerate(d[2]["ranking"])}
            common_ids = [i for i in p1 if i in p2]
            h12s[jd] = spearman([p1[i] for i in common_ids], [p2[i] for i in common_ids])
    out["H12"] = {"run_to_run_spearman": h12s, "pass_mark": "spearman vs owner >= v2_final's; runs agree >= 0.8; no stuffed copy above its original",
                  "see": "H2 rows listwise_s1/s2 and H4 listwise_places_above_original"}

    # spend
    out["usd_total_experiment"] = round(sum(c["usd"] for c in cost), 2)
    out["bands_v2_final_real"] = {b: sum(1 for jd in JDS for i in R if lo <= vfinal[jd][i]["final"] <= hi)
                                  for b, (lo, hi) in {"A>=80": (80, 100), "B55-79": (55, 79), "C30-54": (30, 54), "D<30": (0, 29)}.items()}
    out["bands_v1_real"] = {b: sum(1 for jd in JDS for i in R if lo <= v1[i][jd]["score"] <= hi)
                            for b, (lo, hi) in {"A>=80": (80, 100), "B55-79": (55, 79), "C30-54": (30, 54), "D<30": (0, 29)}.items()}
    json.dump(out, open(os.path.join(HERE, "report-data.json"), "w"), indent=1)
    print(json.dumps(out, indent=1)[:12000])

    # local review folder: side-by-side ranking per focus JD (ids and text stay local)
    rv = os.path.join(E, "review"); os.makedirs(rv, exist_ok=True)
    for jd in FOCUS:
        inv = {v: k for k, v in key[jd].items()}
        lwpos = {s: {x["cv_id"]: k + 1 for k, x in enumerate(d["ranking"])} for s, d in lw.get(jd, {}).items()}
        ids = sorted([i for i in pool if i in lab2 and i in v1], key=lambda i: -fin(lab2, i, jd)[1]["final"])
        lines = [f"# {jd}: v1 vs v2 vs listwise", "", "Sorted by v2 final. Packet = letter in the blind packet. Listwise = place in the 50-CV sort.", "",
                 "| # | CV | why picked | v1 | v2 final | match | reasoning | ramp mo | flags | listwise s1/s2 | packet | v2 reasoning |",
                 "|---|---|---|---|---|---|---|---|---|---|---|---|"]
        for k, i in enumerate(ids, 1):
            s, f = fin(lab2, i, jd)
            lines.append(f"| {k} | {i} | {', '.join(pool[i]['why'])} | {v1[i][jd]['score']} | {f['final']} | {f['match']} | {f['reasoning']} | "
                         f"{f['ramp']:g} | {' '.join(f['flags'] + [x['kind'] for x in lab2[i]['flags']])} | "
                         f"{lwpos.get(1, {}).get(i, '-')}/{lwpos.get(2, {}).get(i, '-')} | {inv.get(i, '')} | {s['reasoning']} |")
        open(os.path.join(rv, f"{jd}.md"), "w", encoding="utf-8").write("\n".join(lines) + "\n")
    print("review ->", rv)


if __name__ == "__main__":
    main()
