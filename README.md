# claude-mods-publico

Mods y skills para Claude Code.

| Mod | Qué hace |
| --- | --- |
| [`mascota`](mascota/README.md) | Mascota animada encima de la caja de escritura que pasea y reacciona a todo lo que hace Claude y a lo que escribes; con minijuegos, foto del día, racha, planta, logros, amigos, gato invitado y color a elegir. |
| [`aviso-contexto`](aviso-contexto/README.md) | Avisa al 45 % de contexto (y cada +10 %) para que decidas si escribir `/compact`. |

## Instalar

En el prompt de una sesión de terminal:

```
/plugin install mascota --marketplace yormindes/claude-mods-publico
/plugin install aviso-contexto --marketplace yormindes/claude-mods-publico
```

Responde `y` a `Add marketplace?` y elige el ámbito de usuario para tenerlos en todas tus sesiones.

Desde una shell:

```
claude plugin install mascota --marketplace yormindes/claude-mods-publico
claude plugin install aviso-contexto --marketplace yormindes/claude-mods-publico
```

En la app de escritorio: pulsa + junto al cuadro del prompt, luego Plugins, Add marketplace con
`yormindes/claude-mods-publico`, y Add plugin.

## Skills

En [`skills/`](skills/). Se suben a la app de Claude: Customize > Skills > "+" > "Upload a skill"
con el ZIP de la carpeta.

| Skill | Qué hace |
| --- | --- |
| [`video-explicado`](skills/video-explicado/SKILL.md) | Hace un vídeo MP4 narrado en castellano (voz de España), con subtítulos y animaciones neón, sobre lo que pidas. |
| [`bucle-equilibrio`](skills/bucle-equilibrio/SKILL.md) | El proyecto habla en primera persona y se mejora en vueltas Quién/Cómo/Porqué, con pruebas por pilar y `BITACORA.md`. |
