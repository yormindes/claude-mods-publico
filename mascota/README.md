# mascota

Una mascota en pixel-art que vive encima de la caja de escritura de Claude Code, pasea mientras espera y se anima según lo que está haciendo Claude y lo que tú escribes.

## Mientras trabaja

| Cuándo | Animación |
| --- | --- |
| Edita o escribe archivos | 🔨 Martillea un clavo (con un *tink*) |
| Edita varios archivos en el mismo turno | 🧩 Va encajando piezas de un puzzle, una por archivo |
| Usa la misma herramienta 6 o más veces seguidas | 🐹 Corre en una rueda de hámster |
| Usa un servicio conectado (Gmail, Drive…) | 📡 Le sale una antena con ondas |
| Hojas de cálculo o datos (`.csv`, `.xlsx`, pandas…) | 🧮 Mueve las bolitas de un ábaco |
| Cambia de carpeta o de proyecto | 🗺️ Despliega un mapa y marca una X |
| Fallan 3 herramientas seguidas | 🧯 Apaga un fuego con un extintor |
| Muchas búsquedas en un turno | 🤧 Estornuda por el polvo de los archivos viejos |
| Arregla un bug (un test vuelve a verde, o termina un turno que empezó con "error", "bug"…) | 🐛 Saca un gusanito de la pantalla y lo lanza fuera |
| Edita HTML, CSS, SVG o crea un artifact | 🎨 Pinta en un caballete |
| Lee o busca | 🔍 Pasa una lupa |
| Lee o busca 5 o más archivos seguidos | 🗂️ Se va enterrando en una montaña de papeles |
| Lee un archivo de más de 1500 líneas | 🗜️ Carga con él y se le doblan las patas |
| Mira una imagen o una captura | 🍿 Gafas 3D y palomitas |
| Hace una lista de tareas | 📝 Portapapeles marcando ✓ |
| Redacta la respuesta | ✍️ Escribe con un lápiz en un papel |
| Ejecuta comandos | 🪓 Lanza un hacha a la tecla Enter |
| Un comando tarda más de 20 s | ⌛ Reloj de arena y dedos tamborileando |
| Usa un secreto de la bóveda (`{{secreto:…}}`) | 🔐 Antifaz de ladrón y caja fuerte |
| Ejecuta tests | 🧪 Matraz: humo verde si pasan, explosión de humo negro si fallan |
| Formatea o pasa el linter (`prettier`, `eslint`, `black`…) | 🧹 Barre con una escoba y salen brillos |
| `git commit` | 📦 Lanza una caja hacia arriba |
| `git push`, `deploy`, `npm publish`… | 🚀 Despega un cohete |
| Instala o descarga (`npm install`, `pip`, `curl`…) | 📥 Le caen paquetes del cielo |
| Web o navegador | 🌍 Mira un globo que gira |
| Lanza un subagente | 🧳 Se va con la maleta ("vuelvo enseguida") y vuelve con recuerdos |
| Habla con otra sesión | 👯 Salen mini mascotas |
| Borra archivos (`rm`, `del`, `Remove-Item`, `git reset --hard`…) | 😱 Se asusta y suda |
| La app te pide permiso | 🙏 Cartel de "¿puedo?" con ojos de cachorrito |
| Pensando | 💭 Bocadillo con puntos; cuanto más esfuerzo de razonamiento, más grande y con más humo |
| Una respuesta gasta muchos tokens | 💸 Se echa las manos a la cabeza y vuelan billetes |
| Pensando tras un mensaje con "error", "bug", "no funciona"… | 🕵️ Gorro de detective persiguiendo un bicho |
| Falla una herramienta | 😵 Ojos en X y estrellitas |
| Falla la misma herramienta dos veces seguidas | 🤔 Se rasca la cabeza con un "¿?" |

## Según la conversación

| Cuándo | Animación |
| --- | --- |
| Termina | 🎉 Salta con confeti |
| Termina un turno de más de 2 minutos | 🧘 Estira y hace yoga |
| Cada 100 respuestas en una sesión | 🤸 Da una voltereta |
| "te quiero", "eres genial", "qué crack"… | ❤️ Se pone roja y le salen corazones |
| "qué sueño", "estoy cansado"… | 🥱 Bosteza contigo |
| Escribes en mayúsculas sin enfadarte | 🙉 Se tapa los oídos |
| "la la la" o una nota musical | 🎤 Canta contigo |
| Tu mensaje termina en "?" | ✋ Levanta la mano como en clase |
| Lo interrumpes | 🛑 Frena en seco y se cae |
| Escribes "gracias" | 💃 Baila con notas musicales |
| Te ríes ("jajaja", "xD") | 😂 Se parte de risa rodando |
| Te enfadas (mayúsculas, "mal", "otra vez"…) | 🥺 Se encoge y pide perdón |
| Saludas ("hola", "buenos días") | 👋 Te saluda con las dos manos |
| Te despides ("adiós", "buenas noches") | 🌙 Gorro de dormir, apaga la lámpara y se duerme |
| Le escribes estando dormida | 😳 Se despierta de un salto, despeinada y con legañas |
| Escribes 3 o más emojis | 🤩 Te devuelve el primero, gigante |
| Le hablas de café | ☕ Se toma uno y recarga la pila |
| "pon música" / "quita la música" | 🎧 Se pone (o quita) los cascos |
| El turno pasa de un minuto | 😤 Cinta en la cabeza y sudor |
| Contexto por encima del 60 % | 🍕 Se va hinchando (y lo dice) |
| Después de `/compact` | 💨 Se desinfla con un *pfff* |
| `vago-mode on` | 🏖️ Espera y duerme en una hamaca (hasta `vago-mode off`) |
| Esperando | 🐾 Pasea de un lado a otro de la franja |
| Un rato esperando | 🎲 Se entretiene: yoyó, pompas de chicle, un libro, persigue una mariposa, le da hipo, mira pasar un caracol, riega su planta, juega al escondite, infla un globo que se le escapa, se sacude una hoja de la cabeza o dibuja con tiza (de noche, a veces pincha como DJ con luces neón; con el gato de visita, juegan con un ovillo) |
| 2 minutos sin actividad | 😴 Se duerme y sueña con algo (una galleta, el gato, un bug…) |

