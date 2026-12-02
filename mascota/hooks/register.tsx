import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Mood, MascotState } from '../types'

const PANE = 'mascota'
const TITLE = 'Mascota'
const SLEEP_AFTER_MS = 120_000

const moodAtom = atom(
  { plugin: 'mascota', key: 'mood' } as const,
  { mood: 'wait', tool: '', seq: 0 } as MascotState,
  { shape: 'mood-1' },
)

// ---------- qué animación toca a cada herramienta ----------

const QUIET = /^(mcp__ccd_turn__|mcp__ccd_session__mark_chapter|TodoWrite|ReadNotifications)/

function moodForTool(tool: string): Mood {
  if (/^(Agent|Task|SendMessage)$/.test(tool)) return 'agent'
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
}

const THANKS = /\b(gracias|thanks?|thx|grax|merci)\b/i
const DELETE_CMD =
  /(^|[\s;&|(])(rm|del|erase|rmdir|rd|Remove-Item|ri)\s|git\s+(clean|reset\s+--hard)|git\s+push\s+.*--force/i
const DELETE_TOOL = /delete|trash|remove/i

function isDeleting(e: { tool: string }): boolean {
  if (DELETE_TOOL.test(e.tool)) return true
  const cmd = 'command' in e && typeof e.command === 'string' ? e.command : ''
  return cmd !== '' && DELETE_CMD.test(cmd)
}

const isNight = (ms: number) => {
  const h = new Date(ms).getHours()
  return h >= 21 || h < 7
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
`

const EYES = {
  open: `<g class="blink"><rect x="78" y="60" width="8" height="16" fill="${DK}"/><rect x="114" y="60" width="8" height="16" fill="${DK}"/></g>`,
  closed: `<rect x="76" y="70" width="12" height="3" fill="${DK}"/><rect x="112" y="70" width="12" height="3" fill="${DK}"/>`,
  happy: `<polyline points="76,72 82,63 88,72" stroke="${DK}" stroke-width="4" fill="none"/><polyline points="112,72 118,63 124,72" stroke="${DK}" stroke-width="4" fill="none"/>`,
  cross: `<g stroke="${DK}" stroke-width="3"><line x1="76" y1="62" x2="88" y2="74"/><line x1="88" y1="62" x2="76" y2="74"/><line x1="112" y1="62" x2="124" y2="74"/><line x1="124" y1="62" x2="112" y2="74"/></g>`,
  wide: `<rect x="74" y="56" width="16" height="22" fill="#fff"/><rect x="78" y="62" width="8" height="10" fill="${DK}"/><rect x="110" y="56" width="16" height="22" fill="#fff"/><rect x="114" y="62" width="8" height="10" fill="${DK}"/>`,
}
// Gafas de sol de noche: sustituyen a los ojos abiertos.
const GLASSES =
  `<rect x="70" y="59" width="24" height="14" fill="#111"/><rect x="106" y="59" width="24" height="14" fill="#111"/>` +
  `<rect x="94" y="62" width="12" height="3" fill="#111"/><rect x="60" y="61" width="10" height="3" fill="#111"/><rect x="130" y="61" width="10" height="3" fill="#111"/>` +
  `<rect x="73" y="61" width="7" height="3" fill="#fff" opacity=".55"/><rect x="109" y="61" width="7" height="3" fill="#fff" opacity=".55"/>`
const NO_GLASSES = new Set([EYES.closed, EYES.cross, EYES.wide])
let night = false
const look = (dx: number, dy = 0, cls = '') =>
  `<g transform="translate(${dx},${dy})"><g class="${cls}">${EYES.open}</g></g>`

const LEGS = [66, 82, 110, 126]
  .map(x => `<rect x="${x}" y="100" width="8" height="16" fill="${OR}"/>`)
  .join('')

type Parts = { eyes?: string; armL?: string; armR?: string; armsUp?: boolean }

function creature({ eyes = EYES.open, armL = '', armR = '', armsUp = false }: Parts) {
  const y = armsUp ? 46 : 66
  return (
    LEGS +
    `<rect x="60" y="50" width="80" height="50" fill="${OR}"/>` +
    `<g class="${armL}"><rect x="46" y="${y}" width="14" height="14" fill="${OR}"/></g>` +
    `<g class="${armR}"><rect x="140" y="${y}" width="14" height="14" fill="${OR}"/></g>` +
    (night && !NO_GLASSES.has(eyes) ? GLASSES : eyes)
  )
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
    case 'think':
      return (
        SHADOW +
        `<circle cx="148" cy="42" r="3" fill="#fff" stroke="#bbb"/><circle cx="158" cy="33" r="5" fill="#fff" stroke="#bbb"/>` +
        `<ellipse cx="182" cy="18" rx="24" ry="13" fill="#fff" stroke="#bbb"/>` +
        `<circle cx="172" cy="18" r="3" fill="#888" class="d1"/><circle cx="182" cy="18" r="3" fill="#888" class="d2"/><circle cx="192" cy="18" r="3" fill="#888" class="d3"/>` +
        `<g class="bob">${creature({ eyes: look(3, -3) })}</g>`
      )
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

const svg = (mood: Mood) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 140" width="210" height="140"><style>${CSS}</style>${scene(mood)}</svg>`

const ASCII: Record<Mood, string> = {
  sleep: '( -_- ) zZ', wait: '( o_o )/', think: '( o_o ) ...', hammer: '( o_o )--T',
  search: '( O_o )-o', type: '( o_o )[__]', web: '( o_o ) (@)', agent: 'o ( o_o ) o',
  party: '\\( ^_^ )/', dizzy: '( x_x ) *', dance: '♪ \\( ^_^ )/ ♪', scared: '( O_O ) !!', write: '( o_o )_/ ~~~', axe: '( o_o )--> [ENTER]',
}

// ---------- estado ----------

type StateDollar = Parameters<typeof read>[0]

async function setMood($: StateDollar, mood: Mood, tool = ''): Promise<number> {
  let seq = 0
  await update($, moodAtom, cur => {
    seq = cur.seq + 1
    return { mood, tool, seq }
  })
  return seq
}

const isCurrent = async ($: StateDollar, seq: number) => (await read($, moodAtom)).seq === seq

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'mascota', description: 'Abre el panel de la mascota' })
    // Ahora vive encima de la caja de escritura; el panel queda para /mascota.
    void $.ui.close({ id: PANE })
    const s = await setMood($, 'wait')
    $.clock.after(SLEEP_AFTER_MS, async () => {
      if (await isCurrent($, s)) await setMood($, 'sleep')
    })
    return next(e)
  })

  on('command.run', { command: 'mascota' }, async $ => {
    await $.ui.open({ id: PANE, title: TITLE })
    return { text: 'Panel de la mascota abierto.' }
  })

  let working = false

  on('prompt.submit', async ($, e, next) => {
    if (THANKS.test(e.text)) {
      const d = await setMood($, 'dance')
      $.clock.after(4000, async () => {
        if (await isCurrent($, d)) await setMood($, working ? 'think' : 'wait')
      })
    }
    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (!e.agentId) {
      working = true
      // Si está bailando por un "gracias", que termine el baile.
      if ((await read($, moodAtom)).mood !== 'dance') await setMood($, 'think')
    }
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    if (QUIET.test(e.tool)) return next(e)
    const mood: Mood = isDeleting(e) ? 'scared' : moodForTool(e.tool)
    if (mood === 'hammer') void $.audio.play({ asset: 'sounds/tink.wav' }, { gain: 0.5 }).catch(() => {})
    const s = await setMood($, mood, e.tool)
    const ran = await next(e)
    if (ran.deny === undefined && ran.isError === true) {
      const d = await setMood($, 'dizzy', e.tool)
      $.clock.after(1800, async () => {
        if (await isCurrent($, d)) await setMood($, 'think')
      })
    } else if (await isCurrent($, s)) {
      await setMood($, 'think')
    }
    return ran
  }).catch(($, e, next) => next(e))

  // Mientras Claude redacta texto, el bicho escribe; si vuelve a pensar, piensa.
  on('turn.step', async function* ($, e, next) {
    if (e.agentId) return yield* next(e)
    let shown: Mood | undefined
    for await (const chunk of next(e)) {
      const want: Mood | undefined =
        chunk.kind === 'text' && chunk.text.trim() !== '' ? 'write' : chunk.kind === 'thinking' ? 'think' : undefined
      if (want && want !== shown) {
        shown = want
        const cur = (await read($, moodAtom)).mood
        if (cur !== want && cur !== 'dance') await setMood($, want)
      }
      yield chunk
    }
  })

  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    if (e.agentId) return done
    working = false
    if (e.isAborted) {
      await setMood($, 'wait')
      return done
    }
    const p = await setMood($, 'party')
    $.clock.after(3000, async () => {
      if (!(await isCurrent($, p))) return
      const w = await setMood($, 'wait')
      $.clock.after(SLEEP_AFTER_MS, async () => {
        if (await isCurrent($, w)) await setMood($, 'sleep')
      })
    })
    return done
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const els = $.ui.resolve(e)
    const { mood, tool } = await read($, moodAtom)
    night = isNight(await $.clock.now())
    const label = tool && !['think', 'wait', 'sleep', 'party'].includes(mood) ? `${LABEL[mood]} · ${tool}` : LABEL[mood]
    const { Box, Text } = els
    if ('Svg' in els) {
      const { Svg } = els
      return (
        <Box flexDirection="row" alignItems="center">
          <Svg source={svg(mood)} alt={label} isInteractive width={96} height={64} />
          <Text dimColor> {label}</Text>
        </Box>
      )
    }
    return (
      <Box>
        <Text color={OR}>{ASCII[mood]} </Text>
        <Text dimColor>{label}</Text>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const els = $.ui.resolve(e)
    const { mood, tool } = await read($, moodAtom)
    night = isNight(await $.clock.now())
    const label = tool && !['think', 'wait', 'sleep', 'party'].includes(mood) ? `${LABEL[mood]} · ${tool}` : LABEL[mood]
    const { Box, Text } = els
    if ('Svg' in els) {
      const { Svg } = els
      return (
        <Box flexDirection="column" alignItems="center">
          <Svg source={svg(mood)} alt={label} isInteractive width={210} height={140} />
          <Text dimColor>{label}</Text>
        </Box>
      )
    }
    return (
      <Box flexDirection="column">
        <Text color={OR}>{ASCII[mood]}</Text>
        <Text dimColor>{label}</Text>
      </Box>
    )
  })
}
