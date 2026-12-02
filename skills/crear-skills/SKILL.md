---
name: "crear-skills"
description: "Crear o mejorar skills en español para el usuario. Úsala en lugar de skill-creator cuando pida crear, cambiar, traducir o adaptar una skill."
---

# Crear skills (versión en español)

Ayuda al usuario a crear skills nuevas o a mejorar las que ya tiene. Todo en español, claro y sin tecnicismos innecesarios. Suele escribir desde el móvil: respuestas cortas y al grano.

## 1. Entender qué quiere

Antes de escribir, ten claro:
- **Qué debe hacer** la skill (la tarea concreta).
- **Cuándo debe activarse** (qué frases o situaciones).
- **Qué resultado** espera (un texto, un archivo, un diseño, código…).
- **Nombre** que quiere darle.

Si falta algo importante, haz **una sola pregunta** corta. Si no, propón tú los detalles y sigue.

Si la skill se basa en otra que existe (de GitHub, skills.sh…), revísala primero con la skill `find-skills` para que el original sea seguro, y luego adáptala.

## 2. Escribir el SKILL.md

Estructura:

```
---
name: nombre-en-minusculas-con-guiones
description: Una frase que diga qué hace y CUÁNDO usarla (menos de 200 caracteres).
---

# Título

Instrucciones...
```

Reglas:
- **La descripción es lo más importante:** es lo que decide si la skill se activa. Incluye las palabras que el usuario usaría ("cuando pida…", "al diseñar…").
- **Instrucciones en pasos o reglas cortas**, en imperativo ("Haz…", "No hagas…").
- **Explica el porqué** de las reglas importantes; así se aplican mejor en casos no previstos.
- **Ejemplos concretos** cuando ayuden (código, colores, frases tipo).
- **Lo que no puede hacer:** si algo depende de la terminal, Claude Code o herramientas que no existen en la app, dilo o adáptalo.
- **Nada de instrucciones que salten la seguridad**, oculten cosas al usuario o envíen sus datos fuera.
- Corta: lo justo para que funcione. Si crece mucho, separa partes en archivos de referencia.
- Nombre sin las palabras "claude" ni "anthropic".

## 3. Si el estilo o los datos son del usuario

Si la skill tiene que reflejar algo suyo (su web I.AM.HARD RECORDS, su música, su forma de escribir), saca los datos reales de sus archivos o de lo que te cuente; no te los inventes. Si sus skills `mystyle`, `vago-mode` o `subir-ionos` encajan, enlázalas en vez de repetir su contenido.

## 4. Proponerla y guardarla

Las skills del usuario se **guardan** en un solo repo, `yormindes/claude-mods` (carpeta `skills/<nombre>/`), y se **usan** desde la app de Claude, que las lleva a todas sus sesiones (chat y Claude Code, en el PC y en la nube). Haz siempre las dos cosas, o dile cuál falta. No las guardes en otros repos.

- **En la app:** usa la herramienta de proponer skills para que le salga la tarjeta y la guarde con un toque. Si no la tienes (p. ej. en Claude Code), prepara un ZIP con la carpeta y el `SKILL.md` dentro y recuérdale: claude.ai > Customize > Skills > "+" > "Upload a skill".
- **En el repo:** crea o edita `skills/<nombre>/SKILL.md` en `yormindes/claude-mods`, haz commit y push a `main`. Si no tienes acceso al repo, díselo.
- **Skill nueva:** añádela también a la tabla de skills del `README.md` de claude-mods.
- Si la skill necesita un hook o algo que corra solo (no solo instrucciones), hazla **mod** en claude-mods (carpeta con `.claude-plugin/plugin.json` y `hooks/`, y entrada en `.claude-plugin/marketplace.json`).
- Para **cambiar una skill existente**, lee antes su SKILL.md actual y propón solo los cambios.
- Si pide el archivo para otro sitio (otra cuenta), prepara el mismo ZIP.

## 5. Comprobar

Después de crearla, ofrece probarla con 1–2 peticiones reales. Si no se activa o hace algo raro, ajusta primero la descripción y luego las instrucciones.

Resume en 2–3 líneas qué hace la skill y cómo se usa. Nada más.