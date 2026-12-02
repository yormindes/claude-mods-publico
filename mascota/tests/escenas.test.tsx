import { expect, test } from 'claude-code/testing'

// El entorno de los tests los tiene aunque los tipos del mod no los declaren.
declare const console: { log: (...args: unknown[]) => void }
declare function setTimeout(fn: (v?: unknown) => void, ms: number): unknown

// Recorre las escenas y las imprime como `@@nombre@@{label, svg}` para revisarlas a ojo.

const BAND = {
  plugin: 'mascota',
  component: 'AbovePrompt',
  surface: 'desktop',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: true,
    maxRows: 10,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

type Call = {
  name: string
  call: Record<string, unknown>
  fails?: boolean
  big?: boolean
  inside?: 'fire' | 'permission'
}

// Un marcador de la bóveda, partido para que no parezca uno de verdad.
const SECRET_MARK = '{{' + 'secreto:TOKEN}}'

const CALLS: Call[] = [
  { name: 'hammer', call: { tool: 'Edit', file_path: '/a.ts', old_string: 'a', new_string: 'b' } },
  { name: 'search', call: { tool: 'Grep', pattern: 'x' } },
  { name: 'search2', call: { tool: 'Read', file_path: '/b.ts' } },
  { name: 'search3', call: { tool: 'Read', file_path: '/c.ts' } },
  { name: 'search4', call: { tool: 'Glob', pattern: '*' } },
  { name: 'papers', call: { tool: 'Read', file_path: '/d.ts' } },
  { name: 'papers7', call: { tool: 'Read', file_path: '/e.ts' } },
  { name: 'axe', call: { tool: 'Bash', command: 'ls' } },
  { name: 'hourglass', call: { tool: 'Bash', command: 'sleep 30' }, inside: 'fire' },
  { name: 'please', call: { tool: 'Bash', command: 'make' }, inside: 'permission' },
  { name: 'test', call: { tool: 'Bash', command: 'npm test' }, fails: true },
  { name: 'git', call: { tool: 'Bash', command: 'git commit -m x' } },
  { name: 'rocket', call: { tool: 'Bash', command: 'git push origin main' } },
  { name: 'vault', call: { tool: 'Bash', command: `curl -H "${SECRET_MARK}" x` } },
  { name: 'sweep', call: { tool: 'Bash', command: 'npx prettier --write .' } },
  { name: 'cinema', call: { tool: 'Read', file_path: '/captura.png' } },
  { name: 'heavy-call', call: { tool: 'Read', file_path: '/enorme.ts' }, big: true },
  { name: 'install', call: { tool: 'Bash', command: 'npm install react' } },
  { name: 'scared', call: { tool: 'Bash', command: 'rm -rf build' } },
  { name: 'paint', call: { tool: 'Write', file_path: '/web/index.html', content: 'x' } },
  { name: 'plan', call: { tool: 'TodoWrite', todos: [] } },
  { name: 'web', call: { tool: 'WebSearch', query: 'x' } },
  { name: 'travel', call: { tool: 'Agent', prompt: 'x', description: 'x' } },
  { name: 'agent', call: { tool: 'SendMessage', to: 'x', message: 'x' } },
  { name: 'dizzy-call', call: { tool: 'Read', file_path: '/nope' }, fails: true },
  { name: 'confused-call', call: { tool: 'Read', file_path: '/nope' }, fails: true },
]

test('cada escena dibuja un SVG', async ($, on) => {
  const seen: Record<string, string> = {}
  const grab = async (name: string) => {
    const ui = await $.ui.mount(BAND)
    const svg = await ui.find({ type: 'Svg' })
    const text = await ui.find({ type: 'Text' })
    seen[name] = JSON.stringify({ label: text?.text, svg: (svg?.props as { source?: string })?.source })
    await ui.unmount()
  }

  // El reloj lo mueve el test; los temporizadores esperan a fire().
  let now = new Date(2026, 11, 2, 9, 0).getTime()
  let pending: (() => void)[] = []
  const fire = async () => {
    const due = pending
    pending = []
    due.forEach(f => f())
    await new Promise(r => setTimeout(r, 30))
  }
  on('clock.now', () => ({ value: now }))
  on('clock.after', () => new Promise(res => pending.push(() => res({ value: {} } as never))))
  on('session.usage', () => ({ value: { context: { window: 200000, percent: 85 } } }) as never)
  on('audio.play', () => ({ value: undefined }) as never)
  on('turn.complete', () => ({ text: '' }))
  on('session.compact', (_, e) => ({ messages: e.messages }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('command.register', () => ({ value: { command: 'mascota' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.close', () => ({ value: undefined }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('classic.PermissionRequest', () => ({}) as never)
  on('ui.toast', () => ({ value: undefined }) as never)
  // $.store en memoria; los contadores casi en 100 comandos para ver un logro.
  // Ayer fue el 4.º día seguido y la planta iba por 9: hoy, racha de 5 y planta con flor.
  const mem: Record<string, unknown> = {
    contadores: { commands: 99, firstSeen: now - 8 * 86_400_000 },
    diario: { last: '2026-12-01', streak: 4, plant: 9, wilted: false },
    accesorios: ['gafas', 'sombrero'],
  }
  on('store.get', (_, e) => ({ value: mem[(e as { key: string }).key] }) as never)
  on('store.set', (_, e) => {
    const { key, value } = e as { key: string; value: unknown }
    mem[key] = value
    return { value: undefined } as never
  })

  let current: Call | undefined
  on('tool.call', async () => {
    if (current?.inside === 'fire') await fire()
    if (current?.inside === 'permission')
      await $.classic.PermissionRequest({ tool_name: 'Bash', tool_input: {} } as never)
    if (current && !current.name.endsWith('-call')) await grab(current.name)
    if (current?.big)
      return {
        result: { type: 'text', file: { filePath: '/enorme.ts', content: '', numLines: 1, startLine: 1, totalLines: 3200 } },
      }
    return current?.fails ? { result: {}, isError: true } : { result: {} }
  })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await grab('wait')

  const T = { turnId: 't1', text: '' } as never
  const done = (isAborted: boolean) =>
    ({ answer: '', durationMs: 1, isAborted, reason: isAborted ? 'aborted' : 'answer', turnId: 't1' }) as never

  await $.turn.start(T)
  for (const c of CALLS) {
    current = c
    await $.tool.call(c.call as never)
    if (c.name === 'test') await grab('testfail')
    if (c.name === 'travel') await grab('back')
    if (c.name === 'heavy-call') await grab('heavy')
    if (c.name === 'dizzy-call') await grab('dizzy')
    if (c.name === 'confused-call') await grab('confused')
  }
  current = undefined
  await grab('think')
  await $.turn.complete(done(false))
  await grab('party')

  for (const [name, text] of [
    ['laugh', 'jajajaja xD'],
    ['sorry', 'ESTO ESTÁ MAL OTRA VEZ'],
    ['hello', 'hola!'],
    ['dance', 'gracias!'],
  ]) {
    await $.prompt.submit({ text } as never)
    await grab(name!)
  }
  await $.prompt.submit({ text: 'hay un bug que no funciona' } as never)
  await $.turn.start(T)
  await grab('detective')
  await $.turn.complete(done(true))
  await grab('oops')
  await $.session.compact({ trigger: 'manual', messages: [{ role: 'user', text: 'hola', toolUses: [] }] } as never)
  await grab('deflate')

  // Sin nada que hacer: se entretiene y luego se duerme.
  await fire() // termina el pfff y pasa a esperar
  await fire() // a los 35 s se aburre
  await grab('bored')
  await fire()
  now += 130_000
  await fire()
  await grab('sleep')

  // Se despide: lámpara, gorro de dormir y a dormir.
  await $.prompt.submit({ text: 'buenas noches!' } as never)
  await $.turn.start(T)
  await $.turn.complete(done(false))
  await grab('bedtime')
  await fire()
  await grab('nightcap')

  await $.prompt.submit({ text: 'vago-mode on' } as never)
  await grab('hammock')
  await $.prompt.submit({ text: 'vago-mode off' } as never)

  // El gato llega al azar (1 de cada 4 veces que se pone a esperar).
  for (let i = 0; i < 40 && !seen['cat']; i++) {
    await $.prompt.submit({ text: 'hola' } as never)
    await fire()
    const ui = await $.ui.mount(BAND)
    const text = await ui.find({ type: 'Text' })
    await ui.unmount()
    if (text?.text?.includes('visita')) await grab('cat')
  }

  // Piedra, papel o tijera.
  const run = (args: string) => $.command.run({ command: 'mascota', args, origin: 'user' } as never)
  await run('juega')
  const ui = await $.ui.mount(BAND)
  await $.ui.press({ plugin: 'mascota', key: 'rps-piedra' })
  const score = await ui.find({ type: 'Text', text: /Tú/ })
  await ui.unmount()
  seen['game'] = JSON.stringify({ label: score?.text, svg: '' })
  expect(score?.text).toMatch(/Tú 🪨/)

  // La foto del día, en el panel.
  await run('foto')
  const pane = await $.ui.mount({
    plugin: 'mascota',
    component: 'Pane',
    requestId: 'mascota',
    surface: 'desktop',
    props: { title: 'x', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 20 }, view: {} },
  } as never)
  const photo = await pane.find({ type: 'Svg' })
  const stats = await pane.find({ type: 'Text', text: /herramientas/ })
  await pane.unmount()
  seen['pose'] = JSON.stringify({ label: stats?.text, svg: (photo?.props as { source?: string })?.source })

  // Los logros se guardaron en $.store: 100 comandos y una semana juntos.
  expect(mem['logros']).toEqual(expect.arrayContaining(['cmd100', 'week']))

  // Comandos para jugar con ella.
  await run('galleta')
  await grab('eat')
  await run('mimar')
  await grab('pet')
  // Las gafas guardadas de antes desaparecen; el sombrero sigue puesto.
  await run('pajarita')
  expect(mem['accesorios']).toEqual(['sombrero', 'pajarita'])
  await fire()
  await grab('dressed')
  await run('nada')
  expect(mem['accesorios']).toEqual([])

  // Café, música y pila baja.
  await $.prompt.submit({ text: 'tómate un café' } as never)
  await grab('coffee')
  await $.prompt.submit({ text: 'pon música' } as never)
  await fire()
  await grab('music')
  now += 5 * 3_600_000
  await grab('lowbattery')

  // Racha y planta.
  expect(mem['diario']).toMatchObject({ last: '2026-12-02', streak: 5, plant: 10 })

  // Minijuegos.
  const out = async (args: string) => ((await run(args)) as { text?: string } | undefined)?.text ?? ''
  expect(await out('dados')).toMatch(/🎲 \d \+ \d = \d+/)
  await grab('dice')
  expect(await out('moneda')).toMatch(/Cara|Cruz/)
  await grab('coin')
  expect(await out('adivina')).toMatch(/del 1 al 10/)
  await grab('guess')
  let answer = ''
  for (let n = 1; n <= 3; n++) answer = await out(`adivina ${n}`)
  expect(answer).toMatch(/adivinado|Era el|Te quedan/)

  // Emojis, despertar y un turno caro.
  await $.prompt.submit({ text: '🔥🔥🔥 genial' } as never)
  await grab('emoji')
  await fire()
  now += 10 * 60_000
  await fire()
  await fire()
  await fire()
  await $.prompt.submit({ text: 'oye' } as never)
  await grab('wakeup')
  await $.turn.start(T)
  await $.turn.complete({
    answer: '',
    durationMs: 1,
    isAborted: false,
    reason: 'answer',
    turnId: 't1',
    usage: { input_tokens: 90_000, output_tokens: 12_000, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, model: 'x' },
  } as never)
  await grab('money')

  // Un logro nuevo trae a los amigos: 1000 herramientas.
  mem['contadores'] = { ...(mem['contadores'] as object), tools: 999 }
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  current = undefined
  await $.tool.call({ tool: 'Grep', pattern: 'x' } as never)
  await grab('friends')

  for (const [name, out] of Object.entries(seen)) console.log(`@@${name}@@${out}`)
  expect(Object.keys(seen).length).toBeGreaterThan(30)
})

test('lunes, viernes y DJ de noche', async ($, on) => {
  let now = new Date(2026, 10, 30, 9, 0).getTime() // lunes por la mañana
  let pending: (() => void)[] = []
  const fire = async () => {
    const due = pending
    pending = []
    due.forEach(f => f())
    await new Promise(r => setTimeout(r, 30))
  }
  on('clock.now', () => ({ value: now }))
  on('clock.after', () => new Promise(res => pending.push(() => res({ value: {} } as never))))
  on('command.register', () => ({ value: { command: 'mascota' } }))
  on('ui.close', () => ({ value: undefined }) as never)
  on('audio.play', () => ({ value: undefined }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  // Diez días sin venir: la planta se ha mustiado.
  const mem: Record<string, unknown> = { diario: { last: '2026-11-20', streak: 9, plant: 6, wilted: false } }
  on('store.get', (_, e) => ({ value: mem[(e as { key: string }).key] }) as never)
  on('store.set', (_, e) => {
    const { key, value } = e as { key: string; value: unknown }
    mem[key] = value
    return { value: undefined } as never
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(mem['diario']).toMatchObject({ streak: 1, wilted: true })
  const svgNow = async () => {
    const ui = await $.ui.mount(BAND)
    const s = ((await ui.find({ type: 'Svg' }))?.props as { source?: string }).source ?? ''
    const t = (await ui.find({ type: 'Text' }))?.text ?? ''
    await ui.unmount()
    return { s, t }
  }
  const monday = await svgNow()
  expect(monday.s).toContain('class="yawn"')
  console.log(`@@monday@@${JSON.stringify({ label: monday.t, svg: monday.s })}`)

  now = new Date(2026, 11, 4, 17, 0).getTime() // viernes por la tarde
  const friday = await svgNow()
  expect(friday.s).toContain('points="82,56')
  console.log(`@@friday@@${JSON.stringify({ label: friday.t, svg: friday.s })}`)

  now = new Date(2026, 11, 4, 23, 30).getTime() // de noche: tarde o temprano pincha
  let dj = ''
  for (let i = 0; i < 40 && !dj; i++) {
    await $.prompt.submit({ text: 'hola' } as never) // la despierta
    await fire() // termina el saludo y se pone a esperar
    await fire() // a los 35 s se entretiene con algo
    const { s, t } = await svgNow()
    if (t.includes('DJ')) dj = JSON.stringify({ label: t, svg: s })
  }
  expect(dj).not.toBe('')
  console.log(`@@dj@@${dj}`)
})

test('el color elegido tiñe la mascota', { options: { color: 'cian' } }, async ($, on) => {
  on('clock.now', () => ({ value: new Date(2026, 5, 2, 15, 0).getTime() }))
  on('clock.after', () => new Promise(() => {}))
  on('command.register', () => ({ value: { command: 'mascota' } }))
  on('ui.close', () => ({ value: undefined }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(BAND)
  const svg = (await ui.find({ type: 'Svg' }))?.props as { source?: string }
  await ui.unmount()
  expect(svg.source).toContain('#22c7e0')
  expect(svg.source).not.toContain('#D97757')
  console.log(`@@cian@@${JSON.stringify({ label: 'color cian', svg: svg.source })}`)
})
