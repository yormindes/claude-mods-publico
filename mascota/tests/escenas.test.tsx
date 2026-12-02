import { expect, test } from 'claude-code/testing'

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

type Call = { name: string; call: Record<string, unknown>; fails?: boolean; inside?: 'fire' | 'permission' }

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
  { name: 'git', call: { tool: 'Bash', command: 'git push' } },
  { name: 'install', call: { tool: 'Bash', command: 'npm install react' } },
  { name: 'scared', call: { tool: 'Bash', command: 'rm -rf build' } },
  { name: 'paint', call: { tool: 'Write', file_path: '/web/index.html', content: 'x' } },
  { name: 'plan', call: { tool: 'TodoWrite', todos: [] } },
  { name: 'web', call: { tool: 'WebSearch', query: 'x' } },
  { name: 'agent', call: { tool: 'Agent', prompt: 'x', description: 'x' } },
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
  on('ui.close', () => ({ value: {} }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('classic.PermissionRequest', () => ({}) as never)

  let current: Call | undefined
  on('tool.call', async () => {
    if (current?.inside === 'fire') await fire()
    if (current?.inside === 'permission')
      await $.classic.PermissionRequest({ tool_name: 'Bash', tool_input: {} } as never)
    if (current && !current.name.endsWith('-call')) await grab(current.name)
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

  for (const [name, out] of Object.entries(seen)) console.log(`@@${name}@@${out}`)
  expect(Object.keys(seen).length).toBeGreaterThan(30)
})
