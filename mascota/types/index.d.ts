export type Mood =
  | 'sleep' | 'wait' | 'think' | 'hammer' | 'search'
  | 'type' | 'web' | 'agent' | 'party' | 'dizzy'
  | 'dance' | 'scared' | 'write' | 'axe'
  | 'test' | 'testok' | 'testfail' | 'git' | 'paint'
  | 'detective' | 'install' | 'oops' | 'deflate' | 'hammock'
  | 'papers' | 'confused' | 'plan' | 'hourglass' | 'please'
  | 'sorry' | 'laugh' | 'hello' | 'bedtime' | 'bored'

export type MascotState = { mood: Mood; tool: string; seq: number }

/** `lazy`: modo vago activo; `ctx`: % de contexto usado en el último turno. */
export type Flags = { lazy: boolean; ctx: number }

declare module 'claude-code' {
  interface PluginState {
    mascota: { mood: Shaped<MascotState>; flags: Shaped<Flags> }
  }
}
