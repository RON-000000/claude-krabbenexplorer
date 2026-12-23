export type TreeEntry = { name: string; isDir: boolean }
/** Who is at a file: `main` for Claude itself, else an agent's id. */
export type Worker = { id: string; path: string; pose: string; label: string; at: number; isBusy: boolean }
export type Mark = 'read' | 'write'
/** The file in the second pane: its text, or in `note` why there is none. */
export type Preview = { path: string; view: 'text' | 'markdown' | 'svg' | 'png' | 'none'; text: string; note: string; diff: string; shows: 'file' | 'diff'; /** The file's time, size and git letter when it was read. */ stamp?: string }

declare module 'claude-code' {
  interface PluginState {
    krabbenexplorer: {
      root: string
      dirs: Shaped<Record<string, TreeEntry[]>>
      open: string[]
      /** Folders shown whole, past «und n weitere». */
      full: string[]
      /** Folders seen to hold a repository of their own. */
      repos: string[]
      marks: Record<string, Mark>
      workers: Shaped<Worker[]>
      git: Record<string, string>
      isTouchedOnly: boolean
      hasHidden: boolean
      query: string
      /** The search does not know every file. */
      isIndexCut: boolean
      preview: Shaped<Preview | null>
      day: number
      favorite: string
      /** The character Claude wears for the task at hand, by id. */
      dressed: string
    }
  }
}
