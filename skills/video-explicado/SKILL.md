---
name: video-explicado
description: Hace un vídeo MP4 narrado en castellano, con subtítulos y animaciones neón, que explica el tema que pida. Úsala cuando pida «un vídeo explicando X», «vídeo explicativo» o «como si alguien lo explicara».
---

# Vídeo explicado

Crea un MP4 de 1280×720 en el que un narrador con voz de España (davefx) explica un tema. En pantalla salen capítulos animados con el estilo de I.AM.HARD RECORDS y abajo los subtítulos de cada frase.

El trabajo duro lo hace `scripts/hacer_video.py`. Tú solo escribes el guion en JSON y lo ejecutas.

## 1. Reunir el material

- Saca los datos del tema de sus fuentes reales: repositorio, diario, archivos de su PC, web o lo que te diga. No inventes cifras ni fechas. Si algo no está claro, dilo en el guion («todavía no se sabe…»).
- Si no dice de qué trata o lo que pide puede ser varias cosas, haz **una sola pregunta** corta.
- Duración por defecto: 6-10 capítulos y unos 3-4 minutos. Si pide un vídeo corto, haz 3-4 capítulos.

## 2. Escribir `guion.json`

Mira `ejemplo_guion.json`. Su estructura es esta:

- `titulo`, `subtitulo`: rótulo de entrada. `cierre`: texto del rótulo final. `logo`: palabra pequeña arriba a la derecha.
- `pronunciacion` (opcional): cómo debe leer la voz palabras difíciles, por ejemplo `{"DiLoCo": "Di Lo Co"}`. Ya vienen de serie Claude, Qwen, GPT, GTX, RTX, GitHub, skills e IA.
- `capitulos`: cada uno lleva `etiqueta` (fecha o fuente), `titulo` (corto, cabe en una línea), `visual` y `frases`.

Tipos de `visual` (elige el que cuente mejor la idea):
- `capas`: piezas apiladas. `items: [{titulo, sub}]`. Hasta 4.
- `flujo`: pasos con flechas. `items: [{titulo, sub}]`. Hasta 5.
- `sellos`: tarjetas con un sello. `items: [{sello, titulo, sub, ok}]`. Con `ok: false` el sello sale en rojo. Hasta 6.
- `barras`: comparar cifras. `items: [{nombre, valor, ancho (0-100), color: "m"|"g"|""}]` y `nota` opcional. Calcula `ancho` en proporción a los valores reales; si las diferencias son pequeñas y empiezas la escala más arriba, dilo en `nota`.
- `numeros`: 1-3 cifras grandes. `items: [{valor, texto, color}]`.
- `escalera`: etapas o niveles. `items: [{titulo, sub, actual}]`.
- `texto`: una frase grande. `{tipo: "texto", texto}`.

Cómo escribir las `frases` (es lo que dice el narrador y lo que sale en los subtítulos):
- **Escribe los números con letras** («treinta millones», «siete con cero uno»). Así la voz no se equivoca; en el `visual` sí puedes poner cifras.
- Frases cortas, de menos de 25 palabras y de 2 a 4 por capítulo. Tono cercano y sencillo, tuteando al usuario.
- La primera frase del primer capítulo presenta el tema. La última frase del vídeo cierra («Esto ha sido…»).
- Sé honesto: si algo salió mal, cuéntalo.

## 3. Generar el vídeo

```bash
python3 <carpeta de la skill>/scripts/hacer_video.py guion.json "Nombre del vídeo.mp4"
```

- La primera vez descarga la voz (unos 67 MB, desde GitHub) e instala `piper-tts` y `playwright` si faltan. Necesita `ffmpeg`. Si Chromium no arranca, ejecuta `python3 -m playwright install chromium` y repite.
- La grabación va en tiempo real: tarda lo mismo que dura el vídeo, más un minuto. Avisa al usuario con una línea antes de empezar.
- Nombre del archivo: solo letras, números, espacios y `. _ -`.

## 4. Comprobar y entregar

- Saca 2 o 3 fotogramas con `ffmpeg -ss <segundo> -i video.mp4 -frames:v 1 f.jpg` y míralos: que no haya texto cortado ni superpuesto. Si algo se sale, acorta el `titulo` o los textos de ese capítulo y genera el vídeo otra vez.
- Comprueba que tiene sonido: `ffmpeg -i video.mp4 -af volumedetect -vn -f null -` (el `mean_volume` no debe estar por debajo de -40 dB).
- Envía el MP4 con SendUserFile. Dile en 2-3 líneas qué cuenta y cuánto dura, y que no puedes escuchar el audio: si alguna palabra suena rara, que te diga cuál para añadirla a `pronunciacion`.
- Si el PC del usuario está conectado y lo pide, guárdalo también en la carpeta que diga.

## Lo que no puede hacer

- Solo tiene la voz masculina de España davefx. Para otra voz habría que buscar otro modelo.
- Necesita una terminal con internet para la primera descarga. No funciona en un chat sin herramientas.
