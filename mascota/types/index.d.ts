export type Mood =
  | 'sleep' | 'wait' | 'think' | 'hammer' | 'search'
  | 'type' | 'web' | 'agent' | 'party' | 'dizzy'
  | 'dance' | 'scared' | 'write' | 'axe'
  | 'test' | 'testok' | 'testfail' | 'git' | 'paint'
  | 'detective' | 'install' | 'oops' | 'deflate' | 'hammock'
  | 'papers' | 'confused' | 'plan' | 'hourglass' | 'please'
  | 'sorry' | 'laugh' | 'hello' | 'bedtime' | 'bored'
  | 'travel' | 'back' | 'pose'
  | 'vault' | 'rocket' | 'sweep' | 'heavy' | 'cinema'
  | 'eat' | 'pet' | 'coffee'
  | 'emoji' | 'dice' | 'coin' | 'guess' | 'wakeup' | 'money' | 'friends'
  | 'puzzle' | 'worm' | 'hamster' | 'antenna' | 'fire' | 'map' | 'abacus'
  | 'love' | 'sleepy' | 'ears' | 'hand' | 'sing' | 'sneeze' | 'flip' | 'hatch'
  | 'boogie' | 'joke' | 'simon' | 'yoga' | 'gift'

export type MascotState = { mood: Mood; tool: string; seq: number }

/**
 * `lazy`: modo vago; `ctx`: % de contexto del último turno; `music`: con cascos;
 * `acc`: accesorios puestos; `energyAt`: cuándo se recargó por última vez.
 */
export type Flags = { lazy: boolean; ctx: number; music: boolean; acc: Accessory[]; energyAt: number }
export type Accessory = 'sombrero' | 'pajarita'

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

/** El juego de memoria: la secuencia de colores, por dónde vas y tu récord. */
export type Memory = { on: boolean; seq: string[]; pos: number; showing: boolean; best: number }

declare module 'claude-code' {
  interface PluginState {
    mascota: {
      mood: Shaped<MascotState>
      flags: Shaped<Flags>
      stats: Shaped<Stats>
      game: Shaped<Game>
      achievements: Shaped<string[]>
      memory: Shaped<Memory>
    }
  }
}
