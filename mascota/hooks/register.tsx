import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Accessory, Flags, Game, Hand, Memory, Mood, MascotState, Stats } from '../types'

const PANE = 'mascota'
const TITLE = 'Mascota'
const SLEEP_AFTER_MS = 120_000

const moodAtom = atom(
  { plugin: 'mascota', key: 'mood' } as const,
  { mood: 'wait', tool: '', seq: 0 } as MascotState,
  { shape: 'mood-1' },
)

// ---------- qué animación toca a cada herramienta ----------

const QUIET = /^(mcp__ccd_session__mark_chapter|ReadNotifications)/

const TEST_CMD =
  /\b(pytest|jest|vitest|mocha|phpunit|rspec|unittest|(npm|pnpm|yarn|bun)\s+(run\s+)?test|cargo\s+test|go\s+test|dotnet\s+test|plugin\s+test)\b/i
const GIT_CMD = /\bgit\s+(commit|push)\b/i
const INSTALL_CMD =
  /\b(npm|pnpm|yarn|bun|pip3?|uv|cargo|winget|choco|scoop|brew|apt(-get)?|gem|composer|go)\s+(i|install|add|get)\b|\b(curl|wget|Invoke-WebRequest|iwr)\b|\bgit\s+clone\b|\bplugin\s+install\b/i
const DESIGN_FILE = /\.(html?|css|scss|sass|less|svg|vue|svelte)$/i
const DESIGN_TOOL = /^Artifact$|show_widget|generate_image|canvas|design/i
const DEBUG_PROMPT = /\b(errore?s?|bugs?|falla|fallo|no funciona|no va|arregla|fix|debug|roto|crash|peta)\b/i
const LAZY_ON = /vago-mode\s+on/i
const LAZY_OFF = /vago-mode\s+off/i

function commandOf(e: object): string {
  return 'command' in e && typeof e.command === 'string' ? e.command : ''
}

