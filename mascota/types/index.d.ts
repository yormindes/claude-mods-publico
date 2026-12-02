export type Mood =
  | 'sleep' | 'wait' | 'think' | 'hammer' | 'search'
  | 'type' | 'web' | 'agent' | 'party' | 'dizzy'
  | 'dance' | 'scared' | 'write' | 'axe'

export type MascotState = { mood: Mood; tool: string; seq: number }

declare module 'claude-code' {
  interface PluginState {
    mascota: { mood: Shaped<MascotState> }
  }
}
