import { expect, test } from 'claude-code/testing'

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

const CALLS: [string, Record<string, unknown>][] = [
  ['hammer', { tool: 'Edit', file_path: '/a.ts', old_string: 'a', new_string: 'b' }],
  ['search', { tool: 'Grep', pattern: 'x' }],
  ['axe', { tool: 'Bash', command: 'ls' }],
  ['test', { tool: 'Bash', command: 'npm test' }],
  ['git', { tool: 'Bash', command: 'git push' }],
  ['install', { tool: 'Bash', command: 'npm install react' }],
  ['scared', { tool: 'Bash', command: 'rm -rf build' }],
  ['paint', { tool: 'Write', file_path: '/web/index.html', content: 'x' }],
  ['web', { tool: 'WebSearch', query: 'x' }],
  ['agent', { tool: 'Agent', prompt: 'x', description: 'x' }],
  ['dizzy', { tool: 'Read', file_path: '/nope' }],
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
  let current = ''
  // 2 dic, 9:00: gorro de Navidad y café de la mañana.
  on('clock.now', () => ({ value: new Date(2026, 11, 2, 9, 0).getTime() }))
  let runTimers = false
  on('clock.after', () => (runTimers ? { value: {} } : new Promise<never>(() => {})))
  on('turn.complete', () => ({ text: '' }))
  on('session.compact', (_, e) => ({ messages: e.messages }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('session.usage', () => ({ value: { context: { window: 200000, percent: 85 } } }))
  on('command.register', () => ({ value: { command: 'mascota' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.close', () => ({ value: {} }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', async () => {
    await grab(current)
    return current === 'test' || current === 'dizzy' ? { result: {}, isError: true } : { result: {} }
  })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await grab('wait')
  for (const [name, call] of CALLS) {
    current = name
    await $.tool.call(call as never)
    if (name === 'test') await grab('testfail')
    if (name === 'dizzy') await grab('dizzy')
  }
  const T = { turnId: 't1', text: '' } as never
  const done = (isAborted: boolean) =>
    ({ answer: '', durationMs: 1, isAborted, reason: isAborted ? 'aborted' : 'answer', turnId: 't1' }) as never
  await $.turn.start(T)
  await grab('think')
  await $.prompt.submit({ text: 'hay un bug que no funciona' } as never)
  await $.turn.start(T)
  await grab('detective')
  await $.prompt.submit({ text: 'gracias!' } as never)
  await grab('dance')
  await $.turn.complete(done(false))
  await grab('party')
  await $.turn.complete(done(true))
  await grab('oops')
  console.log('@@compact-result', JSON.stringify(await $.session.compact({ trigger: 'manual', messages: [{ role: 'user', text: 'hola', toolUses: [] }] } as never)))
  await grab('deflate')
  runTimers = true
  await $.turn.complete(done(false))
  await grab('sleep')
  await $.prompt.submit({ text: 'vago-mode on' } as never)
  await grab('hammock')
  for (const [name, out] of Object.entries(seen)) console.log(`@@${name}@@${out}`)
  expect(Object.keys(seen).length).toBeGreaterThan(5)
})
