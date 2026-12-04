"""Convierte un guion.json en un MP4 narrado en castellano.

Uso:  python3 hacer_video.py guion.json "Nombre del video.mp4"

Pasos: 1) descarga la voz davefx (es_ES) si falta, 2) genera la voz frase a frase,
3) monta la página animada, 4) la graba fotograma a fotograma, 5) une imagen y voz.
"""
import asyncio, base64, json, os, re, subprocess, sys, tarfile, urllib.request, wave
from pathlib import Path

AQUI = Path(__file__).resolve().parent
VOCES = Path.home() / ".cache" / "video-explicado"
MODELO = "vits-piper-es_ES-davefx-medium"
URL = f"https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/{MODELO}.tar.bz2"
SR = 24000
INTRO, LEAD, OUTRO = 3.0, 0.6, 3.5  # deben coincidir con plantilla.html
PRON = {"Claude Code": "Clod Cod", "Claude": "Clod", "Qwen": "Cuen", "GTX": "ge te equis",
        "RTX": "erre te equis", "GPT": "ge pe te", "Skills": "Esquils", "skills": "esquils",
        "GitHub": "Guit jab", "IA": "i a"}


def sh(*a, **k):
    return subprocess.run(list(a), check=True, **k)


def preparar():
    try:
        import piper  # noqa: F401
    except ImportError:
        sh(sys.executable, "-m", "pip", "install", "-q", "--break-system-packages", "piper-tts", "soundfile", "numpy", "playwright")
    try:
        from playwright.async_api import async_playwright  # noqa: F401
    except ImportError:
        sh(sys.executable, "-m", "pip", "install", "-q", "--break-system-packages", "playwright")
    onnx = VOCES / MODELO / "es_ES-davefx-medium.onnx"
    if not onnx.exists():
        VOCES.mkdir(parents=True, exist_ok=True)
        tb = VOCES / f"{MODELO}.tar.bz2"
        print("Descargando la voz davefx (67 MB)…")
        urllib.request.urlretrieve(URL, tb)
        with tarfile.open(tb) as t:
            t.extractall(VOCES, filter="data")
        tb.unlink()
    return onnx


def voz(g, onnx, carpeta):
    pron = {**PRON, **g.get("pronunciacion", {})}
    tiempos = []
    for c, cap in enumerate(g["capitulos"]):
        p = []
        for s, frase in enumerate(cap["frases"]):
            t = frase
            for k in sorted(pron, key=len, reverse=True):
                t = re.sub(rf"(?<!\w){re.escape(k)}(?!\w)", pron[k], t)
            crudo, f = carpeta / "crudo.wav", carpeta / f"c{c:02d}_{s:02d}.wav"
            sh(sys.executable, "-m", "piper", "-m", str(onnx), "-f", str(crudo), input=t.encode(), capture_output=True)
            sh("ffmpeg", "-y", "-loglevel", "error", "-i", str(crudo), "-af", "apad=pad_dur=0.45",
               "-ar", str(SR), "-ac", "1", str(f))
            with wave.open(str(f)) as w:
                p.append(round(w.getnframes() / w.getframerate(), 3))
        tiempos.append(p)
    return tiempos


async def grabar(html, carpeta):
    from playwright.async_api import async_playwright
    fr = carpeta / "frames"; fr.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--force-device-scale-factor=1"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await pg.goto(html.as_uri()); await pg.wait_for_timeout(2500)
        cdp = await pg.context.new_cdp_session(pg)
        ts = []
        async def on(ev):
            n = len(ts); ts.append(ev["metadata"]["timestamp"])
            (fr / f"f{n:06d}.jpg").write_bytes(base64.b64decode(ev["data"]))
            try:
                await cdp.send("Page.screencastFrameAck", {"sessionId": ev["sessionId"]})
            except Exception:
                pass
        cdp.on("Page.screencastFrame", lambda ev: asyncio.ensure_future(on(ev)))
        await cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 92, "maxWidth": 1280, "maxHeight": 720})
        await pg.wait_for_timeout(500)
        t0 = await pg.evaluate("startVideo()") / 1000
        total = await pg.evaluate("TOTAL")
        await pg.wait_for_timeout(int((total + 0.8) * 1000))
        await cdp.send("Page.stopScreencast"); await pg.wait_for_timeout(300)
        await b.close()
    return t0, total, ts, fr


def montar(carpeta, t0, total, ts, fr, tiempos, salida):
    import numpy as np, soundfile as sf
    pares = sorted(enumerate(ts), key=lambda x: x[1])
    seq = [q for q in pares if q[1] <= t0][-1:] + [q for q in pares if t0 < q[1] < t0 + total]
    L = []
    for k, (i, t) in enumerate(seq):
        a = 0 if k == 0 else t - t0
        b = (seq[k + 1][1] - t0) if k + 1 < len(seq) else total
        if b - a > 0:
            L.append(f"file 'f{i:06d}.jpg'\nduration {b - a:.5f}")
    L.append(L[-1].split("\n")[0])
    (fr / "lista.txt").write_text("ffconcat version 1.0\n" + "\n".join(L) + "\n")
    out = np.zeros(int(total * SR) + SR, dtype=np.float32); t = INTRO
    for c, ss in enumerate(tiempos):
        t += LEAD
        for s, d in enumerate(ss):
            a, _ = sf.read(str(carpeta / f"c{c:02d}_{s:02d}.wav"), dtype="float32")
            i = int(round(t * SR)); out[i:i + len(a)] += a; t += d
    out = out / max(1e-6, float(abs(out).max())) * 0.89
    sf.write(str(carpeta / "voz.wav"), out[:int(total * SR)], SR)
    tmp = Path(salida).with_name("_tmp_" + Path(salida).stem + ".mp4")
    sh("ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(fr / "lista.txt"),
       "-i", str(carpeta / "voz.wav"), "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "veryfast",
       "-crf", "20", "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", str(tmp))
    tmp.rename(salida)


def main():
    guion, salida = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
    g = json.loads(guion.read_text(encoding="utf-8"))
    for c in g["capitulos"]:
        assert c.get("frases"), f"El capítulo «{c.get('titulo')}» no tiene frases"
    carpeta = guion.parent / "_trabajo"; carpeta.mkdir(exist_ok=True)
    onnx = preparar()
    tiempos = voz(g, onnx, carpeta)
    html = (AQUI / "plantilla.html").read_text(encoding="utf-8")
    html = html.replace("__DATA__", json.dumps(g, ensure_ascii=False).replace("</", "<\\/")).replace("__TIEMPOS__", json.dumps(tiempos))
    pagina = carpeta / "video.html"; pagina.write_text(html, encoding="utf-8")
    t0, total, ts, fr = asyncio.run(grabar(pagina, carpeta))
    montar(carpeta, t0, total, ts, fr, tiempos, salida)
    print(f"Listo: {salida} ({total:.1f} s)")


if __name__ == "__main__":
    main()
