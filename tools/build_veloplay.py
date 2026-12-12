#!/usr/bin/env python3
"""Gera data/veloplay.json com todos os canais ao vivo do Velo Play.

O app registra um aparelho convidado, faz login e baixa a lista de canais.
Nenhuma credencial é gravada no repositório.
"""
import json
import os
import random
import ssl
import time
import urllib.request

HOST = "https://fastcdn.bond"
UA = "okhttp/3.12.12"
APP_KEY = "H47eqVxPJfyFJCdd"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
CTX = ssl.create_default_context()


def rand_hex(n):
    return "".join(random.choice("0123456789abcdef") for _ in range(n))


def call(method, path, body=None, token=None, timeout=30):
    data = json.dumps(body).encode() if body is not None else None
    headers = {
        "Content-Type": "application/json",
        "Accept-Language": "pt-BR",
        "User-Agent": UA,
        "Accept-Encoding": "gzip",
    }
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(HOST + path, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=timeout, context=CTX) as r:
        raw = r.read()
        if r.headers.get("Content-Encoding") == "gzip":
            import gzip
            raw = gzip.decompress(raw)
        return json.loads(raw)


def register():
    body = {
        "android_id": rand_hex(16),
        "app_key": APP_KEY,
        "board": "taro", "brand": "samsung", "cpu_abi": "arm64-v8a",
        "cpu_id": "0000000000000001", "device": "b0q", "disk_info": "",
        "display": "TP1A.220624.014", "eth_mac": "02:00:00:00:00:00",
        "fingerprint": "samsung/b0q:9/x:user/release-keys",
        "gw_mac": "02:00:00:00:00:00", "hardware": "qcom", "host": "Build2",
        "manufacturer": "samsung", "ram_sz": "4,13 GB", "rom_sz": "135 GB",
        "android_sn": "unknown", "ver_id": "1.3.0",
        "wlan_mac": "02:00:00:00:00:00",
    }
    return call("POST", "/velo/mob/user/v1/register", body)["info"]


QUALITY = {
    "uhd": 5, "4k": 5, "hd+": 4, "1080p": 4,
    "hd": 3, "720p": 3, "360p": 2, "480p": 2, "sd": 1,
}


def quality_rank(q):
    return QUALITY.get((q or "").lower(), 2)


def main():
    reg = register()
    login = call("POST", "/velo/mob/user/v1/login", {
        "username": reg["uname"], "password": reg["passwd"],
        "device_id": reg["device_id"], "canal_code": "default",
    })
    token = login["token"]["access"]

    cats = call("GET", "/velo/mob/stella/v1/categories", token=token).get("categories") or []
    channels = call("GET", "/velo/mob/stella/v1/channels?category_id=", token=token).get("channels") or []

    memberships = {}
    for cat in cats:
        try:
            subset = call(
                "GET", "/velo/mob/stella/v1/channels?category_id=" + cat["id"], token=token
            ).get("channels") or []
        except Exception as e:
            print(f"aviso: categoria {cat['display_name']}: {e}")
            continue
        for ch in subset:
            memberships.setdefault(ch["_id"], set()).add(cat["id"])

    out = []
    for ch in channels:
        streams = {}
        for s in ch.get("streams") or []:
            url = s.get("url") or ""
            if not url.startswith("https://"):
                continue
            streams[url] = {
                "u": url,
                "q": (s.get("resolution") or "").lower(),
            }
        if not streams:
            continue
        ordered = sorted(streams.values(), key=lambda s: -quality_rank(s["q"]))
        out.append({
            "id": ch["_id"],
            "n": ch.get("display_name") or ch["_id"],
            "l": ch.get("logo") or ch.get("poster") or "",
            "cat": sorted(memberships.get(ch["_id"], [])),
            "s": ordered,
        })

    data = {
        "generated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "source": "Velo Play",
        "categories": [{"id": c["id"], "n": c["display_name"]} for c in cats],
        "channels": out,
    }
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, "veloplay.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    sem = sum(1 for c in out if not c["cat"])
    print(f"{len(out)} canais, {len(cats)} categorias, {sem} sem categoria -> {path}")


if __name__ == "__main__":
    main()