const SECRET_CMD = /\{\{secreto:/
const PUBLISH_CMD =
  /\bgit\s+push\b|\bdeploy\b|\bvercel\b|\bnetlify\b|\bgh\s+(release|repo\s+create|pr\s+create)\b|\bnpm\s+publish\b|\bfirebase\s+deploy\b/i
const LINT_CMD = /\b(prettier|eslint|biome|black|ruff|isort|gofmt|rustfmt|stylelint|clippy|lint|fmt|format)\b/i
const IMAGE_FILE = /\.(png|jpe?g|gif|webp|bmp|ico|avif)$/i

function fieldOf(e: object, name: string): string {
  const v = (e as Record<string, unknown>)[name]
  return typeof v === 'string' ? v : ''
}

// Hojas de cálculo y datos, cambios de carpeta y servicios conectados (Gmail, Drive…).
const DATA_FILE = /\.(csv|tsv|xlsx?|xlsm|parquet)$/i
const DATA_TOOL = /spreadsheet|_values|sheet|xlsx/i
const DATA_CMD = /\b(pandas|sqlite3?|psql|duckdb|csvkit|mysql)\b/i
const MAP_TOOL = /change_directory|request_directory|EnterWorktree|ExitWorktree/
const MAP_CMD = /^\s*(cd|Set-Location|pushd|chdir)\s+\S+\s*$/i
const LOCAL_MCP = /^mcp__(ccd_|Claude_Browser|claude-in-chrome|computer-use|visualize|terminal|plugin-authoring|scheduled-tasks|mcp-registry)/

function moodForCall(e: { tool: string }): Mood {
  const tool = e.tool
  const cmd = commandOf(e)
  if (cmd) {
    if (MAP_CMD.test(cmd)) return 'map'
    if (DATA_CMD.test(cmd)) return 'abacus'
    if (SECRET_CMD.test(cmd)) return 'vault'
    if (TEST_CMD.test(cmd)) return 'test'
    if (PUBLISH_CMD.test(cmd)) return 'rocket'
    if (GIT_CMD.test(cmd)) return 'git'
    if (INSTALL_CMD.test(cmd)) return 'install'
    if (LINT_CMD.test(cmd)) return 'sweep'
  }
  if (PLAN_TOOL.test(tool)) return 'plan'
  const file = fieldOf(e, 'file_path')
  if ((file && IMAGE_FILE.test(file)) || /screenshot/i.test(tool) || /screenshot|zoom/.test(fieldOf(e, 'action')))
    return 'cinema'
  if (DESIGN_TOOL.test(tool) || (file && DESIGN_FILE.test(file))) return 'paint'
  if (DATA_TOOL.test(tool) || (file && DATA_FILE.test(file))) return 'abacus'
  if (MAP_TOOL.test(tool)) return 'map'
  if (/^mcp__/.test(tool) && !LOCAL_MCP.test(tool)) return 'antenna'
  return moodForTool(tool)
}

function moodForTool(tool: string): Mood {
  if (/^(Agent|Task)$/.test(tool)) return 'travel'
  if (tool === 'SendMessage') return 'agent'
  if (/WebSearch|WebFetch|Browser|claude-in-chrome|navigate|http/i.test(tool)) return 'web'
  if (/^(Bash|PowerShell)$/.test(tool)) return 'axe'
  if (/terminal/i.test(tool)) return 'type'
  if (/Read|Grep|Glob|Search|List|Get|find|query/i.test(tool)) return 'search'
  return 'hammer'
}

const LABEL: Record<Mood, string> = {
  sleep: 'Durmiendo… zZ',
  wait: 'Esperando tu mensaje',
  think: 'Pensando…',
  hammer: 'Martillando',
  search: 'Buscando',
  type: 'Tecleando',
  web: 'Navegando',
  agent: 'Llamando refuerzos',
  party: '¡Hecho!',
  dizzy: '¡Ups! Algo falló',
  dance: '¡De nada! ♪',
  scared: '¡Cuidado, borrando!',
  write: 'Escribiendo…',
  axe: '¡Hachazo al Enter!',
  test: 'Probando los tests',
  testok: '¡Tests en verde!',
  testfail: '¡Tests en rojo!',
  git: 'Enviando el paquete',
  paint: 'Pintando',
  detective: 'Investigando el bug',
  install: 'Recibiendo paquetes',
  oops: '¡Uy! Frenazo',
  deflate: 'pfff… contexto compactado',
  hammock: 'Modo vago 🏖️',
  papers: 'Enterrado en papeles',
  confused: '¿Otra vez? Mmm…',
  plan: 'Haciendo la lista',
  hourglass: 'Esperando al comando',
  please: '¿Puedo? Te toca aprobar',
  sorry: 'Perdón…',
  laugh: '¡JAJAJA!',
  hello: '¡Hola!',
  bedtime: '¡Buenas noches!',
  bored: 'Matando el rato',
  travel: 'De viaje con un subagente',
  back: '¡He vuelto!',
  pose: '📸 ¡Foto del día!',
  vault: 'Abriendo la caja fuerte',
  rocket: '¡Despegando!',
  sweep: 'Barriendo el código',
  heavy: '¡Uf, qué archivo más gordo!',
  cinema: 'Mirando la imagen',
  eat: '¡Ñam, una galleta!',
  pet: '¡Mimos! Pila recargada',
  coffee: '☕ ¡Café! Pila recargada',
  emoji: '¡Yo también!',
  dice: '🎲 Tirando los dados',
  coin: '🪙 Cara o cruz',
  guess: '🔢 Adivina mi número',
  wakeup: '¡Ay! ¡Estaba durmiendo!',
  money: '💸 ¡Cuántos tokens!',
  friends: '🎉 ¡Han venido los amigos!',
  puzzle: 'Encajando piezas',
  worm: '🐛 ¡Bug fuera!',
  hamster: 'Corriendo en la rueda',
  antenna: '📡 Conectando con el servicio',
  fire: '🧯 ¡Apagando fuegos!',
  map: '🗺️ Cambiando de sitio',
  abacus: '🧮 Haciendo cuentas',
  love: '¡Ay, qué cosas me dices! ♥',
  sleepy: 'Qué sueño… 🥱',
  ears: '¡Qué gritos! 🙉',
  hand: '¡Yo, yo! ✋',
  sing: '♪ La la la ♪',
  sneeze: '¡Achís! Cuánto polvo',
  flip: '¡Voltereta!',
  hatch: '🐣 ¡Ha nacido!',
  boogie: '💃 Bailando',
  joke: '🎤 Contando un chiste',
  simon: '🧠 Memoria',
  yoga: '🧘 Estirando tras el turno',
  gift: '🎁 ¡Un regalo!',
}

const BORED: Record<string, string> = {
  yoyo: 'Jugando al yoyó',
  gum: 'Haciendo pompas de chicle',
  book: 'Leyendo un libro',
  dj: '🎧 Pinchando en modo DJ',
  butterfly: '🦋 Persiguiendo una mariposa',
  hiccup: '¡Hip! Tiene hipo',
  snail: '🐌 Mirando pasar un caracol',
  water: '🪴 Regando la planta',
  peek: '🫥 Jugando al escondite',
  balloon: '🎈 Inflando un globo',
  leaf: '🍃 Le ha caído una hoja',
  chalk: '🖍️ Dibujando con tiza',
  yarn: '🐱 Jugando con el gato',
}
const BORED_DAY = ['yoyo', 'gum', 'book', 'butterfly', 'hiccup', 'snail', 'water', 'peek', 'balloon', 'leaf', 'chalk']

const LOVE = /\b(te quiero|te amo|eres (un |una )?(genial|crack|la mejor|el mejor|incre[ií]ble|un sol)|qu[eé] crack|ole t[uú])\b/i
const SLEEPY = /\b(qu[eé] sue[nñ]o|tengo sue[nñ]o|estoy (muy )?(cansad[oa]|reventad[oa]|agotad[oa])|me caigo de sue[nñ]o)\b/i
const SING = /\b(la ?la ?la+|lalala)\b|[♪♫🎵🎶]/i
const QUESTION = /\?\s*$/

// Lo que dices cambia su cara (de más a menos prioridad).
const LAUGH = /(j[aeiou]){2,}|\bxd+\b|\blol\b|😂|🤣/i
const ANGRY = /\b(mal|otra vez|fatal|joder|mierda|wtf|qu[eé] haces|no es eso|as[ií] no|para ya)\b/i
const HELLO = /^\s*(hola|holi|buenas|buenos d[ií]as|buenas tardes|hey|hello|hi)\b/i
const BYE = /\b(adi[oó]s|buenas noches|hasta luego|hasta ma[nñ]ana|chao|bye|me voy a dormir)\b/i
const isShouting = (t: string) => {
  const letters = t.replace(/[^a-zA-ZÁÉÍÓÚÑáéíóúñ]/g, '')
  return letters.length >= 8 && letters.replace(/[^A-ZÁÉÍÓÚÑ]/g, '').length / letters.length > 0.7
}
const PROMPT_MOODS = new Set<Mood>([
  'dance', 'laugh', 'sorry', 'hello', 'coffee', 'wakeup', 'emoji', 'love', 'sleepy', 'ears', 'sing', 'hand',
])
const COFFEE_PROMPT = /\bcaf[eé](?![a-záéíóúñ])/i
const MUSIC_ON = /\b(pon|poner|ponme|quiero)\s+(algo\s+de\s+)?(m[uú]sica|musiquita)\b/i
const MUSIC_OFF = /\b(quita|para|apaga|sin)\s+(la\s+)?(m[uú]sica|musiquita)\b/i
const PLAN_TOOL = /^(TodoWrite|mcp__ccd_turn__update_plan|mcp__ccd_turn__wrap_up)$/

const THANKS = /\b(gracias|thanks?|thx|grax|merci)\b/i
const DELETE_CMD =
  /(^|[\s;&|(])(rm|del|erase|rmdir|rd|Remove-Item|ri)\s|git\s+(clean|reset\s+--hard)|git\s+push\s+.*--force/i
const DELETE_TOOL = /delete|trash|remove/i

function isDeleting(e: { tool: string }): boolean {
  if (DELETE_TOOL.test(e.tool)) return true
  const cmd = commandOf(e)
  return cmd !== '' && DELETE_CMD.test(cmd)
}

const isNight = (ms: number) => {
  const h = new Date(ms).getHours()
  return h >= 21 || h < 7
}

// Fechas especiales: 'xmas' (1 dic – 6 ene), 'halloween' (20 oct – 1 nov), 'bday' (tu cumpleaños).
type Occasion = 'xmas' | 'halloween' | 'bday' | undefined
function occasionOf(ms: number, birthday: string): Occasion {
  const d = new Date(ms)
  const day = d.getDate()
  const month = d.getMonth() + 1
  const m = /^(\d{1,2})[-/.](\d{1,2})$/.exec(birthday.trim())
  if (m && Number(m[1]) === day && Number(m[2]) === month) return 'bday'
  if (month === 12 || (month === 1 && day <= 6)) return 'xmas'
  if ((month === 10 && day >= 20) || (month === 11 && day === 1)) return 'halloween'
  return undefined
}

// ---------- dibujo (SVG con animaciones CSS) ----------

const OR = '#D97757'
const DK = '#1f1f1f'

const CSS = `
rect{shape-rendering:crispEdges}
.bob{animation:bob 1.6s ease-in-out infinite;transform-origin:100px 116px}
.blink{animation:blink 5s infinite;transform-origin:100px 68px}
.idle{animation:idle 9s ease-in-out infinite}
.shadow{animation:shadow 1.6s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.shjump{animation:shjump .9s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.walk .bob{animation:walkbob .36s ease-in-out infinite}
.wdust{animation:wdust .72s ease-out infinite;opacity:0;transform-box:fill-box;transform-origin:center}
.wd2{animation-delay:.36s}
.ring{animation:ring .7s ease-out infinite;opacity:0;transform-box:fill-box;transform-origin:center}
.chip{animation:chip .7s ease-out infinite;opacity:0}
.glow{animation:glow 2s ease-in-out infinite}
.floaty{animation:floaty 2.6s ease-in-out infinite}
.glint{animation:glint 2.4s ease-in-out infinite}
.snot{animation:snot 3s ease-in-out infinite;transform-box:fill-box;transform-origin:left center}
.trail{animation:trail 1.6s ease-in infinite;opacity:0}
.conf2{animation:fall2 2.1s linear infinite;transform-box:fill-box;transform-origin:center}
.stream{animation:stream 1.8s ease-in-out infinite;transform-box:fill-box;transform-origin:top center}
@keyframes idle{0%,30%,100%{transform:translate(0,0)}34%,46%{transform:translate(-3px,0)}50%,62%{transform:translate(3px,-1px)}66%{transform:translate(0,0)}}
@keyframes shadow{0%,100%{transform:scaleX(1);opacity:1}50%{transform:scaleX(.9);opacity:.8}}
@keyframes shjump{0%,12%,72%,100%{transform:scaleX(1.06);opacity:1}40%{transform:scaleX(.6);opacity:.45}}
@keyframes walkbob{0%,100%{transform:translateY(0) rotate(0)}25%{transform:translateY(-2px) rotate(-1.5deg)}50%{transform:translateY(0) rotate(0)}75%{transform:translateY(-2px) rotate(1.5deg)}}
@keyframes wdust{0%{transform:translate(0,0) scale(.3);opacity:.7}100%{transform:translate(-10px,-6px) scale(1.4);opacity:0}}
@keyframes ring{0%,50%{transform:scale(.2);opacity:0}55%{transform:scale(.4);opacity:1}100%{transform:scale(1.8);opacity:0}}
@keyframes chip{0%,52%{transform:translate(0,0);opacity:0}56%{opacity:1}100%{transform:translate(var(--dx),-16px);opacity:0}}
@keyframes glow{0%,100%{opacity:.35}50%{opacity:.7}}
@keyframes floaty{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@keyframes glint{0%,60%{transform:translateX(-14px);opacity:0}70%{opacity:.9}90%,100%{transform:translateX(14px);opacity:0}}
@keyframes snot{0%,100%{transform:scale(.3)}50%{transform:scale(1)}}
@keyframes trail{0%,20%{transform:translateY(0) scale(.5);opacity:0}30%{opacity:.8}80%{transform:translateY(-80px) scale(1.4);opacity:0}100%{opacity:0}}
@keyframes fall2{0%{transform:translate(0,-20px) rotate(0) scaleX(1);opacity:1}25%{transform:translate(8px,15px) rotate(90deg) scaleX(.3)}50%{transform:translate(-6px,55px) rotate(180deg) scaleX(1)}75%{transform:translate(7px,95px) rotate(270deg) scaleX(.3)}100%{transform:translate(0,140px) rotate(360deg) scaleX(1);opacity:0}}
@keyframes stream{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(8deg)}}
.breathe{animation:breathe 3s ease-in-out infinite;transform-origin:100px 116px}
.z{animation:zz 3s linear infinite;font:bold 14px sans-serif;fill:#8a8fa0;opacity:0}
.z2{animation-delay:1s}.z3{animation-delay:2s}
.hammer{animation:swing .7s ease-in infinite;transform-origin:150px 73px}
.spark{animation:spark .7s infinite;opacity:0}
.thud{animation:thud .7s infinite;transform-origin:100px 116px}
.scan{animation:scan 2.4s ease-in-out infinite}
.eyescan{animation:eyescan 2.4s ease-in-out infinite}
.tapL{animation:tap .3s infinite}
.tapR{animation:tap .3s .15s infinite}
.cursor{animation:dot .8s steps(1) infinite}
.meridian{animation:spin 1.6s linear infinite;transform-origin:178px 58px}
.mini1{animation:hop .8s ease-in-out infinite}
.mini2{animation:hop .8s .4s ease-in-out infinite}
.d1{animation:dot 1.2s infinite}.d2{animation:dot 1.2s .2s infinite}.d3{animation:dot 1.2s .4s infinite}
.jump{animation:jumpsq .9s ease-in-out infinite;transform-origin:100px 116px}
.conf{animation:fall 1.8s linear infinite;transform-box:fill-box;transform-origin:center}
.shake{animation:shake .25s infinite}
.orbit{animation:orbit 1.2s linear infinite;transform-origin:100px 38px}
.wave{animation:wave 1s ease-in-out infinite;transform-origin:147px 80px}
@keyframes bob{0%,100%{transform:translateY(0) scale(1,1)}50%{transform:translateY(-3px) scale(.985,1.02)}}
@keyframes bob0{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@keyframes jumpsq{0%,100%{transform:translateY(0) scale(1.1,.88)}12%{transform:translateY(0) scale(1,1)}24%{transform:translateY(-14px) scale(.92,1.1)}40%{transform:translateY(-22px) scale(1,1)}60%{transform:translateY(-8px) scale(.94,1.07)}72%{transform:translateY(0) scale(1.12,.86)}86%{transform:translateY(0) scale(.98,1.03)}}
@keyframes blink{0%,90%,100%{transform:scaleY(1)}92%{transform:scaleY(.1)}94%{transform:scaleY(1)}}
@keyframes breathe{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.94)}}
@keyframes zz{0%{opacity:0;transform:translate(0,0)}25%{opacity:1}100%{opacity:0;transform:translate(16px,-32px)}}
@keyframes swing{0%{transform:rotate(-25deg)}55%{transform:rotate(78deg)}65%{transform:rotate(72deg)}100%{transform:rotate(-25deg)}}
@keyframes spark{0%,50%{opacity:0}55%{opacity:1}75%{opacity:0}100%{opacity:0}}
@keyframes thud{0%,50%,70%,100%{transform:scaleY(1)}56%{transform:scaleY(.95)}}
@keyframes scan{0%,100%{transform:translateX(-28px)}50%{transform:translateX(28px)}}
@keyframes eyescan{0%,100%{transform:translateX(-4px)}50%{transform:translateX(4px)}}
@keyframes tap{0%,100%{transform:translateY(0)}50%{transform:translateY(5px)}}
@keyframes dot{0%,100%{opacity:.2}50%{opacity:1}}
@keyframes spin{0%{transform:scaleX(1)}50%{transform:scaleX(.08)}100%{transform:scaleX(1)}}
@keyframes hop{0%,100%{transform:translateY(0)}40%{transform:translateY(-20px)}}
@keyframes fall{0%{transform:translateY(-20px) rotate(0);opacity:1}100%{transform:translateY(140px) rotate(360deg);opacity:0}}
@keyframes shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
@keyframes orbit{from{transform:rotate(0)}to{transform:rotate(360deg)}}
.ln{animation:ln 2.4s linear infinite;transform-box:fill-box;transform-origin:left center}
.l2{animation-delay:.8s}.l3{animation-delay:1.6s}
.pen{animation:pen .8s ease-in-out infinite}
.fly{animation:fly 1.4s ease-in infinite}
.spinaxe{animation:spinaxe 1.4s linear infinite;transform-origin:140px 58px}
.key{animation:press 1.4s infinite}
.boom{animation:boom 1.4s infinite;opacity:0}
.throw{animation:throwarm 1.4s infinite;transform-origin:147px 80px}
@keyframes ln{0%{transform:scaleX(0)}60%,100%{transform:scaleX(1)}}
@keyframes pen{0%,100%{transform:translate(0,0)}25%{transform:translate(10px,-3px)}50%{transform:translate(20px,0)}75%{transform:translate(30px,-3px)}}
@keyframes fly{0%{transform:translate(0,0);opacity:1}25%{transform:translate(22px,-26px)}55%{transform:translate(42px,24px)}82%{transform:translate(42px,24px);opacity:1}90%,100%{transform:translate(42px,24px);opacity:0}}
@keyframes spinaxe{0%{transform:rotate(0)}55%{transform:rotate(810deg)}100%{transform:rotate(810deg)}}
@keyframes press{0%,53%{transform:translateY(0)}58%,82%{transform:translateY(4px)}90%,100%{transform:translateY(0)}}
@keyframes boom{0%,54%{opacity:0}57%{opacity:1}78%,100%{opacity:0}}
@keyframes throwarm{0%{transform:rotate(-45deg)}15%{transform:rotate(35deg)}40%,100%{transform:rotate(0)}}
.sway{animation:sway .9s ease-in-out infinite;transform-origin:100px 116px}
.upL{animation:up .45s ease-in-out infinite}
.upR{animation:up .45s .225s ease-in-out infinite}
.note{animation:zz 1.8s linear infinite;font:bold 16px sans-serif;opacity:0}
.n2{animation-delay:.6s}.n3{animation-delay:1.2s}
.tremble{animation:shake .08s infinite}
.drop{animation:drip 1.2s ease-in infinite}
.bang{animation:dot .5s steps(1) infinite;font:bold 22px sans-serif;fill:#e5484d}
@keyframes sway{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(12deg)}}
@keyframes up{0%,100%{transform:translateY(0)}50%{transform:translateY(-20px)}}
@keyframes drip{0%{transform:translateY(0);opacity:1}100%{transform:translateY(22px);opacity:0}}
@keyframes wave{0%,100%{transform:rotate(0)}50%{transform:rotate(-35deg)}}
.bub{animation:bub 1.2s ease-in infinite;opacity:0}
.b2{animation-delay:.4s}.b3{animation-delay:.8s}
.puff{animation:puff 2s ease-out infinite;opacity:0;transform-box:fill-box;transform-origin:center}
.p2{animation-delay:.5s}.p3{animation-delay:1s}.p4{animation-delay:1.5s}
.flash{animation:flash .6s steps(1) infinite}
.launch{animation:launch 1.6s ease-in infinite}
.boxfall{animation:boxfall 1.4s ease-in infinite}
.run{animation:run 2.2s ease-in-out infinite}
.legs2{animation:dot .15s steps(1) infinite}
.stroke{animation:ln 2.4s linear infinite;transform-box:fill-box;transform-origin:left center}
.brush{animation:pen 1s ease-in-out infinite}
.fallen{animation:thump 1.2s ease-out infinite;transform-origin:100px 116px}
.dust{animation:puff 1.2s ease-out infinite;opacity:0;transform-box:fill-box;transform-origin:center}
.squish{animation:deflate 1.4s ease-out infinite;transform-origin:100px 116px}
.pff{animation:zz 1.4s linear infinite;font:bold 13px sans-serif;fill:#8a8fa0;opacity:0}
.hammock{animation:swing2 3s ease-in-out infinite;transform-origin:105px 40px}
.steam{animation:zz 2s linear infinite;opacity:0}
.s2{animation-delay:.7s}
.sweat{animation:drip 1s ease-in infinite}
.blush{opacity:0;transition:opacity .2s}
.heart{opacity:0}
svg:hover .blush{opacity:.85}
svg:hover .heart{animation:heart 1.2s ease-out infinite}
.root{transition:transform .12s ease-out}
svg:active .root{transform:translateY(-14px)}
@keyframes bub{0%{transform:translateY(0);opacity:0}20%{opacity:1}100%{transform:translateY(-22px);opacity:0}}
@keyframes puff{0%{transform:translateY(0) scale(.4);opacity:.9}100%{transform:translateY(-36px) scale(1.6);opacity:0}}
@keyframes flash{0%{opacity:1}50%{opacity:.35}}
@keyframes launch{0%,20%{transform:translateY(0);opacity:1}80%{transform:translateY(-120px);opacity:1}81%,100%{transform:translateY(-120px);opacity:0}}
@keyframes boxfall{0%{transform:translateY(-110px)}60%,100%{transform:translateY(0)}}
@keyframes run{0%,100%{transform:translateX(-58px)}50%{transform:translateX(58px)}}
@keyframes thump{0%{transform:translateY(-8px) rotate(-4deg)}30%{transform:translateY(10px) rotate(-14deg)}100%{transform:translateY(10px) rotate(-14deg)}}
@keyframes deflate{0%{transform:scale(1.25)}60%,100%{transform:scale(1)}}
@keyframes swing2{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
@keyframes heart{0%{transform:translateY(0);opacity:1}100%{transform:translateY(-18px);opacity:0}}
.walk{animation:walk 26s ease-in-out infinite;transform-origin:100px 0}
.walk .legA{animation:step .36s infinite}.walk .legB{animation:step .36s .18s infinite}
.scratch{animation:scratch .25s infinite}
.qm{animation:hop 1s ease-in-out infinite;font:bold 18px sans-serif;fill:#5b9bd5}
.tick{animation:pop 3s infinite;opacity:0;transform-box:fill-box;transform-origin:center}
.k2{animation-delay:.8s}.k3{animation-delay:1.6s}
.sand{animation:sand 2s linear infinite;transform-box:fill-box;transform-origin:center bottom}
.flip{animation:flip 4s ease-in-out infinite;transform-origin:172px 84px}
.tilt{animation:tilt 2s ease-in-out infinite;transform-origin:100px 116px}
.sign{animation:bob0 1s ease-in-out infinite}
.shrink{animation:shrink 2s ease-in-out infinite;transform-origin:100px 116px}
.roll{animation:roll 1.2s linear infinite;transform-origin:100px 83px}
.ja{animation:dot .4s steps(1) infinite;font:bold 14px sans-serif;fill:#e86a92}
.wave2{animation:wave2 1s ease-in-out infinite;transform-origin:53px 80px}
.lamp{animation:lampoff 4s forwards}
.closing{animation:closing 4s forwards;transform-origin:100px 68px}
.yoyo{animation:yoyo 1.4s ease-in-out infinite}
.gum{animation:gum 2.6s ease-in infinite;transform-box:fill-box;transform-origin:center}
.page{animation:page 2.4s ease-in-out infinite;transform-origin:100px 96px}
.paper{animation:boxfall 1.6s ease-in infinite}
@keyframes walk{0%{transform:translateX(0) scaleX(1)}38%{transform:translateX(420px) scaleX(1)}46%{transform:translateX(420px) scaleX(-1)}88%{transform:translateX(0) scaleX(-1)}96%,100%{transform:translateX(0) scaleX(1)}}
@keyframes step{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes scratch{0%,100%{transform:translate(0,0)}50%{transform:translate(-3px,-3px)}}
@keyframes pop{0%,15%{opacity:0;transform:scale(.2)}25%,90%{opacity:1;transform:scale(1)}100%{opacity:0}}
@keyframes sand{0%{transform:scaleY(1)}100%{transform:scaleY(.15)}}
@keyframes flip{0%,80%{transform:rotate(0)}95%,100%{transform:rotate(180deg)}}
@keyframes tilt{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}
@keyframes shrink{0%,100%{transform:scale(.82)}50%{transform:scale(.78)}}
@keyframes roll{0%{transform:translateX(-30px) rotate(0)}50%{transform:translateX(30px) rotate(180deg)}100%{transform:translateX(-30px) rotate(360deg)}}
@keyframes wave2{0%,100%{transform:rotate(0)}50%{transform:rotate(35deg)}}
@keyframes lampoff{0%,55%{opacity:1}70%,100%{opacity:0}}
@keyframes closing{0%,40%{transform:scaleY(1)}75%,100%{transform:scaleY(.12)}}
@keyframes yoyo{0%,100%{transform:translateY(0)}50%{transform:translateY(34px)}}
@keyframes gum{0%{transform:scale(.1);opacity:1}85%{transform:scale(1.3);opacity:1}88%,100%{transform:scale(1.5);opacity:0}}
@keyframes page{0%,40%{transform:scaleX(1)}50%{transform:scaleX(-1)}90%,100%{transform:scaleX(-1)}}
.leave{animation:leave 3s ease-in forwards}
.later{animation:later 3s forwards;opacity:0}
.tail{animation:tail 1.6s ease-in-out infinite;transform-origin:16px 26px}
.camflash{animation:camflash 2.4s ease-out infinite;opacity:0}
@keyframes leave{0%{transform:translateX(0);opacity:1}80%{transform:translateX(240px);opacity:1}100%{transform:translateX(280px);opacity:0}}
@keyframes later{0%,85%{opacity:0}100%{opacity:1}}
@keyframes tail{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(18deg)}}
@keyframes camflash{0%,8%{opacity:0}10%{opacity:.9}35%,100%{opacity:0}}
.dial{animation:orbit 1.6s steps(8) infinite;transform-origin:176px 84px}
.door{animation:door 3s ease-in-out infinite;transform-origin:158px 84px}
.flame{animation:dot .12s steps(1) infinite}
.sweepb{animation:sweepb .6s ease-in-out infinite;transform-origin:147px 60px}
.twinkle{animation:pop 1.2s infinite;opacity:0;transform-box:fill-box;transform-origin:center}
.strain{animation:strain .3s infinite;transform-origin:100px 116px}
.kernel{animation:bub .9s ease-out infinite;opacity:0}
.chew{animation:chew .3s steps(1) infinite;transform-box:fill-box;transform-origin:center}
.crumb{animation:drip 1s ease-in infinite}
.hearts{animation:zz 1.6s linear infinite;font:16px sans-serif;fill:#e5484d;opacity:0}
.wiggle{animation:sway 1s ease-in-out infinite;transform-origin:100px 116px}
.yawn{animation:yawn 6s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.lowbat{animation:dot 1s steps(1) infinite}
.groove{animation:bob .5s ease-in-out infinite;transform-origin:100px 116px}
.beamA{animation:beam 1s steps(1) infinite}.beamB{animation:beam 1s .5s steps(1) infinite}
.disc{animation:orbit 1s linear infinite;transform-box:fill-box;transform-origin:center}
.bubble{animation:pop 4s forwards;transform-box:fill-box;transform-origin:left bottom}
@keyframes door{0%,20%{transform:scaleX(1)}50%,80%{transform:scaleX(.1)}100%{transform:scaleX(1)}}
@keyframes sweepb{0%,100%{transform:rotate(-25deg)}50%{transform:rotate(25deg)}}
@keyframes strain{0%,100%{transform:scaleY(.92) translateX(-1px)}50%{transform:scaleY(.9) translateX(1px)}}
@keyframes chew{0%{transform:scaleY(1)}50%{transform:scaleY(.3)}}
@keyframes yawn{0%,70%,100%{transform:scaleY(0)}80%,90%{transform:scaleY(1)}}
@keyframes beam{0%{opacity:.55}50%{opacity:.1}}
.smoke{animation:puff 1.6s ease-out infinite;opacity:0;transform-box:fill-box;transform-origin:center}
.flame2{animation:flicker .5s ease-in-out infinite;transform-box:fill-box;transform-origin:center bottom}
.roll2{animation:roll2 .8s ease-out 1 both;transform-box:fill-box;transform-origin:center}
.flipcoin{animation:flipcoin 1.4s ease-out 1 both;transform-box:fill-box;transform-origin:center}
.leaf{animation:sway 3s ease-in-out infinite;transform-box:fill-box;transform-origin:center bottom}
.big{animation:pop 3s ease-out 1 both;transform-box:fill-box;transform-origin:center}
.bill{animation:fly2 1.6s linear infinite;opacity:0}
.hands{animation:tap .4s infinite}
.pal{animation:hop .6s ease-in-out infinite}
@keyframes flicker{0%,100%{transform:scale(1,1)}50%{transform:scale(.85,1.15)}}
@keyframes roll2{0%{transform:translateY(-40px) rotate(0)}70%{transform:translateY(4px) rotate(540deg)}100%{transform:translateY(0) rotate(720deg)}}
@keyframes flipcoin{0%{transform:translateY(0) scaleY(1)}20%{transform:translateY(-40px) scaleY(.1)}40%{transform:translateY(-60px) scaleY(1)}60%{transform:translateY(-40px) scaleY(.1)}80%{transform:translateY(-10px) scaleY(1)}100%{transform:translateY(0) scaleY(1)}}
@keyframes fly2{0%{transform:translate(0,0) rotate(0);opacity:1}100%{transform:translate(40px,-50px) rotate(40deg);opacity:0}}
.hide{display:none}
.toss{animation:toss 1.8s ease-in infinite;transform-box:fill-box;transform-origin:center}
.wheel{animation:orbit .9s linear infinite;transform-origin:100px 74px}
.runlegs .legA{animation:step .2s infinite}.runlegs .legB{animation:step .2s .1s infinite}
.ping{animation:ping 1.5s ease-out infinite;opacity:0;transform-box:fill-box;transform-origin:center bottom}
.foam{animation:foam 1s ease-out infinite;opacity:0}
.bead{animation:bead 1.2s ease-in-out infinite alternate}
.redden{animation:flash 1s ease-in-out infinite}
.bigyawn{animation:bigyawn 2.4s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.raise{animation:raise .8s ease-in-out infinite;transform-origin:147px 62px}
.sneeze{animation:sneeze 2s ease-in-out infinite;transform-origin:100px 116px}
.achoo{animation:achoo 2s infinite;opacity:0}
.aa{animation:aa 2s infinite;opacity:0}
.flipjump{animation:flipjump 1.2s ease-in-out infinite;transform-origin:100px 83px}
.eggtop,.lid{animation:eggtop 3.5s ease-out 1 both;transform-box:fill-box;transform-origin:center}
.lid{animation-duration:2.5s}
.appear{animation:appear 3.5s ease-out 1 both;transform-box:fill-box;transform-origin:center bottom}
.wobble{animation:wobble 2.4s ease-in-out infinite;transform-box:fill-box;transform-origin:center bottom}
.robot{animation:robot .8s steps(1) infinite}.robotR{animation:robot .8s .4s steps(1) infinite}
.spin3{animation:spin3 1.2s linear infinite;transform-origin:100px 0}
.twist{animation:sway .35s ease-in-out infinite;transform-origin:100px 116px}
.moon{animation:moon 2.4s ease-in-out infinite}
.moon .legA{animation:step .3s infinite}.moon .legB{animation:step .3s .15s infinite}
.ommm{animation:zz 3s linear infinite;font:italic 12px sans-serif;fill:#8e6bd8;opacity:0}
.hic{animation:hic 1.4s ease-out infinite;transform-origin:100px 116px}
.hip{animation:hip 1.4s infinite;opacity:0}
.crawl{animation:crawl 7s linear 1 both}
.pour{animation:pour 2s ease-in-out infinite;transform-origin:150px 80px}
.peek{animation:peek 3.5s ease-in-out infinite}
.balloon{animation:balloon 7s ease-in 1 both;transform-box:fill-box;transform-origin:center bottom}
.leaffall{animation:leaffall 7s ease-in-out 1 both}
.shakeoff{animation:shakeoff 7s 1 both;transform-origin:100px 116px}
.yarn{animation:yarn 1.6s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:center}
.chalk{stroke-dasharray:100;animation:chalk 3s ease-in-out 1 both}
.fly3{animation:fly3 7s ease-in-out 1 both}
.flapw{animation:flapw .2s infinite alternate;transform-box:fill-box;transform-origin:center}
.chaseeyes{animation:eyescan 2s ease-in-out infinite}
.star{animation:dot 2.4s ease-in-out infinite}
.zone{cursor:pointer}
@keyframes toss{0%,30%{transform:translate(0,0) rotate(0);opacity:1}40%{transform:translate(-8px,-12px) rotate(-25deg);opacity:1}90%{transform:translate(110px,-120px) rotate(560deg);opacity:1}100%{transform:translate(120px,-130px) rotate(620deg);opacity:0}}
@keyframes ping{0%{transform:scale(.4);opacity:1}100%{transform:scale(1.5);opacity:0}}
@keyframes foam{0%{transform:translate(0,0);opacity:1}100%{transform:translate(26px,8px);opacity:0}}
@keyframes bead{0%{transform:translateX(0)}100%{transform:translateX(14px)}}
@keyframes bigyawn{0%,100%{transform:scaleY(.2)}40%,70%{transform:scaleY(1)}}
@keyframes raise{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(8deg)}}
@keyframes sneeze{0%,50%{transform:rotate(0)}65%{transform:rotate(-8deg)}75%{transform:rotate(10deg)}85%,100%{transform:rotate(0)}}
@keyframes achoo{0%,72%{opacity:0}76%,92%{opacity:1}100%{opacity:0}}
@keyframes aa{0%,10%{opacity:0}20%,65%{opacity:1}70%,100%{opacity:0}}
@keyframes flipjump{0%{transform:translateY(0) rotate(0)}50%{transform:translateY(-34px) rotate(180deg)}100%{transform:translateY(0) rotate(360deg)}}
@keyframes eggtop{0%,35%{transform:translate(0,0) rotate(0);opacity:1}55%{transform:translate(-14px,-34px) rotate(-60deg);opacity:1}100%{transform:translate(-30px,-6px) rotate(-140deg);opacity:0}}
@keyframes appear{0%,40%{transform:scale(.2);opacity:0}55%{transform:scale(1.15);opacity:1}65%,100%{transform:scale(1);opacity:1}}
@keyframes wobble{0%,70%,100%{transform:rotate(0)}78%{transform:rotate(-8deg)}86%{transform:rotate(8deg)}94%{transform:rotate(-4deg)}}
@keyframes robot{0%{transform:translateY(0)}50%{transform:translateY(-14px)}}
@keyframes spin3{0%{transform:scaleX(1)}25%{transform:scaleX(0)}50%{transform:scaleX(-1)}75%{transform:scaleX(0)}100%{transform:scaleX(1)}}
@keyframes moon{0%,100%{transform:translateX(30px)}50%{transform:translateX(-30px)}}
@keyframes hic{0%,70%,100%{transform:translateY(0)}76%{transform:translateY(-10px)}84%{transform:translateY(0)}}
@keyframes hip{0%,72%{opacity:0}76%,92%{opacity:1}100%{opacity:0}}
@keyframes crawl{0%{transform:translateX(0)}100%{transform:translateX(-190px)}}
@keyframes pour{0%,100%{transform:rotate(0)}30%,70%{transform:rotate(28deg)}}
@keyframes peek{0%,15%,100%{transform:translateY(95px)}35%,75%{transform:translateY(52px)}}
@keyframes balloon{0%{transform:translate(0,0) scale(.2)}45%{transform:translate(0,0) scale(1)}60%{transform:translate(0,-6px) scale(1)}100%{transform:translate(40px,-160px) scale(1)}}
@keyframes leaffall{0%{transform:translate(40px,-70px) rotate(0)}15%{transform:translate(10px,-50px) rotate(40deg)}30%{transform:translate(30px,-25px) rotate(-20deg)}45%,70%{transform:translate(0,0) rotate(10deg)}80%{transform:translate(-30px,-10px) rotate(-60deg)}100%{transform:translate(-80px,60px) rotate(-120deg)}}
@keyframes shakeoff{0%,70%{transform:rotate(0)}73%{transform:rotate(-8deg)}76%{transform:rotate(8deg)}79%{transform:rotate(-8deg)}82%,100%{transform:rotate(0)}}
@keyframes yarn{0%{transform:translateX(0) rotate(0)}100%{transform:translateX(26px) rotate(300deg)}}
@keyframes chalk{0%{stroke-dashoffset:100}100%{stroke-dashoffset:0}}
@keyframes fly3{0%{transform:translate(120px,-40px)}25%{transform:translate(60px,-60px)}50%{transform:translate(20px,-20px)}75%{transform:translate(-40px,-70px)}100%{transform:translate(-160px,-30px)}}
@keyframes flapw{0%{transform:scaleX(1)}100%{transform:scaleX(.2)}}
`

const EYES = {
  open:
    `<g class="blink"><rect x="78" y="60" width="8" height="16" fill="${DK}"/><rect x="114" y="60" width="8" height="16" fill="${DK}"/>` +
    `<rect x="79" y="61" width="3" height="4" fill="#fff" opacity=".9"/><rect x="115" y="61" width="3" height="4" fill="#fff" opacity=".9"/>` +
    `<rect x="83" y="71" width="2" height="2" fill="#fff" opacity=".5"/><rect x="119" y="71" width="2" height="2" fill="#fff" opacity=".5"/></g>`,
  closed: `<rect x="76" y="70" width="12" height="3" fill="${DK}"/><rect x="112" y="70" width="12" height="3" fill="${DK}"/>`,
  happy: `<polyline points="76,72 82,63 88,72" stroke="${DK}" stroke-width="4" fill="none"/><polyline points="112,72 118,63 124,72" stroke="${DK}" stroke-width="4" fill="none"/>`,
  cross: `<g stroke="${DK}" stroke-width="3"><line x1="76" y1="62" x2="88" y2="74"/><line x1="88" y1="62" x2="76" y2="74"/><line x1="112" y1="62" x2="124" y2="74"/><line x1="124" y1="62" x2="112" y2="74"/></g>`,
  wide: `<rect x="74" y="56" width="16" height="22" fill="#fff"/><rect x="78" y="62" width="8" height="10" fill="${DK}"/><rect x="110" y="56" width="16" height="22" fill="#fff"/><rect x="114" y="62" width="8" height="10" fill="${DK}"/>`,
  puppy:
    `<rect x="74" y="58" width="14" height="18" fill="${DK}"/><rect x="76" y="60" width="5" height="5" fill="#fff"/><rect x="112" y="58" width="14" height="18" fill="${DK}"/><rect x="114" y="60" width="5" height="5" fill="#fff"/>` +
    `<rect x="83" y="69" width="3" height="3" fill="#fff" opacity=".6"/><rect x="121" y="69" width="3" height="3" fill="#fff" opacity=".6"/>` +
    `<rect x="74" y="76" width="14" height="2" fill="#7cc4f0" opacity=".8"/><rect x="112" y="76" width="14" height="2" fill="#7cc4f0" opacity=".8"/>`,
}
// Gafas de sol de noche: sustituyen a los ojos abiertos.
const GLASSES =
  `<rect x="70" y="59" width="24" height="14" fill="#111"/><rect x="106" y="59" width="24" height="14" fill="#111"/>` +
  `<rect x="94" y="62" width="12" height="3" fill="#111"/><rect x="60" y="61" width="10" height="3" fill="#111"/><rect x="130" y="61" width="10" height="3" fill="#111"/>` +
  `<rect x="73" y="61" width="7" height="3" fill="#fff" opacity=".55"/><rect x="109" y="61" width="7" height="3" fill="#fff" opacity=".55"/>`
const NO_GLASSES = new Set([EYES.closed, EYES.cross, EYES.wide, EYES.puppy])
let night = false
const look = (dx: number, dy = 0, cls = '') =>
  `<g transform="translate(${dx},${dy})"><g class="${cls}">${EYES.open}</g></g>`

const leg = (x: number) =>
  `<rect x="${x - 1}" y="100" width="10" height="17" fill="#000" opacity=".2"/><rect x="${x}" y="100" width="8" height="16" fill="${OR}"/>`
// Dos pares de patas, para que al pasear se alternen.
const LEGS = `<g class="legA">${leg(66) + leg(110)}</g><g class="legB">${leg(82) + leg(126)}</g>`

type Parts = { eyes?: string; armL?: string; armR?: string; armsUp?: boolean; hat?: boolean }

// Lo que se pone encima según el momento; lo fija cada dibujo antes de llamar a scene().
const wear = {
  occasion: undefined as Occasion,
  tired: false,
  coffee: false,
  asleep: false,
  medal: false,
  nightcap: false,
  pile: 0,
  bored: 'yoyo',
  cat: false,
  acc: [] as Accessory[],
  music: false,
  lowBattery: false,
  yawn: false, // lunes por la mañana
  friday: false, // viernes por la tarde
  bubble: '', // lo que dice en el bocadillo
  effort: 1, // tamaño del bocadillo de pensar según el esfuerzo de razonamiento
  streak: 0, // días seguidos juntos
  plant: 0, // lo que ha crecido la planta (0 a 10)
  wilted: false, // la planta mustia tras una semana sin venir
  big: '', // el emoji gigante que te devuelve
  dice: [1, 1] as number[],
  coin: 'cara',
  pieces: 0, // archivos editados en el turno (puzzle)
  move: '', // el baile de /mascota baila
  simon: '', // la luz encendida del juego de memoria
  flips: '', // respuestas al dar la voltereta
  dream: '', // con qué sueña
  baby: false, // ya nació la mascota bebé
  gift: false, // hay regalo del día sin abrir
  giftHat: false, // gorro de fiesta del regalo
}

/** La mascota bebé: pequeñita, con sus patitas que también pasean. */
const babySvg = (x: number, y: number) =>
  `<g class="legA"><rect x="${x + 3}" y="${y + 18}" width="4" height="6" fill="${OR}"/><rect x="${x + 17}" y="${y + 18}" width="4" height="6" fill="${OR}"/></g>` +
  `<g class="legB"><rect x="${x + 9}" y="${y + 18}" width="4" height="6" fill="${OR}"/><rect x="${x + 23}" y="${y + 18}" width="4" height="6" fill="${OR}"/></g>` +
  `<rect x="${x}" y="${y}" width="30" height="18" fill="${OR}"/>` +
  `<rect x="${x + 7}" y="${y + 5}" width="3" height="6" fill="${DK}"/><rect x="${x + 20}" y="${y + 5}" width="3" height="6" fill="${DK}"/>`

/** El huevo de la racha: una grieta más cada día seguido. */
const CRACKS = ['M470,98 l4,3 l3,-4', 'M480,94 l3,4 l4,-2', 'M468,106 l5,2 l2,-4', 'M482,104 l3,4 l3,-3', 'M474,112 l4,-3 l4,3', 'M476,90 l2,4 l4,-1']
function eggSvg(days: number) {
  const cracks = CRACKS.slice(0, Math.max(0, Math.min(days - 1, 6)))
    .map(d => `<path d="${d}" fill="none" stroke="#8a7a5a" stroke-width="1.5"/>`)
    .join('')
  return (
    `<ellipse cx="478" cy="119" rx="12" ry="3" fill="rgba(0,0,0,.15)"/>` +
    `<g class="wobble"><ellipse cx="478" cy="103" rx="12" ry="15" fill="#fff8e6" stroke="#d8c8a0"/>` +
    `<circle cx="472" cy="100" r="2" fill="#e8b4c8"/><circle cx="484" cy="108" r="1.6" fill="#a8d0e8"/>${cracks}</g>`
  )
}

const GIFT_BOX =
  `<g class="wobble"><rect x="506" y="100" width="22" height="16" fill="#e86a92"/><rect x="515" y="100" width="4" height="16" fill="#FFC83D"/>` +
  `<rect x="503" y="95" width="28" height="6" fill="#d65a80"/><rect x="515" y="95" width="4" height="6" fill="#FFC83D"/></g>`

const STARS = [[40, 20], [120, 12], [210, 30], [300, 14], [380, 26], [450, 10], [590, 34], [250, 8], [160, 44], [340, 40]]
const NIGHT_SKY =
  `<rect x="0" y="0" width="630" height="140" rx="14" fill="#0e1430" opacity=".5"/>` +
  `<circle cx="520" cy="26" r="11" fill="#f6f1c7"/><circle cx="516" cy="23" r="2" fill="#e2dcaa"/><circle cx="524" cy="30" r="1.5" fill="#e2dcaa"/>` +
  STARS.map(([x, y], i) => `<rect x="${x}" y="${y}" width="3" height="3" fill="#fff" class="star" style="animation-delay:${((i * 0.37) % 2.4).toFixed(2)}s"/>`).join('')

/**
 * Perseguir el ratón. Las zonas viajan con el paseo (dentro de `.walk`), a izquierda
 * y derecha de la mascota, en tramos de 80 px. Con el ratón encima, el paseo se
 * pausa donde está y `.chase` camina con transición hasta el centro de ese tramo:
 * nunca salta, y al quitar el ratón vuelve andando y sigue el paseo.
 */
const CHASE_BANDS = [1, 2, 3, 4, 5, 6]
const ZONES = CHASE_BANDS.map(i => {
  const l = 58 - 80 * i
  const r = 142 + 80 * (i - 1)
  return (
    `<rect class="zone zl c${i}" x="${l}" y="0" width="80" height="140" fill="none" pointer-events="all"/>` +
    `<rect class="zone zr c${i}" x="${r}" y="0" width="80" height="140" fill="none" pointer-events="all"/>`
  )
}).join('')
const CHASE_CSS =
  `.walk:hover{animation-play-state:paused}` +
  `.chase{transition:transform 1.2s ease-in-out;pointer-events:none}` +
  `.face{transition:transform .25s;transform-origin:100px 0}` +
  `.zl:hover~.chase .face{transform:scaleX(-1)}` +
  `@keyframes stepc{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}` +
  `@keyframes stepd{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}` +
  `@keyframes bobc{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}` +
  `@keyframes bobd{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}` +
  CHASE_BANDS.map(i => {
    const dx = 82 + 80 * (i - 1)
    const dur = 0.5 + 0.35 * i
    const n = Math.ceil(dur / 0.36)
    // Nombre distinto en tramos vecinos: al cambiar de tramo, las patas vuelven a andar.
    const k = i % 2 ? 'c' : 'd'
    const sel = (side: string) => `.z${side}.c${i}:hover~.chase`
    return (
      `${sel('l')}{transform:translateX(-${dx}px);transition-duration:${dur}s}` +
      `${sel('r')}{transform:translateX(${dx}px);transition-duration:${dur}s}` +
      `${sel('l')} .legA,${sel('r')} .legA{animation:step${k} .36s ${n}}` +
      `${sel('l')} .legB,${sel('r')} .legB{animation:step${k} .36s .18s ${n}}` +
      `${sel('l')} .bob,${sel('r')} .bob{animation:bob${k} .36s ${n}}` +
      `${sel('l')} .wdust,${sel('r')} .wdust{animation-iteration-count:${Math.ceil(n / 2)}}`
    )
  }).join('')

/** La llamita de la racha, con los días dentro. */
function streakSvg(days: number) {
  if (days < 2) return ''
  return (
    `<g transform="translate(18 20)"><g class="flame2"><path d="M14,0 C24,12 26,20 22,28 C19,34 9,34 6,28 C2,20 6,12 14,0 Z" fill="#ff7a1a"/>` +
    `<path d="M14,12 C19,18 20,23 18,27 C16,30 12,30 10,27 C8,23 10,18 14,12 Z" fill="#FFC83D"/></g>` +
    `<text x="14" y="46" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="12" fill="#ff7a1a">${days}</text></g>`
  )
}

/** La planta de la maceta: crece un poco cada día de uso, se mustia tras una semana sin venir. */
function plantSvg(x: number, growth: number, wilted: boolean) {
  const h = 6 + Math.min(growth, 10) * 4
  const green = wilted ? '#9b8a5a' : '#4caf50'
  const leaves = Array.from({ length: Math.min(Math.ceil(growth / 2), 5) }, (_, i) => {
    const y = (104 - (i + 1) * (h / 6)).toFixed(0)
    const side = i % 2 === 0 ? -1 : 1
    return `<ellipse cx="${x + 12 + side * 7}" cy="${y}" rx="7" ry="3.5" fill="${green}" transform="rotate(${side * (wilted ? 50 : -25)} ${x + 12} ${y})"/>`
  }).join('')
  const top = 104 - h
  const stem = wilted ? `M${x + 12},104 Q${x + 22},${104 - h / 2} ${x + 20},${top + 6}` : `M${x + 12},104 L${x + 12},${top}`
  const flower =
    growth >= 10 && !wilted
      ? `<circle cx="${x + 12}" cy="${top}" r="5" fill="#e86a92"/><circle cx="${x + 12}" cy="${top}" r="2" fill="#FFC83D"/>`
      : ''
  return (
    `<g class="${wilted ? '' : 'leaf'}"><path d="${stem}" stroke="${green}" stroke-width="3" fill="none"/>${leaves}${flower}</g>` +
    `<polygon points="${x},104 ${x + 24},104 ${x + 20},120 ${x + 4},120" fill="#b5651d"/><rect x="${x - 2}" y="102" width="28" height="5" fill="#a0522d"/>`
  )
}

// Accesorios que eliges con /mascota sombrero o pajarita.
const TOPHAT =
  `<rect x="74" y="16" width="52" height="34" fill="#222"/><rect x="74" y="40" width="52" height="5" fill="#d64545"/><rect x="62" y="46" width="76" height="6" fill="#222"/>`
const BOWTIE =
  `<polygon points="86,92 100,98 86,104" fill="#d64545"/><polygon points="114,92 100,98 114,104" fill="#d64545"/><rect x="97" y="95" width="6" height="6" fill="#a83232"/>`
// Gafas de fiesta de los viernes por la tarde.
const PARTY_GLASSES =
  `<polygon points="82,56 85,63 92,63 86,68 88,75 82,71 76,75 78,68 72,63 79,63" fill="#e86a92"/>` +
  `<polygon points="118,56 121,63 128,63 122,68 124,75 118,71 112,75 114,68 108,63 115,63" fill="#FFC83D"/>` +
  `<rect x="91" y="64" width="18" height="3" fill="#333"/>`
const HEADPHONES =
  `<path d="M56,66 Q56,30 100,30 Q144,30 144,66" fill="none" stroke="#333" stroke-width="5"/>` +
  `<rect x="50" y="60" width="12" height="20" fill="#e5484d"/><rect x="138" y="60" width="12" height="20" fill="#e5484d"/>` +
  `<text x="152" y="50" class="note" fill="#22c7e0">♪</text><text x="36" y="50" class="note n2" fill="#d63ce6">♫</text>`
const LOW_BATTERY =
  `<g class="lowbat"><rect x="128" y="22" width="20" height="10" fill="#fff" stroke="#333" stroke-width="2"/><rect x="148" y="25" width="3" height="4" fill="#333"/><rect x="130" y="24" width="4" height="6" fill="#e5484d"/></g>`
const YAWN = `<ellipse cx="100" cy="88" rx="6" ry="7" fill="#5a1f1f" class="yawn"/>`
const MASK =
  `<rect x="64" y="57" width="72" height="20" fill="#1a1a1a"/><rect x="76" y="61" width="12" height="10" fill="#fff"/><rect x="112" y="61" width="12" height="10" fill="#fff"/>` +
  `<rect x="80" y="63" width="5" height="6" fill="${DK}"/><rect x="116" y="63" width="5" height="6" fill="${DK}"/>`
const GLASSES_3D =
  `<rect x="70" y="58" width="60" height="18" fill="#fff"/><rect x="73" y="61" width="22" height="12" fill="#e5484d" opacity=".85"/><rect x="105" y="61" width="22" height="12" fill="#22c7e0" opacity=".85"/>`

const MEDAL =
  `<polygon points="94,84 100,96 106,84" fill="#5b9bd5"/><circle cx="100" cy="98" r="6" fill="#FFC83D" stroke="#c99a1a"/>` +
  `<rect x="98" y="96" width="4" height="4" fill="#fff" opacity=".6"/>`
const NIGHTCAP =
  `<polygon points="62,52 138,52 150,30 124,22" fill="#4a5bd5"/><rect x="60" y="46" width="80" height="8" fill="#fff"/>` +
  `<circle cx="152" cy="30" r="6" fill="#fff"/>`

const HATS: Record<Exclude<Occasion, undefined>, string> = {
  xmas:
    `<polygon points="64,52 136,52 120,20" fill="#d64545"/><rect x="60" y="46" width="80" height="9" fill="#fff"/>` +
    `<circle cx="122" cy="19" r="6" fill="#fff"/>`,
  bday:
    `<polygon points="84,51 116,51 100,16" fill="#5b9bd5"/><polygon points="90,40 110,40 106,30 94,30" fill="#FFC83D"/>` +
    `<circle cx="100" cy="15" r="5" fill="#e86a92"/>`,
  halloween:
    `<polygon points="72,52 128,52 100,22" fill="#2b2b2b"/><rect x="58" y="48" width="84" height="6" fill="#2b2b2b"/><rect x="74" y="44" width="52" height="4" fill="#8e44ad"/>`,
}
const HEADBAND =
  `<rect x="60" y="53" width="80" height="6" fill="#e5484d"/><rect x="140" y="54" width="12" height="4" fill="#e5484d"/>` +
  `<g class="sweat"><rect x="52" y="52" width="5" height="8" fill="#7cc4f0"/></g>`
const COFFEE =
  `<rect x="30" y="62" width="14" height="16" fill="#fff" stroke="#999"/><rect x="31" y="63" width="12" height="4" fill="#6b4a2b"/>` +
  `<rect x="25" y="65" width="5" height="8" fill="none" stroke="#999" stroke-width="2"/>` +
  `<text x="32" y="58" class="steam" font-size="10" fill="#bbb">~</text><text x="38" y="56" class="steam s2" font-size="10" fill="#bbb">~</text>`
const BLUSH = `<rect x="64" y="80" width="10" height="5" fill="#ff8fa3" class="blush"/><rect x="126" y="80" width="10" height="5" fill="#ff8fa3" class="blush"/>`

function creature({ eyes = EYES.open, armL = '', armR = '', armsUp = false, hat = true }: Parts) {
  const y = armsUp ? 46 : 66
  return (
    LEGS +
    // Contorno oscuro y cuerpo con brillo arriba y sombra abajo (lo añade bevel).
    `<rect x="58" y="48" width="84" height="54" fill="#000" opacity=".22"/>` +
    `<rect x="60" y="50" width="80" height="50" fill="${OR}"/>` +
    `<rect x="66" y="55" width="8" height="3" fill="#fff" opacity=".45"/><rect x="66" y="58" width="3" height="3" fill="#fff" opacity=".35"/>` +
    `<g class="${armL}"><rect x="44" y="${y - 2}" width="16" height="18" fill="#000" opacity=".2"/><rect x="46" y="${y}" width="14" height="14" fill="${OR}"/></g>` +
    `<g class="${armR}"><rect x="140" y="${y - 2}" width="16" height="18" fill="#000" opacity=".2"/><rect x="140" y="${y}" width="14" height="14" fill="${OR}"/></g>` +
    (eyes === EYES.open ? `<g class="idle">${eyesFor(eyes)}</g>` : eyesFor(eyes)) +
    BLUSH +
    (wear.yawn && eyes === EYES.open ? YAWN : '') +
    (wear.tired ? HEADBAND : '') +
    (hat && wear.music ? HEADPHONES : '') +
    (!hat
      ? ''
      : wear.nightcap
        ? NIGHTCAP
        : wear.acc.includes('sombrero')
          ? TOPHAT
          : wear.occasion
            ? HATS[wear.occasion]
            : wear.giftHat
              ? HATS.bday
              : '') +
    (wear.acc.includes('pajarita') ? BOWTIE : '') +
    (wear.coffee && !armsUp ? COFFEE : '') +
    (wear.medal ? MEDAL : '') +
    (wear.lowBattery ? LOW_BATTERY : '')
  )
}

/** Los ojos con lo que lleve puesto: fiesta los viernes y sol de noche. */
function eyesFor(eyes: string) {
  if (NO_GLASSES.has(eyes) || eyes === MASK || eyes === GLASSES_3D) return eyes
  if (wear.friday) return PARTY_GLASSES
  if (night) return GLASSES
  return eyes
}

const SHADOW =
  `<g class="shadow"><ellipse cx="100" cy="120" rx="46" ry="5.5" fill="rgba(0,0,0,.1)"/><ellipse cx="100" cy="120" rx="34" ry="3.5" fill="rgba(0,0,0,.14)"/></g>`

/**
 * Relieve de pixel-art para todo lo que es un rectángulo o círculo liso: brillo arriba
 * y a la izquierda, sombra abajo. Solo toca las piezas sin clase, borde ni opacidad.
 */
const RECT = /<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" fill="(#[0-9a-fA-F]{3,6}|currentColor)"\/>/g
const CIRCLE = /<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="(#[0-9a-fA-F]{3,6})"\/>/g
const FLAT = new Set([DK, '#111', '#fff', '#ffffff', '#fafafa'])
function bevel(src: string): string {
  return src
    .replace(RECT, (m, xs: string, ys: string, ws: string, hs: string, fill: string) => {
      const [x, y, w, hh] = [+xs, +ys, +ws, +hs]
      if (w < 8 || hh < 8 || FLAT.has(fill)) return m
      const top = Math.min(4, Math.max(2, Math.round(hh * 0.12)))
      const side = Math.min(3, Math.max(2, Math.round(w * 0.1)))
      const bot = Math.min(6, Math.max(2, Math.round(hh * 0.14)))
      return (
        m +
        `<rect x="${x}" y="${y}" width="${w}" height="${top}" fill="#fff" opacity=".28"/>` +
        `<rect x="${x}" y="${y + top}" width="${side}" height="${hh - top - bot}" fill="#fff" opacity=".14"/>` +
        `<rect x="${x}" y="${y + hh - bot}" width="${w}" height="${bot}" fill="#000" opacity=".16"/>` +
        `<rect x="${x + w - side}" y="${y + top}" width="${side}" height="${hh - top - bot}" fill="#000" opacity=".08"/>`
      )
    })
    .replace(CIRCLE, (m, cxs: string, cys: string, rs: string, fill: string) => {
      const [cx, cy, r] = [+cxs, +cys, +rs]
      if (r < 5 || FLAT.has(fill)) return m
      return (
        m +
        `<circle cx="${cx + r * 0.15}" cy="${cy + r * 0.15}" r="${(r * 0.85).toFixed(1)}" fill="none" stroke="#000" stroke-width="${(r * 0.3).toFixed(1)}" opacity=".1" stroke-dasharray="${(r * 1.6).toFixed(1)} ${(r * 4).toFixed(1)}" transform="rotate(10 ${cx} ${cy})"/>` +
        `<circle cx="${(cx - r * 0.35).toFixed(1)}" cy="${(cy - r * 0.38).toFixed(1)}" r="${(r * 0.26).toFixed(1)}" fill="#fff" opacity=".5"/>`
      )
    })
}
const MINI_DEF = `<defs><g id="cl">${creature({})}</g></defs>`

function scene(mood: Mood): string {
  switch (mood) {
    case 'sleep':
      return (
        SHADOW +
        `<g class="breathe">${creature({ eyes: EYES.closed })}` +
        `<g class="snot"><circle cx="108" cy="88" r="6" fill="#bfe6ff" opacity=".55" stroke="#8ccdf5" stroke-width="1"/><circle cx="106" cy="86" r="1.6" fill="#fff"/></g></g>` +
        `<text x="140" y="48" class="z">z</text><text x="146" y="44" class="z z2">Z</text><text x="152" y="40" class="z z3">z</text>` +
        // Lo que sueña, en una nube.
        (wear.dream
          ? `<circle cx="132" cy="44" r="2.5" fill="#fff" stroke="#bbb"/><circle cx="160" cy="36" r="4" fill="#fff" stroke="#bbb"/>` +
            `<ellipse cx="184" cy="18" rx="20" ry="14" fill="#fff" stroke="#bbb"/>` +
            `<text x="184" y="24" text-anchor="middle" font-size="16">${wear.dream}</text>`
          : '')
      )
    case 'wait':
      return SHADOW + `<g class="bob">${creature({ armR: 'wave' })}</g>`
    case 'think': {
      // Cuanto más esfuerzo de razonamiento, más grande el bocadillo y más humo.
      const k = wear.effort
      const smoke =
        k >= 1.2
          ? [0, 1, 2]
              .map(i => `<circle cx="${88 + i * 12}" cy="44" r="${(4 + k * 2).toFixed(1)}" fill="#bbb" class="smoke p${i + 1}"/>`)
              .join('')
          : ''
      return (
        SHADOW +
        smoke +
        `<g transform="translate(160 40) scale(${k.toFixed(2)}) translate(-160 -40)"><g class="floaty">` +
        `<circle cx="148" cy="42" r="3" fill="#fff" stroke="#bbb"/><circle cx="158" cy="33" r="5" fill="#fff" stroke="#bbb"/>` +
        `<path d="M162,26 a8,8 0 0 1 8,-12 a10,10 0 0 1 16,-3 a9,9 0 0 1 15,5 a8,8 0 0 1 2,14 a9,9 0 0 1 -14,6 a10,10 0 0 1 -16,0 a8,8 0 0 1 -11,-10 z" fill="#fff" stroke="#bbb" stroke-width="1.2"/>` +
        `<path d="M170,13 a10,10 0 0 1 12,-3" fill="none" stroke="#e8eef5" stroke-width="2.5" stroke-linecap="round"/>` +
        `<circle cx="172" cy="19" r="3" fill="#888" class="d1"/><circle cx="182" cy="19" r="3" fill="#888" class="d2"/><circle cx="192" cy="19" r="3" fill="#888" class="d3"/></g></g>` +
        `<g class="bob">${creature({ eyes: look(3, -3) })}</g>`
      )
    }
    case 'emoji':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: EYES.happy, armsUp: true })}</g>` +
        `<text x="100" y="40" text-anchor="middle" font-size="44" class="big">${wear.big.replace(/[<>&"]/g, '')}</text>`
      )
    case 'dice': {
      const PIPS: Record<number, [number, number][]> = {
        1: [[0, 0]],
        2: [[-1, -1], [1, 1]],
        3: [[-1, -1], [0, 0], [1, 1]],
        4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
        5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
        6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
      }
      const face = (x: number, n: number) =>
        `<g class="roll2"><rect x="${x}" y="88" width="26" height="26" rx="4" fill="#fff" stroke="#333" stroke-width="2"/>` +
        (PIPS[n] ?? []).map(([dx, dy]) => `<circle cx="${x + 13 + dx * 7}" cy="${101 + dy * 7}" r="2.6" fill="#333"/>`).join('') +
        `</g>`
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: look(5, 4), armR: 'tapR' })}</g>` +
        face(150, wear.dice[0] ?? 1) +
        face(180, wear.dice[1] ?? 1)
      )
    }
    case 'coin':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: look(4, -6), armR: 'tapR' })}</g>` +
        `<g class="flipcoin"><circle cx="170" cy="96" r="14" fill="#FFC83D" stroke="#c99a1a" stroke-width="3"/>` +
        `<circle cx="170" cy="96" r="10" fill="none" stroke="#e8b42a" stroke-width="1.5" stroke-dasharray="2 2"/>` +
        `<path d="M160,90 A11,11 0 0 1 166,85" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>` +
        `<text x="170" y="101" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="12" fill="#8a6a10">${wear.coin === 'cara' ? '☺' : '✕'}</text></g>`
      )
    case 'guess':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: look(0, -4) })}</g>` +
        `<ellipse cx="172" cy="26" rx="26" ry="16" fill="#fff" stroke="#bbb"/><circle cx="150" cy="44" r="4" fill="#fff" stroke="#bbb"/>` +
        `<text x="172" y="33" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="18" fill="#5b9bd5">?</text>`
      )
    case 'wakeup':
      return (
        SHADOW +
        `<g class="jump">${creature({ eyes: EYES.wide, armsUp: true, hat: false })}` +
        `<polygon points="70,50 74,36 80,50" fill="${OR}"/><polygon points="90,50 96,32 102,50" fill="${OR}"/><polygon points="112,50 120,38 124,50" fill="${OR}"/>` +
        `<rect x="88" y="74" width="3" height="3" fill="#e8d27a"/><rect x="124" y="74" width="3" height="3" fill="#e8d27a"/></g>` +
        `<text x="150" y="40" class="bang">!</text>`
      )
    case 'money':
      return (
        SHADOW +
        `<g class="shake">${creature({ eyes: EYES.wide, armsUp: true, armL: 'hands', armR: 'hands' })}</g>` +
        [0, 1, 2]
          .map(
            i =>
              `<g class="bill" style="animation-delay:${(i * 0.5).toFixed(1)}s"><rect x="${130 + i * 10}" y="${70 - i * 8}" width="22" height="12" fill="#7cc576" stroke="#3a7a3a"/>` +
              `<text x="${141 + i * 10}" y="${80 - i * 8}" text-anchor="middle" font-size="9" fill="#2a5a2a">$</text></g>`,
          )
          .join('')
      )
    case 'friends': {
      // Amigos de colores: la misma mascota en pequeño, teñida con currentColor.
      const friend = creature({ eyes: EYES.happy, hat: false }).split(OR).join('currentColor')
      const pals = [
        ['#22c7e0', 8],
        ['#d63ce6', 38],
        ['#4caf50', 152],
        ['#FFC83D', 182],
      ] as const
      return (
        `<text x="22" y="30" class="note" font-size="14">🎉</text><text x="176" y="26" class="note n2" font-size="14">🎉</text>` +
        SHADOW +
        `<g class="jump">${creature({ eyes: EYES.happy, armsUp: true })}</g>` +
        pals
          .map(
            ([c, x], i) =>
              `<g class="pal" style="color:${c};animation-delay:${(i * 0.15).toFixed(2)}s"><g transform="translate(${x - 14} 86) scale(.32)">${friend}</g></g>`,
          )
          .join('')
      )
    }
    case 'hammer':
      return (
        SHADOW +
        `<rect x="170" y="80" width="34" height="9" fill="#8B5A2B"/><rect x="172" y="83" width="12" height="1" fill="#5b3a1a" opacity=".6"/><rect x="188" y="86" width="13" height="1" fill="#5b3a1a" opacity=".6"/>` +
        `<rect x="168" y="89" width="38" height="3" fill="#000" opacity=".15"/>` +
        `<rect x="185" y="68" width="3" height="12" fill="#9aa0a6"/><rect x="185" y="68" width="1" height="12" fill="#fff" opacity=".6"/><rect x="182" y="66" width="9" height="3" fill="#7a8088"/>` +
        `<ellipse cx="186" cy="66" rx="10" ry="4" fill="none" stroke="#FFC83D" stroke-width="2" class="ring"/>` +
        `<g class="spark" stroke="#FFC83D" stroke-width="3" stroke-linecap="round"><line x1="186" y1="62" x2="186" y2="52"/><line x1="192" y1="64" x2="200" y2="57"/><line x1="180" y1="64" x2="172" y2="57"/></g>` +
        `<g class="spark" stroke="#fff" stroke-width="1.5"><line x1="186" y1="60" x2="186" y2="55"/></g>` +
        `<rect x="178" y="76" width="3" height="3" fill="#c8a06a" class="chip" style="--dx:-12px"/><rect x="192" y="76" width="3" height="2" fill="#c8a06a" class="chip" style="--dx:12px"/>` +
        `<g class="thud">${creature({ eyes: look(4, 2) })}</g>` +
        `<g class="hammer"><rect x="148" y="38" width="5" height="36" fill="#8B5A2B"/><rect x="149" y="40" width="1" height="32" fill="#c8a06a" opacity=".7"/>` +
        `<rect x="147" y="62" width="7" height="12" fill="#5b3a1a"/><rect x="147" y="64" width="7" height="1" fill="#8B5A2B"/><rect x="147" y="68" width="7" height="1" fill="#8B5A2B"/>` +
        `<rect x="138" y="28" width="26" height="12" fill="#9aa0a6"/><rect x="138" y="28" width="26" height="3" fill="#c4c8cc"/><rect x="164" y="30" width="4" height="8" fill="#7a8088"/></g>`
      )
    case 'search':
      return (
        SHADOW +
        creature({ eyes: `<g class="eyescan">${EYES.open}</g>` }) +
        `<g class="scan"><line x1="111" y1="79" x2="126" y2="94" stroke="#6b4a2b" stroke-width="6" stroke-linecap="round"/>` +
        `<line x1="113" y1="80" x2="124" y2="91" stroke="#a0724a" stroke-width="2" stroke-linecap="round"/>` +
        `<line x1="110" y1="78" x2="114" y2="82" stroke="#333" stroke-width="7"/>` +
        `<circle cx="100" cy="68" r="15" fill="rgba(170,215,255,.35)" stroke="#555" stroke-width="4"/>` +
        `<circle cx="100" cy="68" r="17" fill="none" stroke="#888" stroke-width="1"/>` +
        `<path d="M91,62 A11,11 0 0 1 99,57" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>` +
        `<circle cx="106" cy="74" r="1.5" fill="#fff" opacity=".6"/></g>`
      )
    case 'type':
      return (
        SHADOW +
        creature({ eyes: look(0, 4), armL: 'tapL', armR: 'tapR' }) +
        `<rect x="72" y="82" width="56" height="22" fill="#2b2b2b"/><rect x="74" y="84" width="52" height="18" fill="#12261a"/>` +
        `<rect x="74" y="84" width="52" height="18" fill="#6fdc8c" opacity=".12" class="glow"/>` +
        `<rect x="77" y="87" width="8" height="3" fill="#d63ce6"/><rect x="87" y="87" width="14" height="3" fill="#6fdc8c"/>` +
        `<rect x="81" y="93" width="10" height="3" fill="#5b9bd5"/><rect x="93" y="93" width="18" height="3" fill="#FFC83D"/>` +
        `<rect x="77" y="99" width="5" height="3" fill="#6fdc8c" class="cursor"/>` +
        `<polygon points="116,84 126,84 126,92" fill="#fff" opacity=".08"/>` +
        `<rect x="64" y="104" width="72" height="5" fill="#9aa0a6"/><rect x="64" y="104" width="72" height="1" fill="#fff" opacity=".5"/>` +
        `<rect x="68" y="106" width="64" height="1" fill="#6b7076" stroke-dasharray="3 1"/><rect x="92" y="107" width="16" height="2" fill="#7a8088"/>` +
        `<rect x="64" y="109" width="72" height="2" fill="#000" opacity=".2"/>`
      )
    case 'web':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: look(5, -2) })}</g>` +
        `<rect x="176" y="76" width="4" height="30" fill="#8B5A2B"/><ellipse cx="178" cy="108" rx="14" ry="4" fill="#6b4a2b"/><ellipse cx="178" cy="107" rx="12" ry="2.5" fill="#8B5A2B"/>` +
        `<path d="M156,58 A22,22 0 0 0 200,58" fill="none" stroke="#c8a06a" stroke-width="3"/>` +
        `<circle cx="178" cy="58" r="21" fill="#5b9bd5" opacity=".18" class="glow"/>` +
        `<circle cx="178" cy="58" r="17" fill="#4a8ad0" stroke="#2d5f99" stroke-width="1.5"/>` +
        `<path d="M166,48 l6,-3 l5,2 l2,5 l-4,4 l-6,-1 z" fill="#7cc576"/><path d="M180,60 l8,-2 l4,4 l-2,7 l-6,2 l-4,-5 z" fill="#7cc576"/><path d="M170,64 l4,1 l1,4 l-3,1 z" fill="#7cc576"/>` +
        `<line x1="161" y1="58" x2="195" y2="58" stroke="#fff" stroke-width="1" opacity=".7"/>` +
        `<ellipse cx="178" cy="58" rx="8" ry="17" fill="none" stroke="#fff" stroke-width="1.5" opacity=".8" class="meridian"/>` +
        `<path d="M166,50 A14,14 0 0 1 176,43" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55"/>` +
        `<path d="M195,58 A17,17 0 0 1 178,75 A17,17 0 0 0 192,64 Z" fill="#000" opacity=".15"/>`
      )
    case 'agent':
      return (
        MINI_DEF +
        SHADOW +
        `<g class="bob">${creature({ eyes: look(0, -2) })}</g>` +
        `<g class="mini1"><use href="#cl" transform="translate(-10,100) scale(.3)"/></g>` +
        `<g class="mini2"><use href="#cl" transform="translate(150,100) scale(.3)"/></g>`
      )
    case 'party': {
      const colors = ['#FFC83D', '#5b9bd5', '#7cc576', '#e86a92', '#b28cf0', '#22c7e0']
      const conf = [18, 44, 70, 130, 156, 182, 30, 168, 8, 58, 142, 194, 86, 116]
        .map((x, i) => {
          const c = colors[i % colors.length]
          const st = `class="conf2" style="animation-delay:${((i * 0.29) % 2.1).toFixed(2)}s;animation-duration:${(1.8 + (i % 3) * 0.3).toFixed(1)}s"`
          return i % 3 === 0
            ? `<circle cx="${x}" cy="0" r="2.5" fill="${c}" ${st}/>`
            : i % 3 === 1
              ? `<rect x="${x}" y="0" width="5" height="8" fill="${c}" ${st}/>`
              : `<path d="M${x},0 q3,3 0,6 q-3,3 0,6" fill="none" stroke="${c}" stroke-width="2" ${st}/>`
        })
        .join('')
      // Serpentinas colgando de arriba.
      const streamers =
        `<path d="M10,0 q8,10 0,20 q-8,10 0,20" fill="none" stroke="#e86a92" stroke-width="3" class="stream"/>` +
        `<path d="M190,0 q-8,10 0,20 q8,10 0,20" fill="none" stroke="#5b9bd5" stroke-width="3" class="stream" style="animation-delay:.6s"/>`
      return SHADOW + streamers + conf + `<g class="jump">${creature({ eyes: EYES.happy, armsUp: true })}</g>`
    }
    case 'dizzy':
      return (
        SHADOW +
        `<g class="shake">${creature({ eyes: EYES.cross })}</g>` +
        `<ellipse cx="100" cy="38" rx="26" ry="7" fill="none" stroke="#FFC83D" stroke-width="1" stroke-dasharray="2 3" opacity=".6"/>` +
        `<g class="orbit">` +
        [[80, 38, 5], [120, 38, 5], [100, 30, 3.5]]
          .map(
            ([x, y, r]) =>
              `<polygon points="${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `${(x + Math.sin((i * Math.PI) / 5) * (i % 2 ? r * 0.45 : r)).toFixed(1)},${(y - Math.cos((i * Math.PI) / 5) * (i % 2 ? r * 0.45 : r)).toFixed(1)}`).join(' ')}" fill="#FFC83D" stroke="#e0a020" stroke-width=".8"/>`,
          )
          .join('') +
        `</g>`
      )
    case 'write':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: look(4, 4), armR: 'tapR' })}</g>` +
        `<rect x="139" y="83" width="58" height="36" fill="#000" opacity=".12"/>` +
        `<rect x="136" y="80" width="58" height="36" fill="#fafafa" stroke="#d0d0d0"/>` +
        `<line x1="140" y1="80" x2="140" y2="116" stroke="#f0a0a0" stroke-width="1"/>` +
        `<polygon points="184,80 194,80 194,90" fill="#e6e6e6"/><polygon points="184,80 194,90 184,90" fill="#fff" stroke="#d0d0d0" stroke-width=".8"/>` +
        `<rect x="142" y="88" width="44" height="3" fill="#9aa5b1" class="ln"/>` +
        `<rect x="142" y="96" width="44" height="3" fill="#9aa5b1" class="ln l2"/>` +
        `<rect x="142" y="104" width="30" height="3" fill="#9aa5b1" class="ln l3"/>` +
        `<g class="pen"><polygon points="143,88 149,70 154,72 147,90" fill="#FFC83D"/>` +
        `<polygon points="143,88 147,90 143,93" fill="#333"/><polygon points="149,70 154,72 155,68 150,66" fill="#e86a92"/></g>`
      )
    case 'axe':
      return (
        SHADOW +
        `<g class="key"><rect x="160" y="86" width="44" height="26" fill="#e3e6ea" stroke="#9aa0a6"/>` +
        `<rect x="160" y="108" width="44" height="4" fill="#b9bec4"/>` +
        `<text x="182" y="104" text-anchor="middle" font-family="sans-serif" font-size="9" font-weight="bold" fill="#555">ENTER ⏎</text></g>` +
        `<g class="boom" stroke="#FFC83D" stroke-width="3" stroke-linecap="round"><line x1="172" y1="80" x2="164" y2="72"/><line x1="182" y1="76" x2="182" y2="66"/><line x1="192" y1="80" x2="200" y2="72"/>` +
        `<line x1="160" y1="86" x2="152" y2="84" stroke="#fff" stroke-width="2"/><line x1="204" y1="86" x2="212" y2="84" stroke="#fff" stroke-width="2"/></g>` +
        `<ellipse cx="182" cy="86" rx="14" ry="5" fill="none" stroke="#FFC83D" stroke-width="2" class="ring" style="animation-duration:1.4s"/>` +
        `<g class="bob">${creature({ eyes: look(4, 0), armR: 'throw' })}</g>` +
        `<g class="fly"><g class="spinaxe"><rect x="138" y="46" width="4" height="26" fill="#8B5A2B"/>` +
        `<polygon points="142,46 155,42 157,55 142,53" fill="#b8bec4"/><polygon points="155,42 157,55 159,48" fill="#e6eaee"/></g></g>`
      )
    case 'test':
    case 'testok':
    case 'testfail': {
      const liquid = mood === 'testfail' ? '#e5484d' : '#8be08b'
      const flask =
        `<ellipse cx="169" cy="114" rx="22" ry="3" fill="#000" opacity=".12"/>` +
        `<rect x="164" y="64" width="10" height="18" fill="#dff1fb" stroke="#8890aa"/><rect x="161" y="61" width="16" height="4" rx="1" fill="#c8d0e0" stroke="#8890aa"/>` +
        `<polygon points="164,82 174,82 188,112 150,112" fill="#dff1fb" stroke="#8890aa"/>` +
        `<polygon points="157,97 181,97 188,112 150,112" fill="${liquid}"/>` +
        `<polygon points="157,97 181,97 182,100 156,100" fill="#fff" opacity=".35"/>` +
        `<polygon points="170,100 183,100 188,112 176,112" fill="#000" opacity=".1"/>` +
        `<line x1="166" y1="68" x2="166" y2="84" stroke="#fff" stroke-width="2" opacity=".8"/><line x1="163" y1="87" x2="155" y2="105" stroke="#fff" stroke-width="2.5" opacity=".7" stroke-linecap="round"/>` +
        `<line x1="176" y1="90" x2="180" y2="90" stroke="#8890aa"/><line x1="178" y1="96" x2="182" y2="96" stroke="#8890aa"/>`
      const bubbles =
        `<circle cx="164" cy="100" r="3" fill="#fff" class="bub"/><circle cx="172" cy="104" r="2" fill="#fff" class="bub b2"/><circle cx="168" cy="96" r="2.5" fill="#fff" class="bub b3"/>`
      const smoke = (c: string, r: number) =>
        [0, 1, 2, 3]
          .map(i => `<circle cx="${160 + (i % 2) * 14}" cy="58" r="${r}" fill="${c}" class="puff p${i + 1}"/>`)
          .join('')
      if (mood === 'test')
        return SHADOW + `<g class="bob">${creature({ eyes: look(4, 2) })}</g>` + flask + bubbles
      if (mood === 'testok')
        return SHADOW + smoke('#8be08b', 9) + `<g class="jump">${creature({ eyes: EYES.happy })}</g>` + flask
      return (
        SHADOW +
        smoke('#2b2b2b', 13) +
        `<g class="shake">${creature({ eyes: EYES.wide })}` +
        `<rect x="70" y="86" width="10" height="6" fill="#333" opacity=".7"/><rect x="118" y="54" width="12" height="6" fill="#333" opacity=".7"/></g>` +
        `<g class="flash">${flask}</g>`
      )
    }
    case 'git':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: look(4, -4), armsUp: true })}</g>` +
        `<g class="launch"><rect x="152" y="84" width="40" height="28" fill="#c8a06a" stroke="#8B5A2B"/>` +
        `<rect x="152" y="94" width="40" height="5" fill="#e8d2a6"/><text x="172" y="110" text-anchor="middle" font-size="8" font-family="monospace" fill="#5b3a1a">git</text></g>`
      )
    case 'paint':
      return (
        SHADOW +
        `<line x1="160" y1="60" x2="152" y2="118" stroke="#8B5A2B" stroke-width="4"/><line x1="192" y1="60" x2="200" y2="118" stroke="#8B5A2B" stroke-width="4"/>` +
        `<rect x="150" y="30" width="54" height="50" fill="#fff" stroke="#8B5A2B" stroke-width="3"/>` +
        `<rect x="156" y="40" width="40" height="5" fill="#e86a92" class="stroke"/>` +
        `<rect x="156" y="52" width="34" height="5" fill="#5b9bd5" class="stroke l2"/>` +
        `<rect x="156" y="64" width="26" height="5" fill="#FFC83D" class="stroke l3"/>` +
        `<g class="bob">${creature({ eyes: look(5, -3), armR: 'tapR' })}</g>` +
        `<g class="brush"><line x1="150" y1="72" x2="160" y2="52" stroke="#8B5A2B" stroke-width="3"/><rect x="158" y="46" width="5" height="7" fill="#e86a92"/></g>`
      )
    case 'detective':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: `<g class="eyescan">${EYES.open}</g>`, hat: false })}` +
        `<polygon points="66,52 134,52 124,30 76,30" fill="#8a6d3b"/><rect x="58" y="48" width="84" height="6" fill="#6e5530"/><rect x="76" y="38" width="48" height="4" fill="#5a4426"/></g>` +
        `<g class="run"><rect x="94" y="122" width="14" height="9" fill="#2b2b2b"/><rect x="106" y="124" width="5" height="5" fill="#2b2b2b"/>` +
        `<g class="legs2"><rect x="95" y="131" width="2" height="3" fill="#2b2b2b"/><rect x="101" y="131" width="2" height="3" fill="#2b2b2b"/></g></g>`
      )
    case 'install':
      return (
        SHADOW +
        `<rect x="6" y="96" width="30" height="22" fill="#c8a06a" stroke="#8B5A2B"/><rect x="10" y="76" width="22" height="20" fill="#d9b680" stroke="#8B5A2B"/>` +
        `<g class="bob">${creature({ eyes: look(4, -4), armsUp: true })}</g>` +
        `<g class="boxfall"><rect x="164" y="94" width="28" height="22" fill="#c8a06a" stroke="#8B5A2B"/><rect x="176" y="94" width="4" height="22" fill="#e8d2a6"/></g>`
      )
    case 'oops':
      return (
        SHADOW +
        `<circle cx="60" cy="118" r="6" fill="#ccc" class="dust"/><circle cx="140" cy="118" r="5" fill="#ccc" class="dust p2"/>` +
        `<g class="fallen">${creature({ eyes: EYES.wide, armsUp: true })}</g>` +
        `<text x="150" y="40" font-family="sans-serif" font-weight="bold" font-size="14" fill="#e5484d">¡Uy!</text>`
      )
    case 'deflate':
      return (
        SHADOW +
        `<g class="squish">${creature({ eyes: EYES.closed })}</g>` +
        `<text x="146" y="60" class="pff">pfff</text><text x="150" y="70" class="pff n2">fff…</text>`
      )
    case 'hammock':
      return (
        `<rect x="14" y="30" width="6" height="92" fill="#8B5A2B"/><rect x="190" y="30" width="6" height="92" fill="#8B5A2B"/>` +
        `<g class="hammock"><line x1="20" y1="40" x2="40" y2="70" stroke="#c8a06a" stroke-width="2"/><line x1="190" y1="40" x2="170" y2="70" stroke="#c8a06a" stroke-width="2"/>` +
        `<g transform="translate(105 64) rotate(-6) scale(.6) translate(-100 -84)">${creature({ eyes: wear.asleep ? EYES.closed : EYES.happy })}</g>` +
        `<path d="M36,70 Q105,124 174,70 Q105,106 36,70 Z" fill="#e86a92" stroke="#b54a6f"/>` +
        `<path d="M60,82 Q105,112 150,82" fill="none" stroke="#fff" stroke-width="3" opacity=".6"/></g>` +
        (wear.asleep
          ? `<text x="140" y="40" class="z">z</text><text x="146" y="34" class="z z2">Z</text><text x="152" y="28" class="z z3">z</text>`
          : '')
      )
    case 'papers': {
      // Cuantos más archivos seguidos, más alta la montaña.
      const rows = Math.min(Math.max((wear.pile - 4) * 2, 2), 7)
      let pile = ''
      for (let i = 0; i < rows; i++) {
        const y = 112 - i * 9
        pile +=
          `<rect x="${48 + (i % 2) * 6}" y="${y}" width="${104 - (i % 2) * 6}" height="8" fill="#fafafa" stroke="#c8c8c8"/>` +
          `<rect x="${58 + (i % 2) * 6}" y="${y + 3}" width="40" height="2" fill="#b9c2cc"/>`
      }
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: look(0, -4) })}</g>` +
        pile +
        `<g class="paper"><rect x="150" y="${104 - rows * 9}" width="30" height="8" fill="#fafafa" stroke="#c8c8c8"/></g>`
      )
    }
    case 'confused':
      return (
        SHADOW +
        `<text x="150" y="40" class="qm">¿?</text>` +
        `<g class="bob">${creature({ eyes: look(0, -3) })}` +
        `<g class="scratch"><rect x="134" y="38" width="14" height="14" fill="${OR}"/></g></g>`
      )
    case 'plan': {
      const row = (y: number, k: string) =>
        `<rect x="158" y="${y}" width="9" height="9" fill="#fff" stroke="#888"/>` +
        `<text x="157" y="${y + 9}" font-size="12" font-weight="bold" fill="#3a9d4a" class="tick ${k}">✓</text>` +
        `<rect x="171" y="${y + 3}" width="20" height="3" fill="#9aa5b1"/>`
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: look(4, 3) })}</g>` +
        `<rect x="150" y="48" width="48" height="66" fill="#a8743f"/><rect x="154" y="54" width="40" height="56" fill="#fafafa"/>` +
        `<rect x="164" y="44" width="20" height="8" fill="#9aa0a6"/>` +
        row(60, '') + row(76, 'k2') + row(92, 'k3')
      )
    }
    case 'hourglass':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: look(4, 0), armR: 'tapR' })}</g>` +
        `<g class="flip"><rect x="158" y="56" width="28" height="4" fill="#8B5A2B"/><rect x="158" y="108" width="28" height="4" fill="#8B5A2B"/>` +
        `<polygon points="161,60 183,60 172,84" fill="#dff1fb" stroke="#8890aa"/><polygon points="161,108 183,108 172,84" fill="#dff1fb" stroke="#8890aa"/>` +
        `<polygon points="165,62 179,62 172,78" fill="#e8c36a" class="sand"/><polygon points="164,108 180,108 172,98" fill="#e8c36a"/>` +
        `<rect x="171" y="84" width="2" height="16" fill="#e8c36a" class="cursor"/></g>`
      )
    case 'please':
      return (
        SHADOW +
        `<g class="tilt">${creature({ eyes: EYES.puppy, armsUp: true })}</g>` +
        `<g class="sign"><rect x="148" y="20" width="4" height="40" fill="#8B5A2B"/><rect x="122" y="6" width="58" height="22" fill="#fff" stroke="#8B5A2B" stroke-width="2"/>` +
        `<text x="151" y="21" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="11" fill="#333">¿puedo?</text></g>`
      )
    case 'sorry':
      return (
        SHADOW +
        `<g class="shrink">${creature({ eyes: EYES.puppy })}<g class="sweat"><rect x="140" y="56" width="5" height="8" fill="#7cc4f0"/></g></g>` +
        `<text x="150" y="44" font-family="sans-serif" font-size="11" fill="#8a8fa0">perdón…</text>`
      )
    case 'laugh':
      return (
        `<text x="20" y="40" class="ja">JA</text><text x="160" y="34" class="ja z2">JA</text><text x="150" y="60" class="ja z3">JA</text>` +
        `<g class="roll">${creature({ eyes: EYES.happy, hat: false })}</g>`
      )
    case 'hello':
      return (
        SHADOW +
        `<ellipse cx="172" cy="30" rx="26" ry="13" fill="#fff" stroke="#bbb"/><polygon points="156,38 150,48 164,40" fill="#fff" stroke="#bbb"/>` +
        `<text x="172" y="35" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="12" fill="#333">¡Hola!</text>` +
        `<g class="bob">${creature({ eyes: EYES.happy, armsUp: true, armL: 'wave2', armR: 'wave' })}</g>`
      )
    case 'bedtime':
      return (
        SHADOW +
        `<rect x="174" y="58" width="4" height="58" fill="#6b6b6b"/><rect x="164" y="112" width="24" height="5" fill="#6b6b6b"/>` +
        `<polygon points="162,40 190,40 184,58 168,58" fill="#f2d98d"/>` +
        `<g class="lamp"><circle cx="176" cy="62" r="18" fill="#ffe9a8" opacity=".5"/><circle cx="176" cy="60" r="5" fill="#fff6c8"/></g>` +
        `<g class="bob">${creature({ eyes: `<g class="closing">${EYES.open}</g>` })}</g>`
      )
    case 'bored': {
      const other = boredScene(wear.bored)
      if (other) return other
      if (wear.bored === 'dj')
        // Modo DJ (solo de noche): platos, luces neón cian y magenta, y cascos.
        return (
          `<polygon points="100,0 40,120 80,120" fill="#22c7e0" class="beamA"/><polygon points="100,0 120,120 160,120" fill="#d63ce6" class="beamB"/>` +
          SHADOW +
          `<g class="groove">${creature({ eyes: GLASSES, armL: 'tapL', armR: 'tapR' })}${HEADPHONES}</g>` +
          `<rect x="56" y="92" width="88" height="24" fill="#1a1a1a"/><rect x="56" y="92" width="88" height="3" fill="#d63ce6"/>` +
          `<g class="disc"><circle cx="78" cy="102" r="8" fill="#333"/><rect x="77" y="94" width="2" height="6" fill="#22c7e0"/></g>` +
          `<g class="disc"><circle cx="122" cy="102" r="8" fill="#333"/><rect x="121" y="94" width="2" height="6" fill="#d63ce6"/></g>`
        )
      if (wear.bored === 'gum')
        return (
          SHADOW +
          `<g class="bob">${creature({ eyes: look(0, -2) })}</g>` +
          `<circle cx="100" cy="92" r="10" fill="#ff8fc6" stroke="#e86a92" class="gum"/>`
        )
      if (wear.bored === 'book')
        return (
          SHADOW +
          `<g class="bob">${creature({ eyes: look(0, 5) })}</g>` +
          `<rect x="72" y="84" width="56" height="28" fill="#4a7a9b"/><rect x="76" y="86" width="23" height="24" fill="#fafafa"/><rect x="101" y="86" width="23" height="24" fill="#fafafa"/>` +
          `<g class="page"><rect x="101" y="86" width="23" height="24" fill="#f0f0f0" stroke="#ccc"/></g>` +
          `<rect x="80" y="92" width="15" height="2" fill="#bbb"/><rect x="80" y="98" width="15" height="2" fill="#bbb"/>`
        )
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: look(4, 4) })}</g>` +
        `<g class="yoyo"><line x1="150" y1="74" x2="150" y2="80" stroke="#555"/><circle cx="150" cy="84" r="6" fill="#e5484d"/><circle cx="150" cy="84" r="2" fill="#fff"/></g>` +
        `<line x1="150" y1="72" x2="150" y2="78" stroke="#555"/>`
      )
    }
    case 'travel': {
      const suitcase =
        `<rect x="150" y="80" width="30" height="22" fill="#8a5a3b" stroke="#5b3a1a"/><rect x="160" y="74" width="10" height="6" fill="none" stroke="#5b3a1a" stroke-width="2"/>` +
        `<rect x="150" y="89" width="30" height="3" fill="#c8a06a"/>`
      return (
        `<g class="leave">${SHADOW}<g class="bob">${creature({ eyes: look(5, 0), armR: 'tapR' })}</g>${suitcase}</g>` +
        `<g class="later"><rect x="70" y="60" width="4" height="56" fill="#8B5A2B"/><rect x="40" y="40" width="96" height="26" fill="#fff" stroke="#8B5A2B" stroke-width="2"/>` +
        `<text x="88" y="58" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="11" fill="#333">Vuelvo enseguida</text></g>`
      )
    }
    case 'back':
      return (
        SHADOW +
        `<g class="jump">${creature({ eyes: EYES.happy, armsUp: true })}</g>` +
        `<rect x="152" y="94" width="30" height="22" fill="#8a5a3b" stroke="#5b3a1a"/><rect x="152" y="103" width="30" height="3" fill="#c8a06a"/>` +
        `<rect x="156" y="97" width="10" height="6" fill="#e86a92"/><rect x="168" y="108" width="9" height="5" fill="#5b9bd5"/>` +
        `<text x="160" y="80" class="note" fill="#FFC83D">★</text><text x="174" y="72" class="note n2" fill="#FFC83D">★</text>`
      )
    case 'vault':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: MASK })}</g>` +
        `<rect x="156" y="62" width="42" height="46" fill="#7a7f87" stroke="#555" stroke-width="2"/>` +
        `<rect x="162" y="68" width="30" height="34" fill="#FFC83D" opacity=".8"/>` +
        `<g class="door"><rect x="158" y="64" width="38" height="42" fill="#9aa0a6" stroke="#555"/>` +
        `<circle cx="176" cy="84" r="8" fill="#ccc" stroke="#555"/><g class="dial"><rect x="175" y="77" width="2" height="7" fill="#333"/></g></g>`
      )
    case 'rocket':
      return (
        SHADOW +
        `<circle cx="172" cy="118" r="7" fill="#ccc" class="puff p1"/><circle cx="184" cy="118" r="6" fill="#ccc" class="puff p3"/>` +
        `<g class="bob">${creature({ eyes: look(4, -5), armsUp: true })}</g>` +
        [0, 1, 2].map(i => `<circle cx="${174 + i * 4}" cy="116" r="${5 + i}" fill="#ddd" class="trail" style="animation-delay:${(i * 0.15).toFixed(2)}s"/>`).join('') +
        `<g class="launch"><polygon points="178,60 168,76 168,104 188,104 188,76" fill="#eee" stroke="#999"/>` +
        `<polygon points="178,60 172,70 184,70" fill="#e5484d"/>` +
        `<polygon points="182,76 188,76 188,104 182,104" fill="#000" opacity=".1"/><rect x="170" y="76" width="2" height="26" fill="#fff"/>` +
        `<rect x="168" y="98" width="20" height="3" fill="#bbb"/>` +
        `<circle cx="178" cy="82" r="5" fill="#5b9bd5" stroke="#999"/><circle cx="176.5" cy="80.5" r="1.6" fill="#fff" opacity=".8"/>` +
        `<polygon points="168,92 160,106 168,104" fill="#e5484d"/><polygon points="188,92 196,106 188,104" fill="#e5484d"/><polygon points="176,96 180,96 180,106 176,106" fill="#c0392b"/>` +
        `<g class="flame2"><polygon points="169,104 187,104 178,128" fill="#ff7a1a" opacity=".7"/></g>` +
        `<g class="flame"><polygon points="170,104 186,104 178,122" fill="#FFC83D"/><polygon points="174,104 182,104 178,114" fill="#fff6c8"/></g></g>`
      )
    case 'sweep':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: look(4, 4) })}</g>` +
        `<g class="sweepb"><rect x="146" y="58" width="4" height="50" fill="#8B5A2B"/><polygon points="140,104 156,104 162,120 134,120" fill="#e8c36a"/></g>` +
        `<text x="128" y="118" class="twinkle" font-size="12" fill="#FFC83D">✦</text><text x="170" y="112" class="twinkle k2" font-size="10" fill="#FFC83D">✦</text><text x="150" y="96" class="twinkle k3" font-size="9" fill="#FFC83D">✦</text>`
      )
    case 'heavy':
      return (
        SHADOW +
        `<g class="strain">${creature({ eyes: EYES.closed, armsUp: true })}` +
        `<rect x="40" y="4" width="120" height="42" fill="#fafafa" stroke="#999" stroke-width="2"/>` +
        `<rect x="48" y="12" width="70" height="4" fill="#b9c2cc"/><rect x="48" y="21" width="96" height="4" fill="#b9c2cc"/><rect x="48" y="30" width="84" height="4" fill="#b9c2cc"/>` +
        `<g class="sweat"><rect x="144" y="58" width="5" height="8" fill="#7cc4f0"/></g></g>`
      )
    case 'cinema':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: GLASSES_3D, armL: 'tapL' })}</g>` +
        `<polygon points="22,76 46,76 42,108 26,108" fill="#fff"/><rect x="26" y="76" width="4" height="32" fill="#e5484d"/><rect x="34" y="76" width="4" height="32" fill="#e5484d"/>` +
        `<circle cx="28" cy="74" r="4" fill="#fff3c4"/><circle cx="36" cy="72" r="4" fill="#fff3c4"/><circle cx="42" cy="75" r="4" fill="#fff3c4"/>` +
        `<circle cx="32" cy="70" r="3" fill="#fff3c4" class="kernel"/><circle cx="40" cy="70" r="3" fill="#fff3c4" class="kernel b2"/>`
      )
    case 'eat':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: EYES.happy, armR: 'tapR' })}</g>` +
        `<ellipse cx="100" cy="88" rx="6" ry="4" fill="#5a1f1f" class="chew"/>` +
        `<circle cx="132" cy="84" r="12" fill="#c8903e"/><circle cx="120" cy="80" r="6" fill="${OR}"/>` +
        `<rect x="128" y="80" width="3" height="3" fill="#4a2b14"/><rect x="136" y="88" width="3" height="3" fill="#4a2b14"/><rect x="134" y="78" width="3" height="3" fill="#4a2b14"/>` +
        `<g class="crumb"><rect x="124" y="98" width="3" height="3" fill="#c8903e"/></g><g class="crumb" style="animation-delay:.5s"><rect x="134" y="98" width="2" height="2" fill="#c8903e"/></g>`
      )
    case 'pet':
      return (
        SHADOW +
        `<text x="60" y="44" class="hearts">♥</text><text x="120" y="40" class="hearts n2">♥</text><text x="96" y="30" class="hearts n3">♥</text>` +
        `<g class="wiggle">${creature({ eyes: EYES.happy })}` +
        `<rect x="64" y="80" width="10" height="5" fill="#ff8fa3"/><rect x="126" y="80" width="10" height="5" fill="#ff8fa3"/></g>`
      )
    case 'coffee':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: EYES.happy, armsUp: false })}` +
        `<rect x="84" y="80" width="32" height="26" fill="#fff" stroke="#999" stroke-width="2"/><rect x="86" y="82" width="28" height="6" fill="#6b4a2b"/>` +
        `<rect x="116" y="86" width="7" height="12" fill="none" stroke="#999" stroke-width="3"/>` +
        `<text x="90" y="76" class="steam" font-size="12" fill="#bbb">~</text><text x="102" y="74" class="steam s2" font-size="12" fill="#bbb">~</text></g>` +
        `<rect x="150" y="30" width="24" height="12" fill="#fff" stroke="#333" stroke-width="2"/><rect x="174" y="33" width="3" height="6" fill="#333"/><rect x="152" y="32" width="20" height="8" fill="#4caf50"/>`
      )
    case 'pose':
      return (
        `<rect x="28" y="4" width="144" height="132" fill="#fff" stroke="#ddd" stroke-width="2"/><rect x="36" y="12" width="128" height="104" fill="#e8f4fb"/>` +
        `<g transform="translate(100 112) scale(.82) translate(-100 -116)">${SHADOW}${creature({ eyes: EYES.happy, armsUp: true })}</g>` +
        `<text x="100" y="130" text-anchor="middle" font-family="sans-serif" font-size="9" fill="#888">foto del día</text>` +
        `<rect x="28" y="4" width="144" height="132" fill="#fff" class="camflash"/>`
      )
    case 'dance':
      return (
        SHADOW +
        `<text x="22" y="60" class="note" fill="#e86a92">♪</text><text x="168" y="54" class="note n2" fill="#5b9bd5">♫</text><text x="40" y="40" class="note n3" fill="#b28cf0">♪</text>` +
        `<g class="sway">${creature({ eyes: EYES.happy, armL: 'upL', armR: 'upR' })}</g>`
      )
    case 'scared':
      return (
        SHADOW +
        `<text x="94" y="36" class="bang">!</text>` +
        `<g class="tremble">${creature({ eyes: EYES.wide, armsUp: true })}` +
        `<g class="drop"><rect x="134" y="52" width="5" height="8" fill="#7cc4f0"/></g></g>`
      )
    default:
      return moreScenes(mood)
  }
}

