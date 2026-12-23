export type TreeEntry = { name: string; isDir: boolean }
/** Who is at a file: `main` for Claude itself, else an agent's id. */
export type Worker = { id: string; path: string; pose: string; label: string; at: number; isBusy: boolean }
export type Mark = 'read' | 'write'

declare module 'claude-code' {
  interface PluginState {
    krabbenbaum: {
      root: string
      dirs: Shaped<Record<string, TreeEntry[]>>
      open: string[]
      marks: Record<string, Mark>
      workers: Shaped<Worker[]>
      git: Record<string, string>
      isTouchedOnly: boolean
      day: number
      favorite: string
      /** The character Claude wears for the task at hand, by id. */
      dressed: string
    }
  }
}
