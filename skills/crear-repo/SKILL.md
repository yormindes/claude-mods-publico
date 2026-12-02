---
name: crear-repo
description: Crear un repositorio nuevo en GitHub (cuenta yormindes) con el nombre que diga. Úsala cuando pida «crea un repo», «hazme un repositorio nuevo» o «repo llamado X».
---

# Crear un repositorio nuevo en GitHub

Crea un repo en la cuenta **yormindes** con el nombre indicado, de la forma más automática que permita el sitio donde estés.

## 1. Datos

- **Nombre:** el que diga el usuario. GitHub solo admite letras, números, `-`, `_` y `.`: cambia los espacios por `-` y quita tildes y símbolos. Si cambias algo, dile cómo queda.
- **Privado** siempre, salvo que pida público.
- **Descripción:** una frase si la ha dado; si no, ninguna.
- Si falta el nombre, pregúntalo (una sola pregunta). Si ya existe un repo con ese nombre, avisa y no hagas nada.

## 2. Crearlo

Prueba en este orden y para en el primero que funcione:

1. **Automático con `gh`** (Claude Code en su PC, con `gh` instalado y con sesión iniciada):
   ```
   gh repo create yormindes/NOMBRE --private --description "DESCRIPCIÓN" --add-readme
   ```
2. **Herramienta de GitHub** de la app o de un conector, si tienes una que cree repos.
3. **Enlace con todo relleno** si no puedes crearlo tú. Es lo que pasa en las sesiones de Claude Code en la nube, donde GitHub responde 403 porque la sesión solo puede tocar los repos que ya tiene. Dale este enlace para que solo tenga que pulsar «Create repository»:
   ```
   https://github.com/new?owner=yormindes&name=NOMBRE&visibility=private&description=DESCRIPCIÓN
   ```
   (descripción con espacios como `+`; quita `&description=…` si no hay).

No digas que está creado hasta verlo creado: con `gh`, que el comando devuelva la URL; con el enlace, que el usuario confirme.

## 3. Después de crearlo

- Si lo pide, o si va a trabajar en él ahora: añade el repo a la sesión (`add_repo` en la nube) y sube un `README.md` con el nombre y un `CLAUDE.md` corto («Responde siempre en español, corto y al grano»).
- Añádelo a «Otros repos del usuario» en el `CLAUDE.md` del repo `yormindes/Iamhardrecords`, si tienes acceso.
- **Nunca** metas contraseñas, claves ni archivos de audio o vídeo en el repo nuevo.

## 4. Informa

En 1–2 líneas: nombre final, URL (`https://github.com/yormindes/NOMBRE`), si es privado y qué falta por hacer (pulsar el enlace, añadirlo a la sesión…).
