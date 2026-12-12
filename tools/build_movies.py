#!/usr/bin/env python3
"""Gera filmes e desenhos de domínio público do Internet Archive para o TELA."""
import json
import os
import urllib.parse
import urllib.request

UA = "Mozilla/5.0 Chrome/131"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def sv(v):
    if isinstance(v, list):
        return " ".join(str(x) for x in v)
    return str(v or "")


def build(collection, rows, outfile):
    query = urllib.parse.quote(f"collection:{collection} AND mediatype:movies")
    url = (
        "https://archive.org/advancedsearch.php?q=" + query
        + "&fl[]=identifier&fl[]=title&fl[]=year&fl[]=downloads"
        + f"&sort[]=downloads+desc&rows={rows}&page=1&output=json"
    )
    docs = get(url)["response"]["docs"]
    items = []
    for d in docs:
        try:
            meta = get(f"https://archive.org/metadata/{d['identifier']}")
        except Exception:
            continue
        best = None
        for f in meta.get("files") or []:
            name = f.get("name", "")
            fmt = (f.get("format") or "").lower()
            if not name.lower().endswith(".mp4"):
                continue
            if fmt in ("512kb mpeg4", "h.264", "mpeg4"):
                best = name
                if fmt == "512kb mpeg4":
                    break
        if not best:
            continue
        title = sv(d.get("title") or meta.get("metadata", {}).get("title")).strip()
        if not title:
            continue
        year = sv(d.get("year") or (meta.get("metadata", {}).get("date") or ""))[:4]
        ident = urllib.parse.quote(d["identifier"])
        items.append({
            "id": d["identifier"],
            "t": title,
            "y": year,
            "u": f"https://archive.org/download/{ident}/{urllib.parse.quote(best)}",
            "p": f"https://archive.org/services/img/{d['identifier']}",
        })
    with open(os.path.join(OUT, outfile), "w") as f:
        json.dump(items, f, separators=(",", ":"))
    print(f"{len(items)} itens -> data/{outfile}")


def main():
    os.makedirs(OUT, exist_ok=True)
    build("feature_films", 220, "filmes.json")
    build("classic_cartoons", 120, "desenhos.json")


if __name__ == "__main__":
    main()
