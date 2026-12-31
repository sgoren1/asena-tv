"""Retrouve le direct du moment des chaînes YouTube, pour le test des chaînes du site.
Usage : python3 direct.py test.json     Lancé chaque jour par GitHub dans le dépôt du site (direct.yml)."""
import concurrent.futures, json, os, pathlib, re, sys, urllib.parse, urllib.request

HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
           "Cookie": "SOCS=CAI", "Accept-Language": "tr"}


def live(ref):
    """(vidéo en direct ou None, id de la chaîne ou None). Même lecture que YoutubeLive dans l'app."""
    path = urllib.parse.quote(ref, safe="@") if ref.startswith("@") else "channel/" + ref
    for _ in range(2):
        try:
            request = urllib.request.Request(f"https://www.youtube.com/{path}/live", headers=HEADERS)
            page = urllib.request.urlopen(request, timeout=20).read().decode("utf8", "replace")
            break
        except OSError:
            page = ""
    video = re.search(r'<link rel="canonical" href="https://www\.youtube\.com/watch\?v=([\w-]{11})"', page) or re.search(r'"currentVideoEndpoint":\{.{0,600}?"videoId":"([\w-]{11})"', page)
    owner = re.search(r'"videoOwnerRenderer":\{.{0,4000}?"browseId":"(UC[\w-]{22})"', page) or re.search(r'"externalId":"(UC[\w-]{22})"', page)
    on_air = '"isLiveNow":true' in page or '"isLive":true' in page
    return video[1] if video and on_air else None, owner[1] if owner else None


if __name__ == "__main__":
    file = pathlib.Path(sys.argv[1])
    data = json.loads(file.read_text())
    sources = [s for list_ in data.values() for s in list_ if "r" in s]
    # 90 secondes en tout : YouTube traîne parfois, et la publication du site n'attend pas après lui.
    pool = concurrent.futures.ThreadPoolExecutor(16)
    jobs = [pool.submit(live, s["r"]) for s in sources]
    concurrent.futures.wait(jobs, timeout=90)
    found = [j.result() if j.done() else (None, None) for j in jobs]
    for s, (video, owner) in zip(sources, found):
        # Pas trouvé : on garde ce qu'on savait, YouTube a pu refuser de répondre ou traîner.
        if video: s["v"] = video
        if owner: s["c"] = owner
    file.write_text("{\n" + ",\n".join(json.dumps(k) + ": " + json.dumps(v, ensure_ascii=False) for k, v in data.items()) + "\n}\n")
    print(sum(v is not None for v, _ in found), "directs trouvés sur", len(sources), flush=True)
    # Sans attendre les demandes encore en cours.
    os._exit(0)
