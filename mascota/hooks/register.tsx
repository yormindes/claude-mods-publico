import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Accessory, Flags, Game, Hand, Mood, MascotState, Stats } from '../types'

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

function moodForCall(e: { tool: string }): Mood {
  const tool = e.tool
  const cmd = commandOf(e)
  if (cmd) {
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
}

const BORED: Record<string, string> = {
  yoyo: 'Jugando al yoyó',
  gum: 'Haciendo pompas de chicle',
  book: 'Leyendo un libro',
  dj: '🎧 Pinchando en modo DJ',
}

// Lo que dices cambia su cara (de más a menos prioridad).
const LAUGH = /(j[aeiou]){2,}|\bxd+\b|\blol\b|😂|🤣/i
const ANGRY = /\b(mal|otra vez|fatal|joder|mierda|wtf|qu[eé] haces|no es eso|as[ií] no|para ya)\b/i
const HELLO = /^\s*(hola|holi|buenas|buenos d[ií]as|buenas tardes|hey|hello|hi)\b/i
const BYE = /\b(adi[oó]s|buenas noches|hasta luego|hasta ma[nñ]ana|chao|bye|me voy a dormir)\b/i
const isShouting = (t: string) => {
  const letters = t.replace(/[^a-zA-ZÁÉÍÓÚÑáéíóúñ]/g, '')
  return letters.length >= 8 && letters.replace(/[^A-ZÁÉÍÓÚÑ]/g, '').length / letters.length > 0.7
}
const PROMPT_MOODS = new Set<Mood>(['dance', 'laugh', 'sorry', 'hello', 'coffee', 'wakeup', 'emoji'])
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
.bob{animation:bob 1.6s ease-in-out infinite}
.blink{animation:blink 4s infinite;transform-origin:100px 68px}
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
.jump{animation:hop .9s ease-in-out infinite}
.conf{animation:fall 1.8s linear infinite;transform-box:fill-box;transform-origin:center}
.shake{animation:shake .25s infinite}
.orbit{animation:orbit 1.2s linear infinite;transform-origin:100px 38px}
.wave{animation:wave 1s ease-in-out infinite;transform-origin:147px 80px}
@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@keyframes blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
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
.sign{animation:bob 1s ease-in-out infinite}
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
.groove{animation:bob .5s ease-in-out infinite}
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
`

const EYES = {
  open: `<g class="blink"><rect x="78" y="60" width="8" height="16" fill="${DK}"/><rect x="114" y="60" width="8" height="16" fill="${DK}"/></g>`,
  closed: `<rect x="76" y="70" width="12" height="3" fill="${DK}"/><rect x="112" y="70" width="12" height="3" fill="${DK}"/>`,
  happy: `<polyline points="76,72 82,63 88,72" stroke="${DK}" stroke-width="4" fill="none"/><polyline points="112,72 118,63 124,72" stroke="${DK}" stroke-width="4" fill="none"/>`,
  cross: `<g stroke="${DK}" stroke-width="3"><line x1="76" y1="62" x2="88" y2="74"/><line x1="88" y1="62" x2="76" y2="74"/><line x1="112" y1="62" x2="124" y2="74"/><line x1="124" y1="62" x2="112" y2="74"/></g>`,
  wide: `<rect x="74" y="56" width="16" height="22" fill="#fff"/><rect x="78" y="62" width="8" height="10" fill="${DK}"/><rect x="110" y="56" width="16" height="22" fill="#fff"/><rect x="114" y="62" width="8" height="10" fill="${DK}"/>`,
  puppy: `<rect x="74" y="58" width="14" height="18" fill="${DK}"/><rect x="76" y="60" width="5" height="5" fill="#fff"/><rect x="112" y="58" width="14" height="18" fill="${DK}"/><rect x="114" y="60" width="5" height="5" fill="#fff"/>`,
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

const leg = (x: number) => `<rect x="${x}" y="100" width="8" height="16" fill="${OR}"/>`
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
}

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
    `<rect x="60" y="50" width="80" height="50" fill="${OR}"/>` +
    `<g class="${armL}"><rect x="46" y="${y}" width="14" height="14" fill="${OR}"/></g>` +
    `<g class="${armR}"><rect x="140" y="${y}" width="14" height="14" fill="${OR}"/></g>` +
    eyesFor(eyes) +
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

const SHADOW = `<ellipse cx="100" cy="120" rx="44" ry="5" fill="rgba(0,0,0,.18)"/>`
const MINI_DEF = `<defs><g id="cl">${creature({})}</g></defs>`

function scene(mood: Mood): string {
  switch (mood) {
    case 'sleep':
      return (
        SHADOW +
        `<g class="breathe">${creature({ eyes: EYES.closed })}</g>` +
        `<text x="140" y="48" class="z">z</text><text x="146" y="44" class="z z2">Z</text><text x="152" y="40" class="z z3">z</text>`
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
        `<g transform="translate(160 40) scale(${k.toFixed(2)}) translate(-160 -40)">` +
        `<circle cx="148" cy="42" r="3" fill="#fff" stroke="#bbb"/><circle cx="158" cy="33" r="5" fill="#fff" stroke="#bbb"/>` +
        `<ellipse cx="182" cy="18" rx="24" ry="13" fill="#fff" stroke="#bbb"/>` +
        `<circle cx="172" cy="18" r="3" fill="#888" class="d1"/><circle cx="182" cy="18" r="3" fill="#888" class="d2"/><circle cx="192" cy="18" r="3" fill="#888" class="d3"/></g>` +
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
        `<rect x="170" y="80" width="34" height="9" fill="#8B5A2B"/><rect x="185" y="68" width="3" height="12" fill="#9aa0a6"/>` +
        `<g class="spark" stroke="#FFC83D" stroke-width="3"><line x1="186" y1="62" x2="186" y2="52"/><line x1="192" y1="64" x2="200" y2="57"/><line x1="180" y1="64" x2="172" y2="57"/></g>` +
        `<g class="thud">${creature({ eyes: look(4, 2) })}</g>` +
        `<g class="hammer"><rect x="148" y="38" width="5" height="36" fill="#8B5A2B"/><rect x="138" y="28" width="26" height="12" fill="#9aa0a6"/><rect x="138" y="28" width="26" height="3" fill="#c4c8cc"/></g>`
      )
    case 'search':
      return (
        SHADOW +
        creature({ eyes: `<g class="eyescan">${EYES.open}</g>` }) +
        `<g class="scan"><line x1="111" y1="79" x2="126" y2="94" stroke="#6b4a2b" stroke-width="6"/>` +
        `<circle cx="100" cy="68" r="15" fill="rgba(170,215,255,.35)" stroke="#555" stroke-width="4"/></g>`
      )
    case 'type':
      return (
        SHADOW +
        creature({ eyes: look(0, 4), armL: 'tapL', armR: 'tapR' }) +
        `<rect x="72" y="82" width="56" height="22" fill="#2b2b2b"/>` +
        `<rect x="77" y="87" width="22" height="3" fill="#6fdc8c"/><rect x="77" y="93" width="34" height="3" fill="#6fdc8c"/>` +
        `<rect x="77" y="99" width="5" height="3" fill="#6fdc8c" class="cursor"/>` +
        `<rect x="64" y="104" width="72" height="5" fill="#9aa0a6"/>`
      )
    case 'web':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: look(5, -2) })}</g>` +
        `<circle cx="178" cy="58" r="17" fill="#5b9bd5"/>` +
        `<rect x="168" y="48" width="9" height="7" fill="#7cc576"/><rect x="180" y="60" width="10" height="8" fill="#7cc576"/>` +
        `<line x1="161" y1="58" x2="195" y2="58" stroke="#fff" stroke-width="1.5"/>` +
        `<ellipse cx="178" cy="58" rx="8" ry="17" fill="none" stroke="#fff" stroke-width="1.5" class="meridian"/>`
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
      const colors = ['#FFC83D', '#5b9bd5', '#7cc576', '#e86a92', '#b28cf0']
      const conf = [18, 44, 70, 130, 156, 182, 30, 168]
        .map(
          (x, i) =>
            `<rect x="${x}" y="0" width="5" height="8" fill="${colors[i % colors.length]}" class="conf" style="animation-delay:${(i * 0.23).toFixed(2)}s"/>`,
        )
        .join('')
      return SHADOW + conf + `<g class="jump">${creature({ eyes: EYES.happy, armsUp: true })}</g>`
    }
    case 'dizzy':
      return (
        SHADOW +
        `<g class="shake">${creature({ eyes: EYES.cross })}</g>` +
        `<g class="orbit"><circle cx="80" cy="38" r="4" fill="#FFC83D"/><circle cx="120" cy="38" r="4" fill="#FFC83D"/><circle cx="100" cy="30" r="3" fill="#FFE08A"/></g>`
      )
    case 'write':
      return (
        SHADOW +
        `<g class="bob">${creature({ eyes: look(4, 4), armR: 'tapR' })}</g>` +
        `<rect x="136" y="80" width="58" height="36" fill="#fafafa" stroke="#d0d0d0"/>` +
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
        `<g class="boom" stroke="#FFC83D" stroke-width="3"><line x1="172" y1="80" x2="164" y2="72"/><line x1="182" y1="76" x2="182" y2="66"/><line x1="192" y1="80" x2="200" y2="72"/></g>` +
        `<g class="bob">${creature({ eyes: look(4, 0), armR: 'throw' })}</g>` +
        `<g class="fly"><g class="spinaxe"><rect x="138" y="46" width="4" height="26" fill="#8B5A2B"/>` +
        `<polygon points="142,46 155,42 157,55 142,53" fill="#b8bec4"/><polygon points="155,42 157,55 159,48" fill="#e6eaee"/></g></g>`
      )
    case 'test':
    case 'testok':
    case 'testfail': {
      const liquid = mood === 'testfail' ? '#e5484d' : '#8be08b'
      const flask =
        `<rect x="164" y="64" width="10" height="18" fill="#dff1fb" stroke="#8890aa"/>` +
        `<polygon points="164,82 174,82 188,112 150,112" fill="#dff1fb" stroke="#8890aa"/>` +
        `<polygon points="157,97 181,97 188,112 150,112" fill="${liquid}"/>`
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
        `<g class="launch"><polygon points="178,60 168,76 168,104 188,104 188,76" fill="#eee" stroke="#999"/>` +
        `<circle cx="178" cy="82" r="5" fill="#5b9bd5" stroke="#999"/><polygon points="168,92 160,106 168,104" fill="#e5484d"/><polygon points="188,92 196,106 188,104" fill="#e5484d"/>` +
        `<g class="flame"><polygon points="170,104 186,104 178,122" fill="#FFC83D"/><polygon points="174,104 182,104 178,114" fill="#e5484d"/></g></g>`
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
  const cat = wear.cat && CAT_MOODS.has(mood) ? catAt(wide ? 560 : 168, mood === 'sleep') : ''
  const out =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 140" width="${w}" height="140"><style>${CSS}</style>` +
    (wear.occasion === 'halloween' ? PUMPKIN : '') +
    cat +
    (wide ? plantSvg(596, wear.plant, wear.wilted) + streakSvg(wear.streak) : '') +
    `<g class="root"><g class="${walking ? 'walk' : ''}">` +
    `<g transform="translate(100 116) scale(${s.toFixed(3)}) translate(-100 -116)">${scene(mood)}${bubbleSvg(wear.bubble)}</g></g></g>` +
    HEART +
    `</svg>`
  // El color elegido sustituye al naranja de siempre.
  return color === OR ? out : out.split(OR).join(color)
}