const NOTES =
  `<text x="22" y="60" class="note" fill="#e86a92">♪</text><text x="168" y="54" class="note n2" fill="#5b9bd5">♫</text><text x="40" y="40" class="note n3" fill="#b28cf0">♪</text>`

/** Las escenas de la 0.7: trabajo, lo que dices, comandos y vida propia. */
function moreScenes(mood: Mood): string {
  switch (mood) {
    case 'puzzle': {
      // Una pieza por archivo editado en el turno; la última va cayendo.
      const n = Math.min(Math.max(wear.pieces, 1), 6)
      const cols = ['#e86a92', '#5b9bd5', '#FFC83D', '#7cc576', '#b28cf0', '#22c7e0']
      let p = ''
      for (let i = 0; i < 6; i++) {
        const x = 152 + (i % 3) * 16
        const y = 80 + Math.floor(i / 3) * 16
        p +=
          i < n
            ? `<g class="${i === n - 1 ? 'paper' : ''}"><rect x="${x}" y="${y}" width="15" height="15" fill="${cols[i]}"/><circle cx="${x + 15}" cy="${y + 7.5}" r="3" fill="${cols[i]}"/></g>`
            : `<rect x="${x + 1}" y="${y + 1}" width="13" height="13" fill="none" stroke="#bbb" stroke-dasharray="2 2"/>`
      }
      return (
        SHADOW +
        `<rect x="148" y="76" width="54" height="38" fill="#e9dcc3" stroke="#a8743f"/>` +
        p +
        `<g class="bob">${creature({ eyes: look(5, 3), armR: 'tapR' })}</g>`
      )
    }
    case 'worm':
      // Saca el gusanito de la pantalla y lo lanza fuera.
      return (
        SHADOW +
        `<rect x="150" y="58" width="54" height="40" fill="#2b2b2b"/><rect x="154" y="62" width="46" height="32" fill="#1e3a5f"/>` +
        `<rect x="158" y="68" width="20" height="3" fill="#6fdc8c"/><rect x="158" y="76" width="30" height="3" fill="#6fdc8c"/><rect x="158" y="84" width="14" height="3" fill="#6fdc8c"/>` +
        `<rect x="172" y="98" width="10" height="10" fill="#555"/><rect x="160" y="108" width="34" height="5" fill="#555"/>` +
        `<g class="bob">${creature({ eyes: EYES.happy, armR: 'throw' })}</g>` +
        `<g class="toss"><circle cx="164" cy="78" r="4.5" fill="#7cc576"/><circle cx="171" cy="76" r="4.5" fill="#8be08b"/>` +
        `<circle cx="178" cy="78" r="4.5" fill="#7cc576"/><circle cx="185" cy="76" r="5" fill="#8be08b"/><rect x="185" y="73" width="2" height="2" fill="#222"/></g>` +
        `<text x="20" y="40" font-family="sans-serif" font-weight="bold" font-size="13" fill="#3a9d4a" class="later">¡fuera!</text>`
      )
    case 'hamster':
      return (
        `<line x1="70" y1="122" x2="92" y2="74" stroke="#888" stroke-width="4"/><line x1="130" y1="122" x2="108" y2="74" stroke="#888" stroke-width="4"/>` +
        `<g class="wheel"><circle cx="100" cy="74" r="46" fill="none" stroke="#9aa0a6" stroke-width="5"/>` +
        [0, 45, 90, 135]
          .map(a => `<line x1="100" y1="28" x2="100" y2="120" stroke="#c4c8cc" stroke-width="2" transform="rotate(${a} 100 74)"/>`)
          .join('') +
        `</g><g class="runlegs"><g transform="translate(100 118) scale(.55) translate(-100 -116)">${creature({ eyes: look(5, 0) })}</g></g>` +
        `<g class="sweat"><rect x="128" y="76" width="4" height="6" fill="#7cc4f0"/></g>`
      )
    case 'antenna':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: look(0, -4), hat: false })}` +
        `<rect x="98" y="28" width="4" height="22" fill="#555"/><circle cx="100" cy="26" r="5" fill="#e5484d"/>` +
        `<path d="M86,18 Q100,4 114,18" fill="none" stroke="#5b9bd5" stroke-width="3" class="ping"/>` +
        `<path d="M78,14 Q100,-8 122,14" fill="none" stroke="#5b9bd5" stroke-width="3" class="ping" style="animation-delay:.5s"/>` +
        `<path d="M70,10 Q100,-20 130,10" fill="none" stroke="#5b9bd5" stroke-width="3" class="ping" style="animation-delay:1s"/></g>`
      )
    case 'fire':
      return (
        SHADOW +
        `<g transform="translate(178 116)"><g class="flame2"><path d="M0,0 C-14,-4 -12,-20 -4,-30 C-4,-20 4,-22 2,-34 C14,-24 16,-6 0,0 Z" fill="#ff7a1a"/>` +
        `<path d="M0,0 C-6,-2 -6,-10 -2,-16 C0,-10 6,-10 4,-18 C10,-10 8,-2 0,0 Z" fill="#FFC83D"/></g></g>` +
        `<g class="shake">${creature({ eyes: EYES.wide })}</g>` +
        `<rect x="136" y="72" width="14" height="30" rx="4" fill="#e5484d"/><rect x="139" y="66" width="8" height="6" fill="#333"/>` +
        `<path d="M147,68 Q156,64 160,72" fill="none" stroke="#333" stroke-width="3"/>` +
        [0, 1, 2, 3]
          .map(
            i =>
              `<circle cx="160" cy="${74 + (i % 2) * 4}" r="${5 + (i % 2)}" fill="#fff" stroke="#ddd" class="foam" style="animation-delay:${(i * 0.25).toFixed(2)}s"/>`,
          )
          .join('')
      )
    case 'map':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: look(0, 5) })}</g>` +
        `<polygon points="62,80 88,76 112,82 138,78 138,112 112,116 88,110 62,114" fill="#f3e2b3" stroke="#c8a06a"/>` +
        `<line x1="88" y1="76" x2="88" y2="110" stroke="#c8a06a"/><line x1="112" y1="82" x2="112" y2="116" stroke="#c8a06a"/>` +
        `<path d="M70,106 Q84,90 98,98 T122,90" fill="none" stroke="#e5484d" stroke-width="2" stroke-dasharray="3 3"/>` +
        `<g class="tick"><line x1="120" y1="84" x2="130" y2="94" stroke="#e5484d" stroke-width="3"/><line x1="130" y1="84" x2="120" y2="94" stroke="#e5484d" stroke-width="3"/></g>`
      )
    case 'abacus': {
      const cols = ['#e5484d', '#5b9bd5', '#FFC83D', '#7cc576']
      const rods = [0, 1, 2, 3]
        .map(r => {
          const y = 72 + r * 10
          return (
            `<line x1="152" y1="${y}" x2="198" y2="${y}" stroke="#8B5A2B" stroke-width="1.5"/>` +
            [0, 1, 2]
              .map(
                b =>
                  `<circle cx="${157 + b * 8}" cy="${y}" r="3.6" fill="${cols[r]}" class="bead" style="animation-delay:${((r * 3 + b) * 0.17).toFixed(2)}s"/>`,
              )
              .join('')
          )
        })
        .join('')
      return (
        SHADOW +
        `<rect x="148" y="64" width="54" height="44" fill="none" stroke="#8B5A2B" stroke-width="4"/>` +
        rods +
        `<rect x="150" y="108" width="6" height="8" fill="#8B5A2B"/><rect x="194" y="108" width="6" height="8" fill="#8B5A2B"/>` +
        `<g class="bob">${creature({ eyes: look(5, 2), armR: 'tapR' })}</g>`
      )
    }
    case 'love':
      return (
        SHADOW +
        `<text x="56" y="44" class="hearts">♥</text><text x="126" y="40" class="hearts n2">♥</text><text x="92" y="28" class="hearts n3">♥</text><text x="152" y="62" class="hearts">♥</text>` +
        `<g class="wiggle">${creature({ eyes: EYES.happy })}<rect x="60" y="50" width="80" height="50" fill="#e5484d" opacity=".35" class="redden"/>` +
        `<rect x="64" y="80" width="10" height="5" fill="#ff8fa3"/><rect x="126" y="80" width="10" height="5" fill="#ff8fa3"/></g>`
      )
    case 'sleepy':
      return (
        SHADOW +
        `<g class="breathe">${creature({ eyes: EYES.closed, armsUp: true })}<ellipse cx="100" cy="88" rx="8" ry="9" fill="#5a1f1f" class="bigyawn"/></g>` +
        `<text x="146" y="44" font-family="sans-serif" font-style="italic" font-size="12" fill="#8a8fa0" class="aa">aaahh…</text>`
      )
    case 'ears':
      return (
        SHADOW +
        `<g class="tremble">${creature({ eyes: EYES.closed, armL: 'hide', armR: 'hide' })}` +
        `<rect x="48" y="58" width="14" height="16" fill="${OR}"/><rect x="138" y="58" width="14" height="16" fill="${OR}"/></g>` +
        `<g stroke="#e5484d" stroke-width="2.5" class="flash"><line x1="30" y1="54" x2="40" y2="60"/><line x1="28" y1="68" x2="40" y2="68"/><line x1="30" y1="82" x2="40" y2="76"/>` +
        `<line x1="170" y1="54" x2="160" y2="60"/><line x1="172" y1="68" x2="160" y2="68"/><line x1="170" y1="82" x2="160" y2="76"/></g>`
      )
    case 'hand':
      return (
        SHADOW +
        `<text x="164" y="40" class="qm">?</text>` +
        `<g class="bob">${creature({ eyes: look(2, -4), armR: 'hide' })}` +
        `<g class="raise"><rect x="140" y="20" width="14" height="44" fill="${OR}"/><rect x="138" y="12" width="18" height="12" fill="${OR}"/></g></g>`
      )
    case 'sing':
      return (
        SHADOW +
        NOTES +
        `<g class="sway">${creature({ eyes: EYES.happy, armR: 'hide' })}<ellipse cx="100" cy="88" rx="6" ry="6" fill="#5a1f1f" class="chew"/>` +
        `<line x1="118" y1="88" x2="142" y2="80" stroke="#333" stroke-width="5"/><circle cx="114" cy="88" r="6" fill="#888"/>` +
        `<rect x="140" y="72" width="14" height="14" fill="${OR}"/></g>`
      )
    case 'sneeze':
      return (
        SHADOW +
        `<text x="140" y="40" font-family="sans-serif" font-size="12" fill="#8a8fa0" class="aa">a… a…</text>` +
        `<g class="sneeze">${creature({ eyes: EYES.closed })}</g>` +
        `<g class="achoo"><text x="146" y="58" font-family="sans-serif" font-weight="bold" font-size="15" fill="#e5484d">¡ACHÍS!</text>` +
        `<circle cx="150" cy="86" r="5" fill="#ddd"/><circle cx="162" cy="80" r="4" fill="#ddd"/><circle cx="170" cy="90" r="6" fill="#ddd"/></g>`
      )
    case 'flip':
      return (
        SHADOW +
        `<text x="20" y="40" class="note" fill="#FFC83D">★</text><text x="170" y="34" class="note n2" fill="#FFC83D">★</text>` +
        `<text x="166" y="72" font-family="sans-serif" font-weight="bold" font-size="16" fill="#5b9bd5">${wear.flips.replace(/\D/g, '')}</text>` +
        `<g class="flipjump">${creature({ eyes: EYES.happy, armsUp: true })}</g>`
      )
    case 'hatch':
      // Se rompe el huevo y sale la mascota bebé.
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: EYES.wide, armsUp: true })}</g>` +
        `<ellipse cx="172" cy="118" rx="16" ry="4" fill="rgba(0,0,0,.15)"/>` +
        `<g class="appear">${babySvg(158, 76)}</g>` +
        `<path d="M156,96 L162,90 L168,97 L174,89 L180,96 L188,91 L188,104 Q188,118 172,118 Q156,118 156,104 Z" fill="#fff8e6" stroke="#d8c8a0"/>` +
        `<g class="eggtop"><path d="M156,96 Q156,70 172,70 Q188,70 188,91 L180,96 L174,89 L168,97 L162,90 Z" fill="#fff8e6" stroke="#d8c8a0"/>` +
        `<circle cx="166" cy="80" r="2.5" fill="#e8b4c8"/><circle cx="178" cy="84" r="2" fill="#a8d0e8"/></g>` +
        `<text x="146" y="44" class="hearts">♥</text>`
      )
    case 'boogie': {
      const m = wear.move
      if (m === 'robot')
        return (
          SHADOW +
          `<g class="groove">${creature({ eyes: look(0, 0), armL: 'robot', armR: 'robotR' })}</g>` +
          `<text x="156" y="40" font-family="monospace" font-size="11" fill="#5b9bd5" class="flash">bip bop</text>`
        )
      if (m === 'giro') return SHADOW + NOTES + `<g class="spin3">${creature({ eyes: EYES.happy, armsUp: true })}</g>`
      if (m === 'twist') return SHADOW + NOTES + `<g class="twist">${creature({ eyes: EYES.happy, armL: 'upL', armR: 'upR' })}</g>`
      return (
        SHADOW +
        `<g class="moon">${creature({ eyes: look(-4, 0) })}</g>` +
        `<text x="150" y="40" font-family="sans-serif" font-style="italic" font-size="11" fill="#8a8fa0">moonwalk</text>`
      )
    }
    case 'joke':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: EYES.happy, armR: 'tapR' })}</g>` +
        `<rect x="156" y="104" width="32" height="12" fill="#c0392b"/><ellipse cx="172" cy="104" rx="16" ry="6" fill="#f3e2b3" stroke="#999"/>` +
        `<line x1="198" y1="72" x2="198" y2="116" stroke="#888" stroke-width="2"/><ellipse cx="198" cy="72" rx="11" ry="3" fill="#FFC83D" class="flash"/>`
      )
    case 'simon': {
      const L: [string, string, number, number][] = [
        ['rojo', '#e5484d', 152, 64],
        ['verde', '#4caf50', 178, 64],
        ['azul', '#4a90e2', 152, 90],
        ['amarillo', '#FFC83D', 178, 90],
      ]
      return (
        SHADOW +
        `<rect x="148" y="60" width="54" height="54" rx="8" fill="#333"/>` +
        L.map(
          ([n, c, x, y]) =>
            `<rect x="${x}" y="${y}" width="22" height="22" rx="4" fill="${c}" opacity="${wear.simon === n ? 1 : 0.28}"/>`,
        ).join('') +
        `<g class="bob">${creature({ eyes: look(5, 2) })}</g>`
      )
    }
    case 'yoga':
      return (
        `<rect x="40" y="114" width="120" height="6" rx="3" fill="#8e6bd8"/>` +
        SHADOW +
        `<g class="breathe">${creature({ eyes: EYES.closed, armL: 'hide', armR: 'hide' })}` +
        `<rect x="66" y="22" width="14" height="30" fill="${OR}" transform="rotate(20 73 50)"/><rect x="120" y="22" width="14" height="30" fill="${OR}" transform="rotate(-20 127 50)"/></g>` +
        `<text x="150" y="44" class="ommm">ommm…</text><text x="30" y="40" class="ommm n2">ommm…</text>`
      )
    case 'gift':
      return (
        SHADOW +
        `<g class="jump">${creature({ eyes: EYES.wide, armsUp: true })}</g>` +
        `<rect x="156" y="92" width="34" height="24" fill="#e86a92"/><rect x="170" y="92" width="6" height="24" fill="#FFC83D"/>` +
        `<g class="lid"><rect x="152" y="84" width="42" height="9" fill="#d65a80"/><rect x="170" y="84" width="6" height="9" fill="#FFC83D"/></g>` +
        `<text x="160" y="70" class="twinkle" font-size="14" fill="#FFC83D">✦</text><text x="182" y="60" class="twinkle k2" font-size="12" fill="#FFC83D">✦</text>`
      )
    default:
      return SHADOW + creature({})
  }
}

