#!/usr/bin/env python3
"""Gera os dados de canais do TELA a partir da API pública do iptv-org."""
import collections
import json
import os
import re
import urllib.request

API = "https://iptv-org.github.io/api"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")


def get(name):
    with urllib.request.urlopen(f"{API}/{name}.json", timeout=60) as r:
        return json.load(r)


def quality_rank(q):
    m = re.match(r"(\d+)", q or "")
    return int(m.group(1)) if m else 0


def usable(stream):
    url = stream.get("url") or ""
    if not url.startswith("https://"):
        return False
    if stream.get("user_agent") or stream.get("referrer"):
        return False
    if not (".m3u8" in url or url.endswith(".mp4")):
        return False
    if "geo" in " ".join(stream.get("labels") or []).lower():
        return False
    return True


def curated(out):
    """Canais fixos de data/custom.json (ex.: TNT Novelas) que o build preserva."""
    try:
        with open(os.path.join(out, "custom.json"), encoding="utf-8") as f:
            raw = json.load(f)
    except Exception:
        return []
    items = []
    for c in raw:
        streams = [s for s in (c.get("s") or []) if s.get("u")]
        if not c.get("n") or not streams:
            continue
        items.append({
            "n": c["n"], "l": c.get("l"), "c": c.get("c") or "XX",
            "cat": (c.get("cat") or [])[:2],
            "s": [{"u": s["u"], "q": s.get("q") or ""} for s in streams[:4]],
        })
    return items


def main():
    channels = get("channels")
    streams = get("streams")
    categories = {c["id"]: c["name"] for c in get("categories")}
    countries = {c["code"]: c for c in get("countries")}
    by_id = {c["id"]: c for c in channels}
    grouped = collections.defaultdict(list)
    for s in streams:
        cid = s.get("channel")
        if cid in by_id and usable(s):
            grouped[cid].append(s)

    items = []
    for cid, ss in grouped.items():
        c = by_id[cid]
        if c.get("closed") or c.get("is_nsfw"):
            continue
        ss.sort(key=lambda x: (".m3u8" not in x["url"], -quality_rank(x.get("quality"))))
        seen, uniq = set(), []
        for s in ss:
            if s["url"] in seen:
                continue
            seen.add(s["url"])
            uniq.append({"u": s["url"], "q": s.get("quality") or ""})
        items.append({
            "n": c["name"], "l": c.get("logo"), "c": c.get("country"),
            "cat": (c.get("categories") or [])[:2], "s": uniq[:4],
        })

    items.sort(key=lambda x: x["n"].lower())
    items = curated(OUT) + items
    os.makedirs(OUT, exist_ok=True)
    by_country = collections.defaultdict(list)
    for it in items:
        by_country[it["c"] or "XX"].append(it)

    index = {"countries": {}, "cats": categories}
    for cc, its in by_country.items():
        with open(os.path.join(OUT, f"{cc}.json"), "w") as f:
            json.dump(its, f, separators=(",", ":"))
        info = countries.get(cc, {})
        index["countries"][cc] = {"n": info.get("name", cc), "f": info.get("flag", ""), "count": len(its)}
    with open(os.path.join(OUT, "index.json"), "w") as f:
        json.dump(index, f, separators=(",", ":"))

    search = [[c["n"], c["l"] or "", c["c"], c["s"][0]["u"]] for c in items]
    with open(os.path.join(OUT, "busca.json"), "w") as f:
        json.dump(search, f, separators=(",", ":"))

    print(f"{len(items)} canais em {len(by_country)} países")


if __name__ == "__main__":
    main()
