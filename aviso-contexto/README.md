# Aviso de contexto

Al acabar cada respuesta mira cuánto contexto se ha usado. Al pasar del **45 %** muestra:

> ⚠️ Contexto al 46 % (… tokens). Escribe /compact para compactarlo ahora, o sigue y te vuelvo a avisar al 56 %.

Luego avisa cada +10 % y, tras compactar, vuelve a empezar. **No compacta solo**: ni Claude ni un
hook pueden lanzar `/compact`; decides tú.

## Instalar

```
/plugin install aviso-contexto --marketplace yormindes/claude-mods-publico
```

Elige el ámbito de usuario para tenerlo en todas tus sesiones.

Necesita **Python** (`python3` o `python`). Sin Python no avisa ni da errores.

## Ajustes

En `"env"` de tu `~/.claude/settings.json`:

| Variable | Qué hace | Por defecto |
| --- | --- | --- |
| `CONTEXTO_AVISO_PCT` | % del primer aviso | 45 |
| `CONTEXTO_REPETIR_PCT` | cada cuánto vuelve a avisar | 10 |
| `CONTEXTO_MAX_TOKENS` | tamaño del contexto del modelo | 200000 (si ya se usó más, 1000000) |

Con un modelo de 1.000.000 de tokens pon `CONTEXTO_MAX_TOKENS` a `1000000`, o avisará pronto.
