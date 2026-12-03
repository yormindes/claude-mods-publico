import { expect, test } from 'claude-code/testing'

declare const console: { log: (...args: unknown[]) => void }
declare function setTimeout(fn: (v?: unknown) => void, ms: number): unknown

// Las ideas de la 0.7: cada escena nueva se imprime como `@@nombre@@{label, svg}`.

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

test('las escenas nuevas', { timeoutMs: 30000 }, async ($, on) => {
  const seen: Record<string, string> = {}
  const shot = async () => {
    const ui = await $.ui.mount(BAND)
    const s = ((await ui.find({ type: 'Svg' }))?.props as { source?: string })?.source ?? ''
    const t = (await ui.find({ type: 'Text' }))?.text ?? ''
    await ui.unmount()
    return { s, t }
  }
  const grab = async (name: string) => {
    const { s, t } = await shot()
    seen[name] = JSON.stringify({ label: t, svg: s })
    return t
  }

  // Ayer fue el 6.º día seguido: hoy eclosiona el huevo. De noche, con estrellas.
  let now = new Date(2026, 11, 3, 23, 0).getTime()
  let pending: (() => void)[] = []
  const fire = async () => {
    const due = pending
    pending = []
    due.forEach(f => f())
    await new Promise(r => setTimeout(r, 30))
  }
  on('clock.now', () => ({ value: now }))
  on('clock.after', () => new Promise(res => pending.push(() => res({ value: {} } as never))))
  on('session.usage', () => ({ value: { context: { window: 200000, percent: 10 } } }) as never)
  on('audio.play', () => ({ value: undefined }) as never)
  on('turn.complete', () => ({ text: '' }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('command.register', () => ({ value: { command: 'mascota' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.close', () => ({ value: undefined }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.toast', () => ({ value: undefined }) as never)
  const mem: Record<string, unknown> = { diario: { last: '2026-12-02', streak: 6, plant: 5, wilted: false } }
  on('store.get', (_, e) => ({ value: mem[(e as { key: string }).key] }) as never)
  on('store.set', (_, e) => {
    const { key, value } = e as { key: string; value: unknown }
    mem[key] = value
    return { value: undefined } as never
  })

  // Cada llamada se fotografía mientras está en marcha; `fails` la hace fallar.
  let current: { name: string; fails?: boolean } | undefined
  on('tool.call', async () => {
    if (current) await grab(current.name)
    return current?.fails ? { result: {}, isError: true } : { result: {} }
  })
  const call = async (name: string, c: Record<string, unknown>, fails = false) => {
    current = { name, fails }
    await $.tool.call(c as never)
    current = undefined
  }

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(mem['diario']).toMatchObject({ streak: 7, baby: true })
  await grab('hatch')
  const T = { turnId: 't1', text: '' } as never
  const done = { answer: '', durationMs: 1, isAborted: false, reason: 'answer', turnId: 't1' } as never

  await $.turn.start(T)
  await call('edit-1', { tool: 'Edit', file_path: '/a.ts', old_string: 'a', new_string: 'b' })
  await call('puzzle', { tool: 'Edit', file_path: '/b.ts', old_string: 'a', new_string: 'b' })
  await call('abacus', { tool: 'Read', file_path: '/datos.csv' })
  await call('map', { tool: 'mcp__ccd_directory__change_directory', path: '/x' })
  await call('antenna', { tool: 'mcp__c3471403__search_threads', query: 'x' })
  for (let i = 0; i < 6; i++) await call(i === 5 ? 'hamster' : 'grep', { tool: 'Grep', pattern: 'x' })
  for (let i = 0; i < 3; i++) await call('fail', { tool: 'Bash', command: `false ${i}` }, true)
  const fireLabel = await grab('fire')
  expect(fireLabel).toMatch(/fuegos/)
  for (let i = 0; i < 6; i++) await call('read', { tool: 'Read', file_path: `/r${i}.ts` })
  await grab('sneeze')
  await call('test-fail', { tool: 'Bash', command: 'npm test' }, true)
  await call('test-ok', { tool: 'Bash', command: 'npm test' })
  await grab('worm')
  await $.turn.complete(done)

  for (const [name, text] of [
    ['love', 'eres genial'],
    ['sleepy', 'qué sueño tengo'],
    ['ears', 'QUE NO ME ENTERO DE NADA'],
    ['sing', 'la la la'],
    ['hand', 'funciona ya?'],
  ] as const) {
    await $.prompt.submit({ text } as never)
    await grab(name)
  }

  // Arreglar un bug: el gusanito sale al final del turno.
  await $.prompt.submit({ text: 'arregla el bug' } as never)
  await $.turn.start(T)
  await call('edit-fix', { tool: 'Edit', file_path: '/c.ts', old_string: 'a', new_string: 'b' })
  await $.turn.complete(done)
  expect(await grab('worm-turn')).toMatch(/Bug fuera/)

  // Turno largo: yoga.
  await $.turn.start(T)
  now += 3 * 60_000
  await $.turn.complete(done)
  expect(await grab('yoga')).toMatch(/Estirando/)

  const run = async (args: string) =>
    ((await $.command.run({ command: 'mascota', args, origin: 'user' } as never)) as { text?: string } | undefined)?.text ?? ''
  expect(await run('nombre Pepito')).toMatch(/Pepito/)
  expect(mem['nombre']).toBe('Pepito')
  expect(await run('baila')).toMatch(/bailar/)
  await grab('boogie')
  expect(await run('chiste')).toMatch(/🎤/)
  await grab('joke')
  expect(await run('diario')).toMatch(/Diario de la semana de Pepito/)
  expect(await run('memoria')).toMatch(/Memoria/)
  await fire()
  await grab('simon')

  // El regalo: botón en la franja.
  await $.command.run({ command: 'mascota', args: 'nada', origin: 'user' } as never)
  await run('memoria')
  const ui = await $.ui.mount(BAND)
  await $.ui.press({ plugin: 'mascota', key: 'simon-salir' })
  await ui.unmount()
  expect(await run('regalo')).toMatch(/Regalo abierto/)
  await grab('gift')
  expect(await run('regalo')).toMatch(/ya está abierto/)

  // Vida propia: recorre las variantes de cuando espera.
  for (let i = 0; i < 60; i++) {
    await $.prompt.submit({ text: 'hola' } as never)
    await fire()
    await fire()
    const { s, t } = await shot()
    const key = `bored:${t.split(' · ')[0]}`
    if (!seen[key] && !t.includes('Esperando')) seen[key] = JSON.stringify({ label: t, svg: s })
  }
  // Y a dormir, soñando.
  now += 10 * 60_000
  for (let i = 0; i < 4; i++) await fire()
  await grab('sleep-dream')

  for (const [name, out] of Object.entries(seen)) console.log(`@@${name}@@${out}`)
  expect(Object.keys(seen).filter(k => k.startsWith('bored:')).length).toBeGreaterThan(8)
})