/** El bocadillo con lo que dice, encima de la cabeza (el texto va escapado). */
function bubbleSvg(text: string) {
  if (!text) return ''
  const safe = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const w = Math.min(200, 16 + text.length * 6.4)
  return (
    `<g class="bubble"><rect x="112" y="2" width="${w.toFixed(0)}" height="22" rx="10" fill="#fff" stroke="#bbb"/>` +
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
}

const EFFORT_SCALE: Record<string, number> = { low: 0.8, medium: 1, high: 1.2, xhigh: 1.35, max: 1.5 }
const EMOJI = /\p{Extended_Pictographic}/gu

// ---------- cada día: racha y planta (para siempre, en $.store) ----------

type Daily = { last: string; streak: number; plant: number; wilted: boolean }
const daily: Daily = { last: '', streak: 0, plant: 0, wilted: false }

const dayOf = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)

/** El primer uso de cada día suma a la racha y riega la planta; tras una semana sin venir, se mustia. */
async function loadDaily($: StateDollar, now: number) {
  const saved = (await $.store.get('diario')) as Partial<Daily> | undefined
  Object.assign(daily, { last: '', streak: 0, plant: 0, wilted: false }, saved ?? {})
  const today = dayOf(now)
  if (daily.last === today) return
  const gap = daily.last ? daysBetween(daily.last, today) : 0
  daily.streak = gap === 1 ? daily.streak + 1 : 1
  daily.wilted = gap >= 7
  daily.plant = daily.wilted ? Math.max(1, daily.plant - 2) : Math.min(10, daily.plant + 1)
  daily.last = today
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
  await setMood($, 'sleep')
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
    const variant = pick(isNight(await $.clock.now()) ? ['yoyo', 'gum', 'book', 'dj', 'dj'] : ['yoyo', 'gum', 'book'])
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
        'La mascota: juega · dados · moneda · adivina · foto · galleta · mimar · sombrero, pajarita o nada · logros; sin nada abre su panel',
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
    return next(e)
  })

  on('command.run', { command: 'mascota' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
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
      text: 'Panel de la mascota abierto. Prueba también: /mascota juega, dados, moneda, adivina, foto, galleta, mimar, sombrero, pajarita o logros.',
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
    else if (ANGRY.test(text) || isShouting(text)) await flash($, 'sorry', 3500)
    else if (HELLO.test(text)) await flash($, 'hello', 3000)
    else if (THANKS.test(text)) {
      await flash($, 'dance', 4000)
      play($, 'boing', 0.4)
    }
    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (!e.agentId) {
      turn.working = true
      turn.readRun = 0
      turn.turnFiles = []
      turn.saidRefactor = false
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
    if (mood === 'search' && turn.readRun >= 5) {
      mood = 'papers'
      tool = `${turn.readRun} archivos seguidos`
    }
    if (mood === 'hammer') play($, 'tink')
    await countTool($, e, mood).catch(() => {})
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
      play($, 'oops', 0.4)
    } else turn.streak += 1
    // Un archivo enorme: se le doblan las patas.
    const lines = /"totalLines":(\d+)/.exec(e.tool === 'Read' && !failed ? JSON.stringify(ran.result ?? '') : '')
    const heavy = Number(lines?.[1] ?? 0) > 1500
    if (mood === 'test') {
      await flash($, failed ? 'testfail' : 'testok', 2500, e.tool)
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
      await flash($, turn.lastFail === e.tool ? 'confused' : 'dizzy', 2000, e.tool)
      if (Math.random() < 0.3) await say($, pick(['Eso no lo vi venir', 'Vaya…', 'Otra vez será']))
    } else if (heavy) await flash($, 'heavy', 2500, `${lines?.[1]} líneas`)
    else if (mood === 'travel') await flash($, 'back', 2500, e.tool)
    else if (await isCurrent($, s)) await setMood($, 'think')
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
    turn.debug = false
    await readContext($).catch(() => {})
    const now = await $.clock.now()
    await update($, statsAtom, st => ({ ...st, turns: st.turns + 1 }))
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
    } else {
      await flash($, 'party', 3000)
      play($, 'boing', 0.4)
      if (now - turn.startedAt > 120_000) await say($, '¡Uf, lo logramos!')
      else if (Math.random() < 0.2) await say($, pick(PARTY_LINES))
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
    if ('Svg' in els) {
      const { Svg } = els
      return (
        <Box flexDirection="column">
          <Box flexDirection="row" alignItems="center">
            <Svg source={svg(shown, ctx, true, color)} alt={label} isInteractive width={288} height={64} />
            <Text dimColor> {label}</Text>
          </Box>
          {board}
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