/** Vida propia: lo que hace mientras espera, además del yoyó, el chicle, el libro y el DJ. */
function boredScene(v: string): string {
  switch (v) {
    case 'butterfly':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: `<g class="chaseeyes">${EYES.open}</g>`, armR: 'wave' })}</g>` +
        `<g class="fly3"><g transform="translate(100 40)"><g class="flapw"><ellipse cx="-5" cy="0" rx="6" ry="8" fill="#b28cf0"/><ellipse cx="5" cy="0" rx="6" ry="8" fill="#e86a92"/></g>` +
        `<rect x="-1" y="-6" width="2" height="12" fill="#333"/></g></g>`
      )
    case 'hiccup':
      return (
        SHADOW +
        `<g class="hic">${creature({ eyes: look(0, -2) })}</g>` +
        `<text x="150" y="44" font-family="sans-serif" font-weight="bold" font-size="13" fill="#5b9bd5" class="hip">¡hip!</text>`
      )
    case 'snail':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: `<g class="eyescan">${EYES.open}</g>` })}</g>` +
        `<g class="crawl"><g transform="translate(196 110)"><ellipse cx="0" cy="4" rx="12" ry="3.5" fill="#c9b27a"/><circle cx="2" cy="-3" r="7" fill="#a0522d"/>` +
        `<circle cx="2" cy="-3" r="3.5" fill="none" stroke="#e8c36a" stroke-width="1.5"/><line x1="-9" y1="2" x2="-12" y2="-6" stroke="#c9b27a" stroke-width="1.5"/>` +
        `<circle cx="-12" cy="-7" r="1.4" fill="#333"/></g></g>`
      )
    case 'water':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: look(5, 3) })}</g>` +
        `<g class="pour"><rect x="146" y="74" width="22" height="18" fill="#5b9bd5"/><rect x="142" y="78" width="6" height="10" fill="none" stroke="#3d7ab8" stroke-width="2.5"/>` +
        `<polygon points="168,80 184,70 186,74 168,86" fill="#5b9bd5"/></g>` +
        [0, 1, 2]
          .map(i => `<rect x="${186 + i * 3}" y="${80 + i * 2}" width="2" height="5" fill="#7cc4f0" class="drop" style="animation-delay:${(i * 0.3).toFixed(1)}s"/>`)
          .join('')
      )
    case 'peek':
      return `<g class="peek">${creature({ eyes: look(0, -3) })}</g>`
    case 'balloon':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: look(3, -5), armR: 'tapR' })}</g>` +
        `<g class="balloon"><ellipse cx="160" cy="34" rx="16" ry="20" fill="#e5484d"/><polygon points="157,53 163,53 160,58" fill="#c0392b"/>` +
        `<ellipse cx="154" cy="28" rx="4" ry="6" fill="#fff" opacity=".45"/><path d="M160,58 Q154,66 150,74" fill="none" stroke="#555"/></g>`
      )
    case 'leaf':
      return (
        SHADOW +
        `<g class="shakeoff">${creature({ eyes: look(0, -5) })}</g>` +
        `<g class="leaffall"><g transform="translate(108 40)"><path d="M0,0 Q10,-10 20,0 Q10,10 0,0 Z" fill="#e0902b"/><line x1="0" y1="0" x2="20" y2="0" stroke="#a0522d"/></g></g>`
      )
    case 'chalk':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: look(5, 5), armR: 'tapR' })}</g>` +
        `<rect x="150" y="80" width="4" height="10" fill="#fff" stroke="#ccc"/>` +
        `<circle cx="168" cy="104" r="8" pathLength="100" class="chalk" stroke="#FFC83D" stroke-width="2.5" fill="none"/>` +
        `<path d="M190,104 l5,-5 a3,3 0 0 1 5,5 l-10,10 l-10,-10 a3,3 0 0 1 5,-5 z" pathLength="100" class="chalk" style="animation-delay:2s" stroke="#e86a92" stroke-width="2.5" fill="none"/>` +
        `<path d="M150,124 l10,-6 l8,5 l10,-8 l10,6" pathLength="100" class="chalk" style="animation-delay:4s" stroke="#5b9bd5" stroke-width="2.5" fill="none"/>`
      )
    case 'yarn':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: `<g class="eyescan">${EYES.open}</g>`, armR: 'tapR' })}</g>` +
        `<path d="M150,108 Q164,96 176,112" fill="none" stroke="#e86a92" stroke-width="1.5"/>` +
        `<g class="yarn"><circle cx="160" cy="110" r="7" fill="#e86a92"/><path d="M155,106 q5,4 10,0 M154,111 q6,4 12,0" stroke="#b54a6f" fill="none"/></g>`
      )
    default:
      return ''
  }
}


