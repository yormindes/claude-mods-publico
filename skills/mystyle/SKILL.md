---
name: "mystyle"
description: "Estilo visual de I.AM.HARD RECORDS (underground, neón cian/magenta, glitch). Úsala al diseñar o retocar webs, páginas, carteles, presentaciones o UI para el usuario o su sello."
---

# MyStyle — estética I.AM.HARD RECORDS

Estilo sacado del `style.css` de la web (`web/style.css` del repo `yormindes/Iamhardrecords`; si lo tienes a mano, manda él sobre esta skill). Todo lo que diseñes para el usuario debe parecer parte de su web: oscuro, underground, neón y crudo. Nada de plantillas SaaS limpias y pastel.

## Paleta (variables CSS)

```css
:root {
  --bg-color: #050505;            /* fondo casi negro */
  --card-bg: rgba(17,17,17,0.8);  /* tarjetas */
  --text-color: #e0e0e0;
  --muted-color: #888;
  --cyan-neon: #00ffff;           /* acento principal */
  --magenta-neon: #ff00ff;
  --green-neon: #39ff14;
  --red-neon: #ff2a2a;
  --main-accent: var(--cyan-neon);
}
body {
  background-color: var(--bg-color);
  background-image: radial-gradient(circle at 50% 50%, #111 0%, #050505 100%);
  color: var(--text-color);
}
```

- Grises de apoyo: `#0a0a0a`, `#111`, `#222`, `#333`, `#aaa`, `#fff`.
- **Color por sección:** Noise Factory = verde neón · Tienda = rojo neón · Mi perfil = magenta · General = cian.
  ```css
  body.theme-noise   { --theme: var(--green-neon);   --theme-glow: rgba(57,255,20,0.45); }
  body.theme-shop    { --theme: var(--red-neon);     --theme-glow: rgba(255,42,42,0.45); }
  body.theme-profile { --theme: var(--magenta-neon); --theme-glow: rgba(255,0,255,0.45); }
  ```

## Tipografía

```html
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet">
```
- Cuerpo: `'Space Mono', monospace`, line-height 1.6.
- Títulos (h1–h3, logo): `'Anton', sans-serif`, MAYÚSCULAS, `letter-spacing: 2px` (subtítulos hasta 5px).

## Efectos de la casa

- **Glitch cian/magenta** en títulos grandes:
  ```css
  .hero-title { color:#fff; text-shadow: 3px 3px 0 var(--cyan-neon), -3px -3px 0 var(--magenta-neon); animation: glitch 2s infinite alternate; }
  @keyframes glitch {
    0%   { text-shadow: 3px 3px 0 var(--cyan-neon), -3px -3px 0 var(--magenta-neon); }
    50%  { text-shadow: -3px 3px 0 var(--cyan-neon), 3px -3px 0 var(--magenta-neon); }
    100% { text-shadow: 3px -3px 0 var(--cyan-neon), -3px 3px 0 var(--magenta-neon); }
  }
  ```
- **Brillo neón:** `text-shadow: 0 0 5px X, 0 0 10px X` en logos; `box-shadow: 0 0 15px X` en hover.
- **Barras con cristal:** `background: rgba(5,5,5,0.9); backdrop-filter: blur(5px); border-bottom: 1px solid rgba(255,255,255,0.1);`

## Componentes

- **Botones:** fondo transparente, borde 1px del color, texto MAYÚSCULAS en Space Mono bold, esquinas rectas (0–3px). En hover se rellenan del color, texto negro y brillo:
  ```css
  .btn { background:transparent; color:#fff; border:1px solid #fff; padding:10px 20px; text-transform:uppercase; font-family:'Space Mono',monospace; font-weight:bold; transition:0.3s; }
  .btn:hover { background:#fff; color:#000; box-shadow:0 0 10px #fff; }
  ```
  Variantes con `--cyan-neon`, `--magenta-neon`, etc.
- **Tarjetas:** `--card-bg`, borde fino `#222`/`#333`, esquinas rectas; el brillo de color solo al pasar el ratón.
- **Redondeo:** solo en avatares, monedas (coins), iconos circulares y etiquetas tipo píldora (fondo `rgba(0,0,0,0.6)`, borde 1px cian, `padding: 4px 10px; border-radius: 20px`). Todo lo demás, recto.
- **Ancho de contenido:** `max-width: 1000px; margin: 0 auto; padding: 50px 20px;`

## Reglas de diseño

1. Fondo siempre oscuro. Nunca fondos blancos ni claros.
2. Un acento neón protagonista por pantalla (el de la sección); un segundo como mucho (cian + magenta en el glitch).
3. El neón es para acentos, bordes, títulos y hover, no para bloques grandes de texto.
4. Contraste: el texto largo va en `#e0e0e0`, no en neón.
5. Estética cruda: líneas finas, mayúsculas, monoespaciada, nada de sombras suaves de tipo "corporate", degradados pastel ni ilustraciones cuquis.
6. Animaciones cortas (0.3s) y con intención; el glitch solo en el título principal.
7. Responsive: en móvil reduce el título glitch para que no se salga por los lados.

Fuera de la web (carteles, presentaciones, flyers) aplica lo mismo: negro, tipografía Anton + Space Mono, neón como acento y efecto glitch en el título.