## Comandos

- `/mascota juega`: piedra, papel o tijera con botones encima de la caja de escritura, con marcador.
- `/mascota foto`: la foto del día, con la mascota posando y las cifras de la sesión (tiempo, respuestas, herramientas, comandos, archivos tocados y tests). Si la sesión pasa de una hora y 30 herramientas, te lo recuerda una vez.
- `/mascota memoria`: enseña una secuencia de luces de colores y la repites con botones; cada ronda, una más. Guarda tu récord.
- `/mascota baila`: un baile distinto cada vez (robot, giro, twist, moonwalk…).
- `/mascota chiste`: un chiste de programadores en su bocadillo.
- `/mascota nombre Pepito`: le pones nombre; lo dice al saludar.
- `/mascota diario`: el resumen de la semana (respuestas, herramientas, comandos y tests por día).
- `/mascota regalo`: abre el regalo del día (también hay un botón encima de la caja de escritura).
- `/mascota dados`: tira dos dados.
- `/mascota moneda`: cara o cruz.
- `/mascota adivina`: piensa un número del 1 al 10; adivínalo en 3 intentos con `/mascota adivina 7`.
- `/mascota galleta`: se come una galleta a mordiscos.
- `/mascota mimar`: mimos; recarga su pila.
- `/mascota sombrero` o `pajarita`: se lo pone o se lo quita. `/mascota nada` le quita todo. Lo recuerda entre sesiones.
- `/mascota logros`: abre su panel con los logros.
- `/mascota`: abre su panel lateral con las cifras de la sesión y los logros.

## Detalles

- ✨ Dibujo con relieve: brillos, sombras y contorno en el pixel-art; mira a los lados, parpadea dos veces, se aplasta al aterrizar y levanta polvillo al pasear.
- 🔥 Racha: cuenta los días seguidos que la usas y lo lleva en una llamita.
- 🪴 Planta: una maceta a su lado que crece un poco cada día de uso (a los 10 días, flor) y se mustia si pasas una semana sin venir.
- 🥚 Huevo: con la racha aparece un huevo que se agrieta un poco cada día; a los 7 días seguidos eclosiona y sale una mascota bebé que la sigue para siempre.
- 🎁 Regalo: una vez al día aparece una caja; al abrirla sale confeti, una galleta o un gorro de fiesta durante una hora.
- 🌙 De noche, la franja se oscurece con luna y estrellas que parpadean.
- 🏃 Si pasas el ratón por la franja mientras pasea, se para y camina hasta él; al quitarlo, vuelve andando a su paseo.
- 🔋 Pila: tras 4 horas seguidas de uso se le ve la pila baja. Un café o `/mascota mimar` la recargan.
- 🏅 Logros para siempre: 100 comandos, 1000 herramientas, 50 archivos editados, 10 tests en verde seguidos, 10 bugs cazados y una semana juntos.
- 🎉 Amigos: con cada logro, en tu cumpleaños o si aciertas su número, vienen mascotas de colores a celebrarlo.
- 💬 A veces habla: "¡otro bug cazado!" (cuando un test vuelve a verde), "esto huele a refactor" (5 archivos en un turno), "¡uf, lo logramos!" (turnos de más de 2 minutos)…
- 🏆 Tras 10 herramientas seguidas sin fallar lleva una medalla.
- 🖱️ Ratón encima: se sonroja y le sale un corazón. Clic: da un saltito.
- 🐱 A veces viene un gato a hacerle compañía un rato mientras espera.
- 📅 Los lunes por la mañana bosteza; los viernes por la tarde lleva gafas de fiesta.
- ☕ De 7:00 a 11:00 tiene un café en la mano. 😎 De 21:00 a 7:00 lleva gafas de sol.
- 🎄 Del 1 de diciembre al 6 de enero: gorro de Papá Noel. 🎃 Del 20 de octubre al 1 de noviembre: sombrero de bruja y calabaza.
- 🎂 En tu cumpleaños, gorro de fiesta: ponlo en la opción `cumpleanos` del mod (por ejemplo `25-12`).
- 🎨 Color: naranja, cian, magenta, verde, morado, rosa o azul, en la opción `color` del mod.
- 🔊 Sonidos: *tink* al martillear, *boing* al saltar, *¡ups!* en los errores y un ronquido al dormirse (si la app los reproduce).

La franja se pliega con su botón `[-]`.

## Instalar

```
/plugin install mascota --marketplace yormindes/claude-mods-publico
```

En la app de escritorio: + junto al prompt → Plugins → Add marketplace `yormindes/claude-mods-publico` → Add plugin.