const PUMPKIN =
  `<circle cx="22" cy="110" r="12" fill="#f28c28"/><rect x="20" y="95" width="4" height="6" fill="#4a7a2b"/>` +
  `<polygon points="15,106 19,106 17,102" fill="#2b2b2b"/><polygon points="25,106 29,106 27,102" fill="#2b2b2b"/><rect x="16" y="112" width="12" height="3" fill="#2b2b2b"/>`
const HEART = `<g class="heart"><path d="M170,30 l5,-5 a3,3 0 0 1 5,5 l-10,10 l-10,-10 a3,3 0 0 1 5,-5 z" fill="#e5484d"/></g>`

// El contexto lleno la hincha: del 60 % (tamaño normal) al 100 % (+25 %).
const inflateOf = (ctx: number) => (ctx >= 60 ? 1 + (Math.min(ctx, 100) - 60) / 160 : 1)


/**
 * El dibujo entero. `wide`: la franja sobre la caja de escritura, tres veces más
 * ancha, por la que pasea mientras espera; si no, el cuadro del panel.
 */
const svg = (mood: Mood, ctx: number, wide: boolean, color: string) => {
  const s = mood === 'pose' ? 1 : inflateOf(ctx)
  const w = wide ? 630 : 210
  const walking = wide && mood === 'wait'
  const yarn = mood === 'bored' && wear.bored === 'yarn'
  // Con el ovillo, el gato se acerca a jugar.
  const cat = wear.cat && CAT_MOODS.has(mood) ? catAt(yarn ? 186 : wide ? 560 : 168, mood === 'sleep') : ''
  // A regar: se acerca a la maceta.
  const shift = wide && mood === 'bored' && wear.bored === 'water' ? 420 : 0
  const baby = wide && wear.baby && (mood === 'wait' || mood === 'sleep') ? `<g class="${walking ? '' : 'bob'}">${babySvg(14, 92)}</g>` : ''
  let body = scene(mood)
  // La sombra se encoge cuando salta.
  if (/class="(jump|flipjump)"/.test(body)) body = body.replace('class="shadow"', 'class="shjump"')
  // Al pasear levanta polvillo con las patas.
  if (walking)
    body +=
      `<circle cx="62" cy="116" r="3" fill="#b9b2a6" class="wdust"/><circle cx="58" cy="117" r="2.5" fill="#b9b2a6" class="wdust wd2"/>`
  const out =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 140" width="${w}" height="140"><style>${CSS}${walking ? CHASE_CSS : ''}</style>` +
    (wide && night ? NIGHT_SKY : '') +
    (wear.occasion === 'halloween' ? PUMPKIN : '') +
    cat +
    (wide ? plantSvg(596, wear.plant, wear.wilted) + streakSvg(wear.streak) : '') +
    (wide && !wear.baby && wear.streak >= 1 ? eggSvg(wear.streak) : '') +
    (wide && wear.gift ? GIFT_BOX : '') +
    `<g class="root"><g class="${walking ? 'walk' : ''}" transform="translate(${shift} 0)">${baby}` +
    (walking ? `${ZONES}<g class="chase"><g class="face">` : '') +
    `<g transform="translate(100 116) scale(${s.toFixed(3)}) translate(-100 -116)">${body}${bubbleSvg(wear.bubble, wide)}</g>` +
    (walking ? '</g></g>' : '') +
    `</g></g>` +
    HEART +
    `</svg>`
  const shaded = bevel(out)
  // El color elegido sustituye al naranja de siempre.
  return color === OR ? shaded : shaded.split(OR).join(color)
}

