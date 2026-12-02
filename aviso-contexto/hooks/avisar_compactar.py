#!/usr/bin/env python3
"""Avisa cuando el contexto de la conversación pasa del 45 % (y luego cada +10 %).

No compacta solo: Claude no puede lanzar /compact. Muestra un aviso y el
usuario decide si escribe /compact o sigue.

Ajustes (variables de entorno, opcionales):
  CONTEXTO_AVISO_PCT     primer aviso, en % (por defecto 45)
  CONTEXTO_REPETIR_PCT   cada cuánto vuelve a avisar después (por defecto 10)
  CONTEXTO_MAX_TOKENS    tamaño del contexto del modelo (por defecto 200000;
                         si ya se han usado más, se toma 1000000)
"""
import json, os, sys, tempfile

def num(name, default):
    try:
        return int(os.environ.get(name, default))
    except ValueError:
        return default

def tokens_usados(transcript):
    ultimo = None
    with open(transcript, encoding="utf-8") as f:
        for linea in f:
            if '"usage"' not in linea:
                continue
            try:
                d = json.loads(linea)
            except ValueError:
                continue
            if d.get("type") != "assistant" or d.get("isSidechain"):
                continue
            u = (d.get("message") or {}).get("usage") or {}
            ultimo = (u.get("input_tokens", 0) + u.get("cache_read_input_tokens", 0)
                      + u.get("cache_creation_input_tokens", 0))
    return ultimo

def main():
    datos = json.load(sys.stdin)
    evento = datos.get("hook_event_name", "")
    sesion = "".join(c for c in str(datos.get("session_id", "x")) if c.isalnum() or c in "-_")
    estado = os.path.join(tempfile.gettempdir(), f"claude-aviso-contexto-{sesion}")

    # Tras compactar, se empieza de cero.
    if evento in ("PostCompact", "SessionStart"):
        if os.path.exists(estado):
            os.remove(estado)
        return

    transcript = datos.get("transcript_path")
    if not transcript or not os.path.exists(transcript):
        return
    usados = tokens_usados(transcript)
    if not usados:
        return

    maximo = num("CONTEXTO_MAX_TOKENS", 200000)
    if usados > maximo:
        maximo = 1000000
    pct = usados * 100 // maximo

    primero = num("CONTEXTO_AVISO_PCT", 45)
    paso = max(1, num("CONTEXTO_REPETIR_PCT", 10))
    if pct < primero:
        return

    ultimo_aviso = 0
    if os.path.exists(estado):
        try:
            ultimo_aviso = int(open(estado).read().strip() or 0)
        except ValueError:
            pass
    siguiente = primero if ultimo_aviso == 0 else ultimo_aviso + paso
    if pct < siguiente:
        return

    with open(estado, "w") as f:
        f.write(str(pct))
    miles = f"{usados:,}".replace(",", ".")
    print(json.dumps({"systemMessage":
        f"⚠️ Contexto al {pct} % ({miles} tokens). "
        f"Escribe /compact para compactarlo ahora, o sigue y te vuelvo a avisar al {pct + paso} %."},
        ensure_ascii=False))

if __name__ == "__main__":
    try:
        main()
    except Exception:
        pass  # un aviso que falla nunca debe molestar
