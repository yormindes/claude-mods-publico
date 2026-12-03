import { expect, test } from 'claude-code/testing'

declare const console: { log: (...args: unknown[]) => void }

// Mientras pasea, las zonas que persiguen el ratón van dentro del paseo y la
// mascota dentro de `.chase`, para que camine hasta el cursor en vez de saltar.
test('persigue el ratón andando', async ($, on) => {
  on('clock.now', () => ({ value: new Date(2026, 5, 3, 12, 0).getTime() }))
  on('clock.after', () => new Promise(() => {}))
  on('store.get', () => ({ value: undefined }) as never)
  on('store.set', () => ({ value: undefined }) as never)
  on('command.register', () => ({ value: { command: 'mascota' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.close', () => ({ value: undefined }) as never)
  on('ui.toast', () => ({ value: undefined }) as never)
  on('session.usage', () => ({ value: { context: { window: 200000, percent: 10 } } }) as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({
    plugin: 'mascota',
    component: 'AbovePrompt',
    surface: 'desktop',
    props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 80, scroll: { offset: 0, bodyRows: 10 }, view: {} },
  } as never)
  const s = ((await ui.find({ type: 'Svg' }))?.props as { source?: string })?.source ?? ''
  console.log(`@@walk@@${s}`)
  expect(s).toMatch(/class="walk"/)
  expect(s.indexOf('class="zone')).toBeGreaterThan(s.indexOf('class="walk"'))
  expect(s).toMatch(/<g class="chase"><g class="face">/)
  expect(s).not.toMatch(/animation:none;transform:translateX/)
})