/** El bocadillo con lo que dice, encima de la cabeza (el texto va escapado). */
function bubbleSvg(text: string, wide = false) {
  if (!text) return ''
  const safe = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const w = Math.min(wide ? 420 : 200, 16 + text.length * 6.4)
  return (
    `<g class="bubble"><rect x="114" y="5" width="${w.toFixed(0)}" height="22" rx="10" fill="#000" opacity=".1"/>` +
    `<rect x="112" y="2" width="${w.toFixed(0)}" height="22" rx="10" fill="#fff" stroke="#bbb"/>` +
    `<polygon points="118,22 112,36 128,23" fill="#fff" stroke="#bbb"/><rect x="117" y="20" width="12" height="3" fill="#fff"/>` +
    `<text x="120" y="17" font-family="sans-serif" font-size="11" fill="#333">${safe}</text></g>`
  )
}

// ---------- el gato invitado ----------

const CAT_MOODS = new Set<Mood>(['wait', 'bored', 'sleep'])
const GREY = '#7a7f87'
function catAt(x: number, asleep: boolean) {
  const eyes = asleep
    ? `<rect x="5" y="10" width="4" height="1.5" fill="#222"/><rect x="11" y="10" width="4" height="1.5" fill="#222"/>`
    : `<rect x="5" y="8" width="3" height="4" fill="#9be15d"/><rect x="12" y="8" width="3" height="4" fill="#9be15d"/>`
  return (
    `<g transform="translate(${x} 86) scale(1.4)">` +
    `<g class="tail"><path d="M16,26 q14,-2 10,-16" fill="none" stroke="${GREY}" stroke-width="3"/></g>` +
    `<rect x="0" y="14" width="20" height="16" fill="${GREY}"/><rect x="1" y="2" width="18" height="13" fill="${GREY}"/>` +
    `<polygon points="1,3 5,-3 8,3" fill="${GREY}"/><polygon points="12,3 15,-3 19,3" fill="${GREY}"/>` +
    eyes +
    `<rect x="9" y="12" width="2" height="2" fill="#f48fb1"/>` +
    (asleep ? `<text x="18" y="-2" class="z" font-size="8">z</text>` : '') +
    `</g>`
  )
}

const COLORS: Record<string, string> = {
  naranja: OR,
  cian: '#22c7e0',
  magenta: '#d63ce6',
  verde: '#4caf50',
  morado: '#8e6bd8',
  rosa: '#f08bb0',
  azul: '#4a90e2',
}

const ASCII: Record<Mood, string> = {
  sleep: '( -_- ) zZ', wait: '( o_o )/', think: '( o_o ) ...', hammer: '( o_o )--T',
  search: '( O_o )-o', type: '( o_o )[__]', web: '( o_o ) (@)', agent: 'o ( o_o ) o',
  party: '\\( ^_^ )/', dizzy: '( x_x ) *', dance: '♪ \\( ^_^ )/ ♪', scared: '( O_O ) !!',
  write: '( o_o )_/ ~~~', axe: '( o_o )--> [ENTER]', test: '( o_o ) |_|', testok: '\\( ^_^ )/ ✓',
  testfail: '( x_x ) ✗', git: '( o_o ) [git]↑', paint: '( o_o )~ [art]', detective: '( ¬_¬ )-o  ж',
  install: '( o_o ) [][]', oops: '( O_o ) ¡uy!', deflate: '( -_- ) pfff', hammock: '~( -_- )~',
  papers: '[=]( o_o )[=]', confused: '( ・_・)ゞ ¿?', plan: '( o_o ) [✓✓ ]', hourglass: '( -_- ) ⌛',
  please: '( ◕_◕ ) ¿puedo?', sorry: '( ._. ) perdón', laugh: '( ^▽^ ) JAJA', hello: '\\( ^_^ )/ ¡hola!',
  bedtime: '( -_- ) 💡', bored: '( o_o ) ~', travel: '( o_o )[🧳] →', back: '\\( ^_^ )/ 🧳', pose: '📸 \\( ^_^ )/',
  vault: '( ⌐■_■ ) [🔐]', rocket: '( o_o ) 🚀', sweep: '( o_o )ノ🧹', heavy: '( >_< ) [▓▓▓]', cinema: '( 🕶 ) 🍿',
  eat: '( ^_^ ) 🍪', pet: '( ^ω^ ) ♥', coffee: '( ^_^ ) ☕', emoji: '\\( ^_^ )/', dice: '( o_o ) 🎲🎲',
  coin: '( o_o ) 🪙', guess: '( ¬_¬ ) ¿?', wakeup: '( O_O )!! zZ→', money: '( O_O ) 💸', friends: '\\(^_^)/ \\(^o^)/',
  puzzle: '( o_o ) [▦▦]', worm: '( ^_^ )ノ~🐛', hamster: '(( o_o ))', antenna: '( o_o )📡', fire: '( O_O )🧯🔥',
  map: '( o_o )[🗺]', abacus: '( o_o ) [:::]', love: '( ♥_♥ )', sleepy: '( -o- ) aah…', ears: '( >_< )🙉',
  hand: '( o_o )/ ?', sing: '( ^o^ )🎤♪', sneeze: '( >_< ) ¡achís!', flip: '\\( ^_^ )/ ↻', hatch: '( O_O ) 🐣',
  boogie: '♪ ┏( ^_^ )┛ ♪', joke: '( ^_^ )🎤', simon: '( o_o ) [■■]', yoga: '( -_- ) 🧘', gift: '( O_O ) 🎁',
}

// ---------- estado ----------

type StateDollar = EngineInterface

const flagsAtom = atom(
  { plugin: 'mascota', key: 'flags' } as const,
  { lazy: false, ctx: 0, music: false, acc: [], energyAt: 0 } as Flags,
  { shape: 'flags-2' },
)
const achievementsAtom = atom({ plugin: 'mascota', key: 'achievements' } as const, [] as string[], { shape: 'logros-1' })

/** Horas de uso seguido hasta quedarse sin pila. */
const BATTERY_HOURS = 4

