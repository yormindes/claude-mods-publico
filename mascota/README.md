# mascota

Una mascota naranja en pixel-art que vive encima de la caja de escritura y se anima según lo que está haciendo Claude.

## Mientras trabaja

| Cuándo | Animación |
| --- | --- |
| Edita o escribe archivos | 🔨 Martillea un clavo (con un *tink*) |
| Edita HTML, CSS, SVG o crea un artifact | 🎨 Pinta en un caballete |
| Lee o busca | 🔍 Pasa una lupa |
| Lee o busca 5 o más archivos seguidos | 🗂️ Se va enterrando en una montaña de papeles |
| Hace una lista de tareas | 📝 Portapapeles marcando ✓ |
| Redacta la respuesta | ✍️ Escribe con un lápiz en un papel |
| Ejecuta comandos | 🪓 Lanza un hacha a la tecla Enter |
| Un comando tarda más de 20 s | ⌛ Reloj de arena y dedos tamborileando |
| La app te pide permiso | 🙏 Cartel de "¿puedo?" con ojos de cachorrito |
| Ejecuta tests | 🧪 Matraz burbujeante: humo verde si pasan, explosión de humo negro si fallan |
| `git commit` / `git push` | 📦 Lanza una caja hacia arriba |
| Instala o descarga (`npm install`, `pip`, `curl`…) | 📥 Le caen paquetes del cielo |
| Web o navegador | 🌍 Mira un globo que gira |
| Lanza un subagente | 🧳 Se va con la maleta, deja un cartel de "vuelvo enseguida" y vuelve con recuerdos |
| Habla con otra sesión | 👯 Salen mini mascotas |
| Borra archivos (`rm`, `del`, `Remove-Item`, `git reset --hard`…) | 😱 Se asusta y suda |
| Pensando | 💭 Bocadillo con puntos |
| Pensando tras un mensaje con "error", "bug", "no funciona"… | 🕵️ Gorro de detective persiguiendo un bicho |
| Falla una herramienta | 😵 Ojos en X y estrellitas |
| Falla la misma herramienta dos veces seguidas | 🤔 Se rasca la cabeza con un "¿?" |

## Según la conversación

| Cuándo | Animación |
| --- | --- |
| Termina | 🎉 Salta con confeti |
| Lo interrumpes | 🛑 Frena en seco y se cae |
| Escribes "gracias" | 💃 Baila con notas musicales |
| Te ríes ("jajaja", "xD") | 😂 Se parte de risa rodando |
| Te enfadas (mayúsculas, "mal", "otra vez"…) | 🥺 Se encoge y pide perdón |
| Saludas ("hola", "buenos días") | 👋 Te saluda con las dos manos |
| Te despides ("adiós", "buenas noches") | 🌙 Gorro de dormir, apaga la lámpara y se duerme |
| El turno pasa de un minuto | 😤 Cinta en la cabeza y sudor |
| Contexto por encima del 60 % | 🍕 Se va hinchando (y lo dice) |
| Después de `/compact` | 💨 Se desinfla con un *pfff* |
| `vago-mode on` | 🏖️ Espera y duerme en una hamaca (hasta `vago-mode off`) |
| Esperando | 🐾 Pasea de un lado a otro de la franja |
| Un rato esperando | 🎲 Se entretiene: yoyó, pompas de chicle o un libro |
| 2 minutos sin actividad | 😴 Se duerme |

## Detalles

- 🖱️ Ratón encima: se sonroja y le sale un corazón. Clic: da un saltito.
- 🏆 Tras 10 herramientas seguidas sin fallar, lleva una medalla.
- 🔊 Sonidos: *tink* al martillear, *boing* al saltar, *¡ups!* en los errores y un ronquido al dormirse (si la app los reproduce).
- 🐱 A veces viene un gato a hacerle compañía un rato mientras espera.
- 🎨 Color: elige naranja, cian, magenta, verde, morado, rosa o azul en la opción `color` del mod.

## Comandos

- `/mascota juega`: piedra, papel o tijera con botones encima de la caja de escritura, con marcador.
- `/mascota foto`: la foto del día en el panel, con la mascota posando y las cifras de la sesión (tiempo, respuestas, herramientas, comandos, archivos tocados y tests). Si la sesión pasa de una hora y 30 herramientas, te lo recuerda una vez.
- `/mascota`: abre su panel lateral con esas mismas cifras.
- 🎄 Del 1 de diciembre al 6 de enero: gorro de Papá Noel. 🎃 Del 20 de octubre al 1 de noviembre: sombrero de bruja y calabaza.
- 🎂 En tu cumpleaños, gorro de fiesta: ponlo en la opción `cumpleanos` del mod (por ejemplo `25-12`).
- ☕ De 7:00 a 11:00 tiene un café en la mano. 😎 De 21:00 a 7:00 lleva gafas de sol.

La franja se pliega con su botón `[-]`.

## Instalar

```
/plugin install mascota --marketplace yormindes/claude-mods-publico
```

En la app de escritorio: + junto al prompt → Plugins → Add marketplace `yormindes/claude-mods-publico` → Add plugin.
