---
name: aviso-contexto
description: Instalar el aviso de contexto (45 %) para decidir si compactar. Úsala cuando pida «ponme el aviso de contexto», «avísame antes de compactar» o «instala el aviso».
---

# Aviso de contexto antes de compactar

Es el mod `aviso-contexto` de `yormindes/claude-mods-publico`: al pasar del 45 % de contexto (y luego cada +10 %) avisa para que el usuario decida si escribe `/compact`. **No compacta solo**: ni Claude ni un hook pueden lanzar `/compact`.

## Dónde funciona

- **Solo en Claude Code.** En la app de chat no se puede: díselo y no hagas nada más.
- Necesita **Python** en el equipo. En Windows, si no lo tiene, no avisa (sin errores).

## Instalar

Que lo instale él, con ámbito de **usuario** para tenerlo en todas sus sesiones de ese equipo:

```
/plugin install aviso-contexto --marketplace yormindes/claude-mods-publico
```

En la app de escritorio, donde `/plugin` no va: + junto al cuadro del prompt > Plugins > Add marketplace `yormindes/claude-mods-publico` > Add plugin.

El repo es privado: el equipo necesita una credencial de git para github.com (`gh auth login` y `gh auth setup-git`).

## Ajustes

En `"env"` de `~/.claude/settings.json`: `CONTEXTO_AVISO_PCT` (45), `CONTEXTO_REPETIR_PCT` (10), `CONTEXTO_MAX_TOKENS` (200000; con un modelo de 1.000.000 ponlo a `1000000`).