// Lo que dura un turno o una racha (se pierde al recargar el mod, lo cual es inofensivo).
const turn = {
  working: false,
  debug: false,
  goodbye: false,
  startedAt: 0,
  readRun: 0, // lecturas o búsquedas seguidas
  streak: 0, // herramientas seguidas sin fallar
  lastFail: '', // herramienta que falló la última vez
  catUntil: 0, // hasta cuándo se queda el gato
  photoUntil: 0, // hasta cuándo posa para la foto
  bubble: '', // lo que dice en el bocadillo
  bubbleUntil: 0,
  turnFiles: [] as string[], // archivos editados en este turno
  saidRefactor: false,
  lastTestFailed: false,
  effort: '' as string, // esfuerzo de razonamiento del paso en curso
  secret: 0, // el número de «adivina» (0: sin partida)
  tries: 0,
  sameTool: '', // la última herramienta, para la rueda del hámster
  sameRun: 0,
  failRun: 0, // fallos seguidos (a los 3, el extintor)
  searches: 0, // búsquedas del turno (a las 12, estornuda)
  sneezed: false,
  giftHatUntil: 0,
}

// Lo de cada día y lo que recuerda entre sesiones, además de racha y planta.
let petName = ''
let giftDay = ''
type DayStats = { turns: number; tools: number; commands: number; tests: number }
let week: Record<string, DayStats> = {}

const JOKES: [string, string][] = [
  ['¿Cuántos programadores hacen falta para cambiar una bombilla?', 'Ninguno: es un problema de hardware.'],
  ['Hay 10 tipos de personas…', 'las que saben binario y las que no.'],
  ['¿Qué le dice un bit a otro?', 'Nos vemos en el bus.'],
  ['Funciona en mi máquina.', 'Pues mandamos tu máquina a producción.'],
  ['Mi código no tiene bugs…', '…tiene funcionalidades sorpresa.'],
  ['¿Por qué los programadores confunden Halloween y Navidad?', 'Porque OCT 31 = DEC 25.'],
  ['Una consulta SQL entra en un bar y ve dos mesas…', '…y pregunta: «¿puedo hacer un JOIN?»'],
  ['¿Qué le dijo el 0 al 8?', '¡Bonito cinturón!'],
  ['Toc, toc. ¿Quién es?', '(…30 segundos después…) Java.'],
  ['¿Por qué el programador dejó la dieta?', 'Porque tenía demasiadas cookies.'],
]
const MOVES = ['robot', 'giro', 'twist', 'moonwalk', 'clásico']
const DREAMS = ['🍪', '🐱', '🐛', '🧶', '🚀', '☕', '🎈', '🦋']

const SIMON = ['rojo', 'verde', 'azul', 'amarillo']
const SIMON_ICON: Record<string, string> = { rojo: '🔴', verde: '🟢', azul: '🔵', amarillo: '🟡' }
const NO_MEMORY: Memory = { on: false, seq: [], pos: 0, showing: false, best: 0 }
const memoryAtom = atom({ plugin: 'mascota', key: 'memory' } as const, NO_MEMORY, { shape: 'memoria-1' })

const EFFORT_SCALE: Record<string, number> = { low: 0.8, medium: 1, high: 1.2, xhigh: 1.35, max: 1.5 }
const EMOJI = /\p{Extended_Pictographic}/gu

// ---------- cada día: racha y planta (para siempre, en $.store) ----------

type Daily = { last: string; streak: number; plant: number; wilted: boolean; baby?: boolean }
const daily: Daily = { last: '', streak: 0, plant: 0, wilted: false, baby: false }
let hatchedNow = false

const dayOf = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)

/** El primer uso de cada día suma a la racha y riega la planta; tras una semana sin venir, se mustia. */
async function loadDaily($: StateDollar, now: number) {
  const saved = (await $.store.get('diario')) as Partial<Daily> | undefined
  Object.assign(daily, { last: '', streak: 0, plant: 0, wilted: false, baby: false }, saved ?? {})
  const today = dayOf(now)
  if (daily.last === today) return
  const gap = daily.last ? daysBetween(daily.last, today) : 0
  daily.streak = gap === 1 ? daily.streak + 1 : 1
  daily.wilted = gap >= 7
  daily.plant = daily.wilted ? Math.max(1, daily.plant - 2) : Math.min(10, daily.plant + 1)
  daily.last = today
  // A los 7 días seguidos, el huevo eclosiona (y el bebé se queda para siempre).
  if (daily.streak >= 7 && !daily.baby) {
    daily.baby = true
    hatchedNow = true
  }
  await $.store.set('diario', daily)
}

// ---------- logros (para siempre, en $.store) ----------

type Counters = { commands: number; tools: number; edits: number; bugs: number; green: number; firstSeen: number }
const NO_COUNTERS: Counters = { commands: 0, tools: 0, edits: 0, bugs: 0, green: 0, firstSeen: 0 }
let counters: Counters = { ...NO_COUNTERS }

const ACHIEVEMENTS: { id: string; name: string; done: (c: Counters, now: number) => boolean }[] = [
  { id: 'cmd100', name: '🪓 100 comandos', done: c => c.commands >= 100 },
  { id: 'tools1000', name: '🔧 1000 herramientas', done: c => c.tools >= 1000 },
  { id: 'edits50', name: '📝 50 archivos editados', done: c => c.edits >= 50 },
  { id: 'green10', name: '🧪 10 tests en verde seguidos', done: c => c.green >= 10 },
  { id: 'bugs10', name: '🐛 10 bugs cazados', done: c => c.bugs >= 10 },
  { id: 'week', name: '📅 Una semana juntos', done: (c, now) => c.firstSeen > 0 && now - c.firstSeen >= 7 * 86_400_000 },
]

async function loadMemory($: StateDollar, now: number) {
  const saved = (await $.store.get('contadores')) as Partial<Counters> | undefined
  counters = { ...NO_COUNTERS, ...(saved ?? {}) }
  if (!counters.firstSeen) counters.firstSeen = now
  const got = (await $.store.get('logros')) as string[] | undefined
  await update($, achievementsAtom, () => (Array.isArray(got) ? got : []))
  // Solo los accesorios que siguen existiendo (las gafas se quitaron).
  const saved2 = (await $.store.get('accesorios')) as string[] | undefined
  const acc = (Array.isArray(saved2) ? saved2 : []).filter((a): a is Accessory => a === 'sombrero' || a === 'pajarita')
  await update($, flagsAtom, f => ({ ...f, acc, energyAt: f.energyAt || now }))
  const name = await $.store.get('nombre')
  petName = typeof name === 'string' ? name : ''
  const gift = await $.store.get('regalo')
  giftDay = typeof gift === 'string' ? gift : ''
  const w = (await $.store.get('semana')) as Record<string, DayStats> | undefined
  week = w && typeof w === 'object' ? w : {}
}

/** Lo que va haciendo cada día, para /mascota diario. */
function dayStats(now: number): DayStats {
  const key = dayOf(now)
  week[key] ??= { turns: 0, tools: 0, commands: 0, tests: 0 }
  return week[key]
}

async function saveWeek($: StateDollar, now: number) {
  const keep = new Set(Array.from({ length: 14 }, (_, i) => dayOf(now - i * 86_400_000)))
  week = Object.fromEntries(Object.entries(week).filter(([k]) => keep.has(k)))
  await $.store.set('semana', week)
}

const WEEKDAY = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']

function diaryText(now: number): string {
  const lines: string[] = []
  const total: DayStats = { turns: 0, tools: 0, commands: 0, tests: 0 }
  for (let i = 6; i >= 0; i--) {
    const ms = now - i * 86_400_000
    const d = week[dayOf(ms)]
    if (!d) continue
    total.turns += d.turns
    total.tools += d.tools
    total.commands += d.commands
    total.tests += d.tests
    const date = new Date(ms)
    lines.push(
      `${WEEKDAY[date.getDay()]} ${date.getDate()}: ${plural(d.turns, 'respuesta', 'respuestas')} · ${plural(d.tools, 'herramienta', 'herramientas')} · ${plural(d.commands, 'comando', 'comandos')} · ${plural(d.tests, 'test', 'tests')}`,
    )
  }
  const extra = `🔥 ${plural(daily.streak, 'día', 'días')} seguidos · 🪴 planta ${daily.plant}/10${daily.baby ? ' · 🐣 con su bebé' : ''}`
  if (lines.length === 0) return `📔 Esta semana aún no hay nada apuntado.\n${extra}`
  return [
    `📔 Diario de la semana${petName ? ` de ${petName}` : ''}`,
    ...lines,
    `En total: ${plural(total.turns, 'respuesta', 'respuestas')}, ${plural(total.tools, 'herramienta', 'herramientas')}, ${plural(total.commands, 'comando', 'comandos')} y ${plural(total.tests, 'test', 'tests')}.`,
    extra,
  ].join('\n')
}

/** Enseña la secuencia de colores, una luz detrás de otra. */
async function showSequence($: StateDollar, seq: string[]) {
  await update($, memoryAtom, m => ({ ...m, showing: true, pos: 0 }))
  let k = 0
  const step = async () => {
    if (!(await read($, memoryAtom)).on) return
    if (k >= seq.length) {
      await setMood($, 'simon', '')
      await update($, memoryAtom, m => ({ ...m, showing: false }))
      return
    }
    await setMood($, 'simon', seq[k++] ?? '')
    $.clock.after(450, async () => {
      if ((await read($, memoryAtom)).on) await setMood($, 'simon', '')
      $.clock.after(250, step)
    })
  }
  $.clock.after(900, step)
}

async function startMemory($: StateDollar) {
  const saved = await $.store.get('memoria')
  const best = typeof saved === 'number' ? saved : 0
  const seq = [pick(SIMON)]
  await update($, memoryAtom, () => ({ on: true, seq, pos: 0, showing: true, best }))
  await setMood($, 'simon', '')
  await showSequence($, seq)
}

async function pressSimon($: StateDollar, c: string) {
  const m = await read($, memoryAtom)
  if (!m.on || m.showing) return
  await setMood($, 'simon', c)
  $.clock.after(250, async () => {
    const x = await read($, memoryAtom)
    if (x.on && !x.showing) await setMood($, 'simon', '')
  })
  if (m.seq[m.pos] === c) {
    if (m.pos + 1 < m.seq.length) return void (await update($, memoryAtom, x => ({ ...x, pos: x.pos + 1 })))
    const seq = [...m.seq, pick(SIMON)]
    await update($, memoryAtom, x => ({ ...x, seq, pos: 0, best: Math.max(x.best, m.seq.length) }))
    await say($, `¡Bien! Ronda ${seq.length}`, 1500)
    await showSequence($, seq)
    return
  }
  const rounds = m.seq.length - 1
  const best = Math.max(m.best, rounds)
  await update($, memoryAtom, () => ({ ...NO_MEMORY, best }))
  await $.store.set('memoria', best)
  $.ui.toast(`🧠 ¡Fallo! Has aguantado ${plural(rounds, 'ronda', 'rondas')} (récord: ${best}).`, { timeoutMs: 6000 })
  await flash($, 'laugh', 2500)
}

async function endMemory($: StateDollar) {
  await update($, memoryAtom, m => ({ ...NO_MEMORY, best: m.best }))
  await rest($)
}

/** El regalo del día: confeti, una galleta o un gorro de fiesta durante una hora. */
async function openGift($: StateDollar) {
  const now = await $.clock.now()
  const today = dayOf(now)
  if (giftDay === today) return
  giftDay = today
  await $.store.set('regalo', today)
  const prize = pick(['confeti', 'galleta', 'gorro'])
  await flash($, 'gift', 2500)
  play($, 'boing', 0.4)
  $.ui.toast(
    prize === 'confeti' ? '🎁 ¡Confeti!' : prize === 'galleta' ? '🎁 ¡Una galleta!' : '🎁 ¡Un gorro de fiesta para una hora!',
    { timeoutMs: 5000 },
  )
  $.clock.after(2600, async () => {
    if (prize === 'confeti') await flash($, 'party', 3000)
    else if (prize === 'galleta') await flash($, 'eat', 3500)
    else {
      turn.giftHatUntil = (await $.clock.now()) + 3_600_000
      await flash($, 'hello', 2500)
    }
  })
}

/** Guarda los contadores y anuncia los logros nuevos. */
async function checkAchievements($: StateDollar) {
  const now = await $.clock.now()
  await $.store.set('contadores', counters)
  const have = await read($, achievementsAtom)
  const fresh = ACHIEVEMENTS.filter(a => !have.includes(a.id) && a.done(counters, now))
  if (fresh.length === 0) return
  const all = [...have, ...fresh.map(a => a.id)]
  await update($, achievementsAtom, () => all)
  await $.store.set('logros', all)
  for (const a of fresh) $.ui.toast(`🏅 ¡Logro desbloqueado! ${a.name}`, { timeoutMs: 6000 })
  // Vienen los amigos a celebrarlo.
  await flash($, 'friends', 4500)
  await say($, '¡Logro desbloqueado!')
}

// ---------- lo que dice ----------

const PARTY_LINES = ['¡Listo!', '¿Qué más?', 'Pan comido', '¡A por la siguiente!', '¡Toma ya!']

/** Pone una frase en el bocadillo durante `ms`. */
async function say($: StateDollar, text: string, ms = 4000) {
  turn.bubble = text
  turn.bubbleUntil = (await $.clock.now()) + ms
  $.ui.invalidate('ui.render')
  $.clock.after(ms + 50, () => $.ui.invalidate('ui.render'))
}

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)] as T

/** Accesorios: pone o quita uno, o todos con «nada», y lo recuerda entre sesiones. */
async function toggleAccessory($: StateDollar, which: Accessory | 'nada') {
  let next: Accessory[] = []
  await update($, flagsAtom, f => {
    next = which === 'nada' ? [] : f.acc.includes(which) ? f.acc.filter(a => a !== which) : [...f.acc, which]
    return { ...f, acc: next }
  })
  await $.store.set('accesorios', next)
  return next
}

async function recharge($: StateDollar, mood: 'pet' | 'coffee') {
  const now = await $.clock.now()
  await update($, flagsAtom, f => ({ ...f, energyAt: now }))
  await flash($, mood, 3500)
  play($, 'boing', 0.4)
}

const statsAtom = atom(
  { plugin: 'mascota', key: 'stats' } as const,
  { startedAt: 0, turns: 0, tools: 0, commands: 0, tests: 0, testsOk: 0, files: [], toasted: false } as Stats,
  { shape: 'stats-1' },
)
const NO_GAME: Game = { on: false, you: '', me: '', result: '', wins: 0, losses: 0, ties: 0 }
const gameAtom = atom({ plugin: 'mascota', key: 'game' } as const, NO_GAME, { shape: 'game-1' })

const HANDS: Hand[] = ['piedra', 'papel', 'tijera']
const HAND_ICON: Record<Hand, string> = { piedra: '🪨', papel: '📄', tijera: '✂️' }
const BEATS: Record<Hand, Hand> = { piedra: 'tijera', papel: 'piedra', tijera: 'papel' }

/** Una ronda de piedra, papel o tijera: la mascota elige al azar y reacciona. */
async function playRound($: StateDollar, you: Hand) {
  const me = HANDS[Math.floor(Math.random() * 3)] ?? 'piedra'
  const outcome = you === me ? 'tie' : BEATS[you] === me ? 'you' : 'me'
  await update($, gameAtom, g => ({
    ...g,
    on: true,
    you,
    me,
    result: outcome === 'tie' ? '¡Empate!' : outcome === 'you' ? '¡Ganas tú!' : '¡Gano yo!',
    wins: g.wins + (outcome === 'you' ? 1 : 0),
    losses: g.losses + (outcome === 'me' ? 1 : 0),
    ties: g.ties + (outcome === 'tie' ? 1 : 0),
  }))
  if (outcome === 'me') {
    await flash($, 'laugh', 2500)
    play($, 'boing', 0.4)
  } else if (outcome === 'you') {
    await flash($, 'sorry', 2500)
    play($, 'oops', 0.4)
  } else await flash($, 'confused', 2000)
}

async function endGame($: StateDollar) {
  await update($, gameAtom, () => NO_GAME)
}

async function countTool($: StateDollar, e: { tool: string }, mood: Mood) {
  const file = 'file_path' in e && typeof e.file_path === 'string' ? e.file_path : ''
  const edits = /^(Edit|Write|MultiEdit|NotebookEdit)$/.test(e.tool)
  counters.tools += 1
  if (commandOf(e)) counters.commands += 1
  const today = dayStats(await $.clock.now())
  today.tools += 1
  if (commandOf(e)) today.commands += 1
  if (mood === 'test') today.tests += 1
  if (edits && file) {
    counters.edits += 1
    if (!turn.turnFiles.includes(file)) turn.turnFiles.push(file)
  }
  await update($, statsAtom, st => ({
    ...st,
    tools: st.tools + 1,
    commands: st.commands + (commandOf(e) ? 1 : 0),
    tests: st.tests + (mood === 'test' ? 1 : 0),
    files: edits && file && !st.files.includes(file) ? [...st.files, file].slice(-500) : st.files,
  }))
}

async function setMood($: StateDollar, mood: Mood, tool = ''): Promise<number> {
  const shown: Mood = mood === 'think' && turn.debug ? 'detective' : mood
  if (shown !== 'sleep') wear.nightcap = false
  let seq = 0
  await update($, moodAtom, cur => {
    seq = cur.seq + 1
    return { mood: shown, tool, seq }
  })
  return seq
}

const isCurrent = async ($: StateDollar, seq: number) => (await read($, moodAtom)).seq === seq

function play($: StateDollar, sound: 'tink' | 'boing' | 'snore' | 'oops', gain = 0.5) {
  void $.audio.play({ asset: `sounds/${sound}.wav` }, { gain }).catch(() => {})
}

async function sleep($: StateDollar) {
  // Sueña con algo (a veces con nada).
  await setMood($, 'sleep', Math.random() < 0.75 ? pick(DREAMS) : '')
  play($, 'snore', 0.3)
}

/**
 * Sin nada que hacer: espera (y pasea), de vez en cuando se entretiene con algo
 * y, a los dos minutos de no hacer nada, se duerme.
 */
async function rest($: StateDollar, since?: number) {
  const start = since ?? (await $.clock.now())
  // A veces viene un gato a hacerle compañía un rato.
  if (since === undefined && turn.catUntil < start && Math.random() < 0.25) turn.catUntil = start + 4 * 60_000
  const w = await setMood($, 'wait')
  $.clock.after(35_000, async () => {
    if (!(await isCurrent($, w))) return
    if ((await $.clock.now()) - start >= SLEEP_AFTER_MS) return void (await sleep($))
    // De noche, a veces se pone a pinchar.
    const now = await $.clock.now()
    const variant = pick([
      ...BORED_DAY,
      ...(isNight(now) ? ['dj', 'dj', 'dj', 'dj'] : []),
      ...(now < turn.catUntil ? ['yarn', 'yarn', 'yarn'] : []),
    ])
    const b = await setMood($, 'bored', variant)
    $.clock.after(7_000, async () => {
      if (await isCurrent($, b)) await rest($, start)
    })
  })
}

/** Pone `mood` y, pasados `ms`, vuelve a pensar (si hay turno) o a descansar. */
async function flash($: StateDollar, mood: Mood, ms: number, tool = '') {
  const s = await setMood($, mood, tool)
  $.clock.after(ms, async () => {
    if (!(await isCurrent($, s))) return
    if (turn.working) await setMood($, 'think')
    else await rest($)
  })
}

async function readContext($: StateDollar) {
  const pct = (await $.session.usage()).context.percent ?? 0
  await update($, flagsAtom, f => ({ ...f, ctx: Math.round(pct) }))
}

