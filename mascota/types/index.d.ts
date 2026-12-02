export type Mood =
  | 'sleep' | 'wait' | 'think' | 'hammer' | 'search'
  | 'type' | 'web' | 'agent' | 'party' | 'dizzy'
  | 'dance' | 'scared' | 'write' | 'axe'
  | 'test' | 'testok' | 'testfail' | 'git' | 'paint'
  | 'detective' | 'install' | 'oops' | 'deflate' | 'hammock'
  | 'papers' | 'confused' | 'plan' | 'hourglass' | 'please'
  | 'sorry' | 'laugh' | 'hello' | 'bedtime' | 'bored'
  | 'travel' | 'back' | 'pose'

export type MascotState = { mood: Mood; tool: string; seq: number }

/** `lazy`: modo vago activo; `ctx`: % de contexto usado en el último turno. */
export type Flags = { lazy: boolean; ctx: number }

/** Lo que lleva hecho la sesión, para la foto del día. */
export type Stats = {
  startedAt: number
  turns: number
  tools: number
  commands: number
  tests: number
  testsOk: number
  files: string[]
  toasted: boolean
}

/** Piedra, papel o tijera. */
export type Hand = 'piedra' | 'papel' | 'tijera'
export type Game = { on: boolean; you: Hand | ''; me: Hand | ''; result: string; wins: number; losses: number; ties: number }

declare module 'claude-code' {
  interface PluginState {
    mascota: {
      mood: Shaped<MascotState>
      flags: Shaped<Flags>
      stats: Shaped<Stats>
      game: Shaped<Game>
    }
  }
}