// Lo que se dibuja: el estado de ánimo, con los extras de cada momento.
async function look$($: StateDollar, birthday: string) {
  const { mood, tool } = await read($, moodAtom)
  const { lazy, ctx, music, acc, energyAt } = await read($, flagsAtom)
  const now = await $.clock.now()
  const date = new Date(now)
  const hour = date.getHours()
  const day = date.getDay() // 0 domingo, 1 lunes, 5 viernes
  wear.acc = acc
  wear.music = music && ['wait', 'think', 'write', 'search', 'bored', 'hammer'].includes(mood)
  wear.yawn = day === 1 && hour < 12
  wear.friday = day === 5 && hour >= 15 && hour < 21
  const energy = 100 - ((now - (energyAt || now)) / (BATTERY_HOURS * 3_600_000)) * 100
  wear.lowBattery = energy < 25 && !['pet', 'coffee', 'sleep'].includes(mood)
  wear.bubble = now < turn.bubbleUntil ? turn.bubble : ''
  night = isNight(now)
  wear.occasion = occasionOf(now, birthday)
  wear.tired = turn.working && now - turn.startedAt > 60_000
  wear.coffee = hour >= 7 && hour < 11 && ['wait', 'think', 'write', 'search'].includes(mood)
  wear.asleep = mood === 'sleep'
  wear.medal = turn.streak >= 10
  wear.pile = turn.readRun
  wear.cat = now < turn.catUntil
  wear.effort = EFFORT_SCALE[turn.effort] ?? 1
  wear.streak = daily.streak
  wear.plant = daily.plant
  wear.wilted = daily.wilted
  if (mood === 'bored') wear.bored = tool
  if (mood === 'emoji') wear.big = tool
  if (mood === 'coin') wear.coin = tool
  if (mood === 'dice') wear.dice = tool.split('+').map(n => parseInt(n, 10) || 1)
  wear.pieces = turn.turnFiles.length
  wear.move = mood === 'boogie' ? tool : ''
  wear.simon = mood === 'simon' ? tool : ''
  wear.flips = mood === 'flip' ? tool : ''
  wear.dream = mood === 'sleep' ? tool : ''
  wear.baby = !!daily.baby
  wear.gift = giftDay !== dayOf(now)
  wear.giftHat = now < turn.giftHatUntil
  const shown: Mood = lazy && (mood === 'wait' || mood === 'sleep' || mood === 'bored') ? 'hammock' : mood
  let label =
    shown === 'bored'
      ? (BORED[tool] ?? LABEL.bored)
      : tool && !['think', 'wait', 'sleep', 'party', 'detective'].includes(shown)
        ? `${LABEL[shown]} · ${tool}`
        : LABEL[shown]
  if (wear.medal) label += ` · 🏅 ${turn.streak} seguidas sin fallar`
  if (wear.tired) label += ' · ¡uf, qué turno!'
  if (ctx >= 60) label += ` · contexto al ${ctx} %`
  if (wear.cat && CAT_MOODS.has(shown)) label += ' · 🐱 tiene visita'
  if (wear.lowBattery) label += ' · 🪫 pila baja (/mascota mimar o un café)'
  if (wear.yawn && shown === 'wait') label += ' · lunes… 🥱'
  if (wear.bubble) label += ` · 💬 «${wear.bubble}»`
  if (shown === 'wait' && daily.streak >= 2) label += ` · 🔥 ${daily.streak} días seguidos`
  if (shown === 'wait' && daily.wilted) label += ' · 🥀 la planta te echaba de menos'
  if (shown === 'sleep' && wear.dream) label += ` · sueña con ${wear.dream}`
  if (wear.baby && (shown === 'wait' || shown === 'sleep')) label += ' · 🐣 con su bebé'
  if (petName && shown === 'wait') label = `${petName} · ${label}`
  return { shown, label, ctx }
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Las cifras de la sesión, para la foto del día. */
function statsLines(st: Stats, now: number): string[] {
  const mins = st.startedAt ? Math.max(1, Math.round((now - st.startedAt) / 60_000)) : 0
  const time = mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`
  return [
    `⏱️ ${time} de sesión · ${plural(st.turns, 'respuesta', 'respuestas')}`,
    `🔧 ${plural(st.tools, 'herramienta', 'herramientas')} · 🪓 ${plural(st.commands, 'comando', 'comandos')}`,
    `📝 ${plural(st.files.length, 'archivo tocado', 'archivos tocados')}`,
    `🧪 ${plural(st.tests, 'tanda de tests', 'tandas de tests')} (${st.testsOk} en verde)`,
  ]
}


export const register: Register = (on, options) => {
  const birthday = typeof options['cumpleanos'] === 'string' ? options['cumpleanos'] : ''
  const color = COLORS[typeof options['color'] === 'string' ? options['color'] : 'naranja'] ?? OR

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'mascota',
      description:
        'La mascota: juega · memoria · dados · moneda · adivina · baila · chiste · nombre · diario · foto · galleta · mimar · sombrero, pajarita o nada · logros; sin nada abre su panel',
    })
    void $.ui.close({ id: PANE })
    const now = await $.clock.now()
    await update($, statsAtom, st => (st.startedAt ? st : { ...st, startedAt: now }))
    await loadMemory($, now).catch(() => {})
    await loadDaily($, now).catch(() => {})
    await rest($)
    await checkAchievements($).catch(() => {})
    // En tu cumpleaños vienen los amigos a felicitarte.
    if (occasionOf(now, birthday) === 'bday') {
      await flash($, 'friends', 5000)
      await say($, '¡Feliz cumpleaños!', 6000)
    }
    // Una semana seguida: eclosiona el huevo.
    if (hatchedNow) {
      hatchedNow = false
      await flash($, 'hatch', 5000)
      await say($, '¡Ha nacido un bebé!', 6000)
      $.ui.toast('🐣 ¡7 días seguidos! Del huevo ha salido una mascota bebé.', { timeoutMs: 8000 })
    }
    return next(e)
  })

  on('command.run', { command: 'mascota' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    if (/^donde|^dónde|^pantalla/.test(arg)) {
      const list = await $.session.surfaces()
      return { text: `📱 Se dibuja en: ${list.length ? list.join(', ') : 'ninguna pantalla'}.` }
    }
    if (/^nombre|^name|^llamate|^llámate/.test(arg)) {
      const raw = e.args.trim().replace(/^\S+\s*/, '')
      const name = raw.replace(/[<>&"{}\\]/g, '').slice(0, 20).trim()
      if (!name) return { text: petName ? `🏷️ Se llama ${petName}. Para cambiarlo: /mascota nombre Pepito` : '🏷️ Aún no tiene nombre: /mascota nombre Pepito' }
      petName = name
      await $.store.set('nombre', name)
      await flash($, 'hello', 3000)
      await say($, `¡Me llamo ${name}!`)
      return { text: `🏷️ ¡Ahora se llama ${name}!` }
    }
    if (/^baila|^dance|^baile/.test(arg)) {
      const move = pick(MOVES)
      if (move === 'clásico') await flash($, 'dance', 4500)
      else await flash($, 'boogie', 4500, move)
      play($, 'boing', 0.4)
      return { text: `💃 ¡A bailar! Hoy toca: ${move}.` }
    }
    if (/^chiste|^joke/.test(arg)) {
      const [q, a] = pick(JOKES)
      await flash($, 'joke', 8500)
      await say($, q, 4200)
      $.clock.after(4300, async () => {
        await say($, a, 4200)
      })
      return { text: `🎤 ${q}\n…${a} 🥁` }
    }
    if (/^diario|^semana|^resumen/.test(arg)) {
      await flash($, 'plan', 3000)
      return { text: diaryText(await $.clock.now()) }
    }
    if (/^memoria|^simon/.test(arg)) {
      await startMemory($)
      return { text: '🧠 Memoria: fíjate en las luces y repítelas con los botones encima de la caja de escritura.' }
    }
    if (/^regalo|^gift/.test(arg)) {
      if (giftDay === dayOf(await $.clock.now())) return { text: '🎁 El regalo de hoy ya está abierto. ¡Mañana habrá otro!' }
      await openGift($)
      return { text: '🎁 ¡Regalo abierto!' }
    }
    if (/^galleta|^cookie|^comida/.test(arg)) {
      await flash($, 'eat', 4000)
      await say($, '¡Ñam ñam!')
      return { text: '🍪 ¡Ñam! Se ha comido la galleta.' }
    }
    if (/^mim|^caricia|^pet/.test(arg)) {
      await recharge($, 'pet')
      await say($, '¡Gracias! ♥')
      return { text: '♥ Mimos dados: pila recargada.' }
    }
    const accMatch = /^(sombrero|pajarita|nada|quitar)/.exec(arg)
    if (accMatch) {
      const which = accMatch[1] === 'quitar' ? 'nada' : (accMatch[1] as Accessory | 'nada')
      const now = await toggleAccessory($, which)
      await flash($, 'hello', 2000)
      return { text: now.length ? `👔 Lleva puesto: ${now.join(', ')}.` : '👔 Sin accesorios.' }
    }
    if (/^dado|^dice/.test(arg)) {
      const a = 1 + Math.floor(Math.random() * 6)
      const b = 1 + Math.floor(Math.random() * 6)
      await flash($, 'dice', 4000, `${a} + ${b}`)
      if (a === b) await say($, '¡Dobles!')
      return { text: `🎲 ${a} + ${b} = ${a + b}${a === b ? ' ¡Dobles!' : ''}` }
    }
    if (/^moneda|^coin|^cara|^cruz/.test(arg)) {
      const side = Math.random() < 0.5 ? 'cara' : 'cruz'
      await flash($, 'coin', 3500, side)
      return { text: `🪙 ¡${side === 'cara' ? 'Cara' : 'Cruz'}!` }
    }
    if (/^adivin|^guess/.test(arg)) {
      const n = parseInt(arg.replace(/\D+/g, ''), 10)
      if (!turn.secret || Number.isNaN(n)) {
        turn.secret = 1 + Math.floor(Math.random() * 10)
        turn.tries = 0
        await flash($, 'guess', 4000)
        return { text: '🔢 He pensado un número del 1 al 10. Tienes 3 intentos: /mascota adivina 7' }
      }
      turn.tries += 1
      if (n === turn.secret) {
        turn.secret = 0
        await flash($, 'friends', 4000)
        await say($, '¡Me has leído la mente!')
        return { text: `🎉 ¡Sí, era el ${n}! Lo has adivinado en ${turn.tries} ${turn.tries === 1 ? 'intento' : 'intentos'}.` }
      }
      if (turn.tries >= 3) {
        const was = turn.secret
        turn.secret = 0
        await flash($, 'laugh', 3000)
        return { text: `😝 ¡No! Era el ${was}. Otra vez: /mascota adivina` }
      }
      await flash($, 'guess', 3000)
      return { text: `${n < turn.secret ? '⬆️ Más alto' : '⬇️ Más bajo'}. Te quedan ${3 - turn.tries}.` }
    }
    if (/^logro|^medalla|^achiev/.test(arg)) {
      await $.ui.open({ id: PANE, title: '🏅 Logros de la mascota' })
      return { text: '🏅 Los logros están en el panel de la mascota.' }
    }
    if (/^jueg|^play|^piedra/.test(arg)) {
      await update($, gameAtom, (g): Game => ({ ...g, on: true, you: '', me: '', result: '¡Elige!' }))
      return { text: '🎮 Piedra, papel o tijera: elige encima de la caja de escritura.' }
    }
    if (/^foto|^photo/.test(arg)) {
      turn.photoUntil = (await $.clock.now()) + 8_000
      await flash($, 'pose', 8_000)
      await $.ui.open({ id: PANE, title: '📸 Foto del día' })
      return { text: '📸 ¡Foto del día! Mira el panel de la mascota.' }
    }
    await $.ui.open({ id: PANE, title: TITLE })
    return {
      text: 'Panel de la mascota abierto. Prueba también: /mascota juega, memoria, dados, moneda, adivina, baila, chiste, nombre, diario, regalo, foto, galleta, mimar, sombrero, pajarita o logros.',
    }
  })

  on('prompt.submit', async ($, e, next) => {
    const text = e.text
    turn.debug = DEBUG_PROMPT.test(text)
    turn.goodbye = BYE.test(text)
    if (LAZY_ON.test(text)) await update($, flagsAtom, f => ({ ...f, lazy: true }))
    if (LAZY_OFF.test(text)) await update($, flagsAtom, f => ({ ...f, lazy: false }))
    if (MUSIC_OFF.test(text)) await update($, flagsAtom, f => ({ ...f, music: false }))
    else if (MUSIC_ON.test(text)) await update($, flagsAtom, f => ({ ...f, music: true }))
    const emojis = text.match(EMOJI) ?? []
    // Estaba dormida: se despierta de un salto, despeinada.
    if (['sleep', 'bedtime'].includes((await read($, moodAtom)).mood)) await flash($, 'wakeup', 2500)
    else if (COFFEE_PROMPT.test(text)) await recharge($, 'coffee')
    else if (emojis.length >= 3) await flash($, 'emoji', 3000, emojis[0] ?? '')
    else if (LAUGH.test(text)) await flash($, 'laugh', 3500)
    else if (ANGRY.test(text)) await flash($, 'sorry', 3500)
    else if (isShouting(text)) await flash($, 'ears', 3000)
    else if (LOVE.test(text)) await flash($, 'love', 4000)
    else if (SLEEPY.test(text)) await flash($, 'sleepy', 3500)
    else if (SING.test(text)) await flash($, 'sing', 4000)
    else if (HELLO.test(text)) {
      await flash($, 'hello', 3000)
      if (petName) await say($, `¡Hola! Soy ${petName}`, 3000)
    } else if (THANKS.test(text)) {
      await flash($, 'dance', 4000)
      play($, 'boing', 0.4)
    } else if (QUESTION.test(text)) await flash($, 'hand', 2500)
    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (!e.agentId) {
      turn.working = true
      turn.readRun = 0
      turn.turnFiles = []
      turn.saidRefactor = false
      turn.searches = 0
      turn.sneezed = false
      const started = (turn.startedAt = await $.clock.now())
      // Turno largo: al minuto se pone la cinta y suda.
      $.clock.after(60_000, () => {
        if (turn.working && turn.startedAt === started) $.ui.invalidate('ui.render')
      })
      // Si está reaccionando a lo que escribiste, que termine.
      if (!PROMPT_MOODS.has((await read($, moodAtom)).mood)) await setMood($, 'think')
    }
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    if (e.tool === 'Skill' && 'skill' in e && typeof e.skill === 'string' && e.skill.includes('vago-mode'))
      await update($, flagsAtom, f => ({ ...f, lazy: !/off/i.test('args' in e && typeof e.args === 'string' ? e.args : '') }))
    if (QUIET.test(e.tool)) return next(e)
    let mood: Mood = isDeleting(e) ? 'scared' : moodForCall(e)
    turn.readRun = mood === 'search' ? turn.readRun + 1 : 0
    let tool: string = e.tool
    if (mood === 'search') turn.searches += 1
    if (mood === 'search' && turn.readRun >= 5) {
      mood = 'papers'
      tool = `${turn.readRun} archivos seguidos`
    }
    turn.sameRun = e.tool === turn.sameTool ? turn.sameRun + 1 : 1
    turn.sameTool = e.tool
    if (mood === 'hammer') play($, 'tink')
    await countTool($, e, mood).catch(() => {})
    // Varios archivos en el turno: va encajando las piezas del puzzle.
    if (mood === 'hammer' && turn.turnFiles.length >= 2) {
      mood = 'puzzle'
      tool = plural(turn.turnFiles.length, 'archivo', 'archivos')
    }
    // La misma herramienta una y otra vez: a la rueda del hámster.
    if (turn.sameRun >= 6 && ['hammer', 'search', 'papers', 'axe', 'web', 'puzzle', 'antenna'].includes(mood)) {
      mood = 'hamster'
      tool = `${turn.sameRun} × ${e.tool}`
    }
    let s = await setMood($, mood, tool)
    // Un comando que tarda: saca el reloj de arena.
    if (commandOf(e)) {
      $.clock.after(20_000, async () => {
        if (await isCurrent($, s)) s = await setMood($, 'hourglass', e.tool)
      })
    }
    const ran = await next(e)
    const failed = ran.deny === undefined && ran.isError === true
    if (failed) {
      turn.streak = 0
      turn.failRun += 1
      play($, 'oops', 0.4)
    } else {
      turn.streak += 1
      turn.failRun = 0
    }
    // Un archivo enorme: se le doblan las patas.
    const lines = /"totalLines":(\d+)/.exec(e.tool === 'Read' && !failed ? JSON.stringify(ran.result ?? '') : '')
    const heavy = Number(lines?.[1] ?? 0) > 1500
    if (mood === 'test') {
      // Si antes fallaban, saca el gusanito de la pantalla y lo lanza fuera.
      await flash($, failed ? 'testfail' : turn.lastTestFailed ? 'worm' : 'testok', 3000, e.tool)
      if (failed) counters.green = 0
      else {
        play($, 'boing', 0.4)
        counters.green += 1
        await update($, statsAtom, st => ({ ...st, testsOk: st.testsOk + 1 }))
        if (turn.lastTestFailed) {
          counters.bugs += 1
          await say($, '¡Otro bug cazado!')
        }
      }
      turn.lastTestFailed = failed
    } else if (failed) {
      if (turn.failRun >= 3) await flash($, 'fire', 2500, `${turn.failRun} fallos seguidos`)
      else await flash($, turn.lastFail === e.tool ? 'confused' : 'dizzy', 2000, e.tool)
      if (Math.random() < 0.3) await say($, pick(['Eso no lo vi venir', 'Vaya…', 'Otra vez será']))
    } else if (heavy) await flash($, 'heavy', 2500, `${lines?.[1]} líneas`)
    else if (mood === 'travel') await flash($, 'back', 2500, e.tool)
    else if (turn.searches >= 12 && !turn.sneezed) {
      // Tanto archivo viejo levanta polvo.
      turn.sneezed = true
      await flash($, 'sneeze', 2000)
    } else if (await isCurrent($, s)) await setMood($, 'think')
    turn.lastFail = failed ? e.tool : ''
    if (turn.turnFiles.length >= 5 && !turn.saidRefactor) {
      turn.saidRefactor = true
      await say($, 'Esto huele a refactor')
    }
    await checkAchievements($).catch(() => {})
    return ran
  }).catch(($, e, next) => next(e))

  // La app te pide permiso para una herramienta: levanta el cartel.
  on('classic.PermissionRequest', async ($, e, next) => {
    await setMood($, 'please', e.tool_name)
    return next(e)
  })

  // Mientras Claude redacta texto, el bicho escribe; si vuelve a pensar, piensa.
  on('turn.step', async function* ($, e, next) {
    if (e.agentId) return yield* next(e)
    turn.effort = typeof e.effort === 'string' ? e.effort : typeof e.effort === 'number' ? 'high' : ''
    let shown: Mood | undefined
    for await (const chunk of next(e)) {
      const want: Mood | undefined =
        chunk.kind === 'text' && chunk.text.trim() !== '' ? 'write' : chunk.kind === 'thinking' ? 'think' : undefined
      if (want && want !== shown) {
        shown = want
        const cur = (await read($, moodAtom)).mood
        if (cur !== want && !PROMPT_MOODS.has(cur) && !(want === 'think' && cur === 'detective')) await setMood($, want)
      }
      yield chunk
    }
  })

  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    if (e.agentId) return done
    turn.working = false
    const fixedBug = turn.debug && turn.turnFiles.length > 0
    turn.debug = false
    await readContext($).catch(() => {})
    const now = await $.clock.now()
    await update($, statsAtom, st => ({ ...st, turns: st.turns + 1 }))
    dayStats(now).turns += 1
    await saveWeek($, now).catch(() => {})
    // Sesión larga: una vez, avisa de que hay foto del día.
    const st = await read($, statsAtom)
    if (!st.toasted && st.startedAt && now - st.startedAt > 60 * 60_000 && st.tools >= 30) {
      await update($, statsAtom, x => ({ ...x, toasted: true }))
      $.ui.toast('📸 ¡Vaya sesión! Escribe /mascota foto para la foto del día.', { timeoutMs: 8000 })
    }
    // Una respuesta que gasta muchos tokens: se echa las manos a la cabeza.
    const u = e.usage
    const fresh = u ? u.input_tokens + (u.cache_creation_input_tokens ?? 0) : 0
    const costly = !!u && (u.output_tokens > 8000 || fresh > 80_000)
    if (e.isAborted) {
      await flash($, 'oops', 2500)
      play($, 'oops', 0.4)
    } else if (costly && !turn.goodbye) {
      await flash($, 'money', 3000, `${Math.round((fresh + (u?.output_tokens ?? 0)) / 1000)} mil tokens`)
      play($, 'oops', 0.3)
    } else if (turn.goodbye) {
      // Te despides: gorro de dormir, apaga la lámpara y a dormir.
      turn.goodbye = false
      const b = await setMood($, 'bedtime')
      $.clock.after(4_000, async () => {
        if (!(await isCurrent($, b))) return
        await sleep($)
        wear.nightcap = true
        $.ui.invalidate('ui.render')
      })
    } else if (fixedBug) {
      // Arreglado un fallo: saca el gusanito y lo lanza fuera.
      counters.bugs += 1
      await flash($, 'worm', 3000)
      play($, 'boing', 0.4)
      await say($, '¡Bug fuera!')
      await checkAchievements($).catch(() => {})
    } else if (st.turns > 0 && st.turns % 100 === 0) {
      // Cada 100 respuestas en la sesión: voltereta.
      await flash($, 'flip', 3500, `${st.turns} respuestas`)
      play($, 'boing', 0.4)
      await say($, `¡${st.turns} respuestas!`)
    } else if (now - turn.startedAt > 120_000) {
      // Turno largo: a estirar.
      await flash($, 'yoga', 4000)
      await say($, '¡Uf, lo logramos!')
    } else {
      await flash($, 'party', 3000)
      play($, 'boing', 0.4)
      if (Math.random() < 0.2) await say($, pick(PARTY_LINES))
    }
    return done
  })

  on('session.compact', async ($, e, next) => {
    const done = await next(e)
    if (!e.agentId && !('skip' in done && done.skip)) {
      await readContext($).catch(() => {})
      await flash($, 'deflate', 2600)
    }
    return done
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const els = $.ui.resolve(e)
    const { shown, label, ctx } = await look$($, birthday)
    const game = await read($, gameAtom)
    const { Box, Text, Button } = els
    // La partida: botones para elegir y el marcador.
    const board = game.on ? (
      <Box flexDirection="row" alignItems="center">
        {HANDS.map(hand => (
          <Button key={`rps-${hand}`} label={`${HAND_ICON[hand]} ${hand}`} onPress={() => playRound($, hand)} />
        ))}
        <Button key="rps-salir" label="Salir" role="dismiss" onPress={() => endGame($)} />
        <Text dimColor>
          {' '}
          {game.you && game.me ? `Tú ${HAND_ICON[game.you]} · Yo ${HAND_ICON[game.me]} → ` : ''}
          {game.result} ({game.wins}-{game.losses}
          {game.ties ? `, ${game.ties} empates` : ''})
        </Text>
      </Box>
    ) : null
    // Memoria: un botón por color, mientras no esté enseñando la secuencia.
    const memory = await read($, memoryAtom)
    const simon = memory.on ? (
      <Box flexDirection="row" alignItems="center">
        {SIMON.map(c => (
          <Button key={`simon-${c}`} label={SIMON_ICON[c] ?? c} onPress={() => pressSimon($, c)} />
        ))}
        <Button key="simon-salir" label="Salir" role="dismiss" onPress={() => endMemory($)} />
        <Text dimColor>
          {' '}
          {memory.showing ? '👀 Mira…' : `Tu turno (${memory.pos}/${memory.seq.length})`} · ronda {memory.seq.length}
          {memory.best ? ` · récord ${memory.best}` : ''}
        </Text>
      </Box>
    ) : null
    // El regalo del día, sin abrir.
    const gift =
      wear.gift && !memory.on && !game.on ? (
        <Box flexDirection="row">
          <Button key="gift" label="🎁 Abrir el regalo de hoy" onPress={() => openGift($)} />
        </Box>
      ) : null
    if ('Svg' in els) {
      const { Svg } = els
      return (
        <Box flexDirection="column">
          <Box flexDirection="row" alignItems="center">
            <Svg source={svg(shown, ctx, true, color)} alt={label} isInteractive width={288} height={64} />
            <Text dimColor> {label}</Text>
          </Box>
          {board}
          {simon}
          {gift}
        </Box>
      )
    }
    return (
      <Box flexDirection="column">
        <Box>
          <Text color={color}>{ASCII[shown]} </Text>
          <Text dimColor>{label}</Text>
        </Box>
        {board}
        {simon}
        {gift}
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const els = $.ui.resolve(e)
    const { shown, label, ctx } = await look$($, birthday)
    const now = await $.clock.now()
    const have = await read($, achievementsAtom)
    const lines = [
      ...statsLines(await read($, statsAtom), now),
      `🏅 Logros (${have.length}/${ACHIEVEMENTS.length}):`,
      ...ACHIEVEMENTS.map(a => `  ${have.includes(a.id) ? "✅" : "🔒"} ${a.name}`),
    ]
    const posing = now < turn.photoUntil
    const { Box, Text } = els
    if ('Svg' in els) {
      const { Svg } = els
      return (
        <Box flexDirection="column" alignItems="center">
          <Svg source={svg(posing ? 'pose' : shown, ctx, false, color)} alt={label} isInteractive width={210} height={140} />
          <Text dimColor>{posing ? LABEL.pose : label}</Text>
          <Text bold>Esta sesión</Text>
          {lines.map(l => (
            <Text>{l}</Text>
          ))}
        </Box>
      )
    }
    return (
      <Box flexDirection="column">
        <Text color={color}>{ASCII[posing ? 'pose' : shown]}</Text>
        <Text dimColor>{label}</Text>
        <Text bold>Esta sesión</Text>
        {lines.map(l => (
          <Text>{l}</Text>
        ))}
      </Box>
    )
  })
}
