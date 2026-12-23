import type { Mark, TreeEntry, Worker } from '../types'
import type { Pose } from './figure'

export const SKIP = new Set(['.git', 'node_modules', '.DS_Store', '.next', '.turbo', 'dist', '__pycache__', '.venv', 'venv', '.cache'])
export const MAX_ROWS = 240
/** How long a crab stays at a file its agent has left. */
export const LINGER_MS = 8000

export type Row = { path: string; name: string; depth: number; isDir: boolean; isOpen: boolean; mark?: Mark; git?: string; hasChanges: boolean; workers: Worker[] }

export const join = (dir: string, name: string) => (dir.endsWith('/') ? dir + name : `${dir}/${name}`)
export const inside = (root: string, path: string) => path === root || path.startsWith(root.endsWith('/') ? root : `${root}/`)

/** An absolute path with `.` and `..` worked out, from a path as a tool was given it. */
export function resolve(cwd: string, path: string): string {
  const out: string[] = []
  for (const part of (path.startsWith('/') ? path : `${cwd}/${path}`).split('/')) {
    if (part === '..') out.pop()
    else if (part && part !== '.') out.push(part)
  }
  return `/${out.join('/')}`
}

/** The folders between the root and a path, the ones to open so that it shows. */
export function parents(root: string, path: string): string[] {
  if (!inside(root, path)) return []
  const out: string[] = []
  let at = path.slice(0, path.lastIndexOf('/'))
  while (at.length > root.length) {
    out.unshift(at)
    at = at.slice(0, at.lastIndexOf('/'))
  }
  return out
}

export function sorted(list: TreeEntry[], showHidden: boolean): TreeEntry[] {
  return list
    .filter(e => !SKIP.has(e.name) && (showHidden || !e.name.startsWith('.')))
    .sort((a, b) => Number(b.isDir) - Number(a.isDir) || a.name.localeCompare(b.name, 'de', { numeric: true }))
}

/** A folder's entries, with those a crab is only just making: they are not on the disk yet when it sits down. */
function withArriving(dir: string, known: TreeEntry[], workers: Worker[]): TreeEntry[] {
  const more = new Map<string, TreeEntry>()
  for (const { path } of workers) {
    if (!path.startsWith(dir.endsWith('/') ? dir : `${dir}/`)) continue
    const [name = '', ...rest] = path.slice(dir.length).replace(/^\//, '').split('/')
    if (name && !known.some(e => e.name === name)) more.set(name, { name, isDir: rest.length > 0 })
  }
  return more.size ? sorted([...known, ...more.values()], true) : known
}

/** The rows to draw. A crab in a closed folder sits on the folder. */
export function rowsOf(t: { root: string; dirs: Record<string, TreeEntry[]>; open: string[]; marks: Record<string, Mark>; workers: Worker[]; git: Record<string, string>; isTouchedOnly: boolean }): Row[] {
  const open = new Set(t.open)
  const changed = Object.keys(t.git)
  const touched = [...Object.keys(t.marks), ...t.workers.map(w => w.path)]
  const out: Row[] = []
  const walk = (dir: string, depth: number) => {
    for (const e of withArriving(dir, t.dirs[dir] ?? [], t.workers)) {
      if (out.length >= MAX_ROWS) return
      const path = join(dir, e.name)
      const under = (p: string) => (e.isDir ? p.startsWith(`${path}/`) : p === path)
      if (t.isTouchedOnly && !touched.some(under)) continue
      const isOpen = e.isDir && open.has(path)
      const workers = t.workers.filter(w => (isOpen ? false : under(w.path)))
      const mark = t.marks[path]
      const git = t.git[path]
      out.push({ path, name: e.name, depth, isDir: e.isDir, isOpen, workers, hasChanges: e.isDir && !git && changed.some(under), ...(mark ? { mark } : {}), ...(git ? { git } : {}) })
      if (isOpen) walk(path, depth + 1)
    }
  }
  walk(t.root, 0)
  return out
}

/** The file a call is about, how it touches it, and what the crab does there. */
export function touchOf(tool: string, input: Record<string, unknown>): { path: string; mark: Mark; pose: Pose } | undefined {
  const path = [input.file_path, input.notebook_path].find(p => typeof p === 'string' && p) as string | undefined
  if (path) {
    if (tool === 'Read') return { path, mark: 'read', pose: 'lesen' }
    if (tool === 'Write') return { path, mark: 'write', pose: 'schreiben' }
    if (/^(Edit|MultiEdit|NotebookEdit)$/.test(tool)) return { path, mark: 'write', pose: 'bauen' }
  }
  if (tool === 'Bash' && typeof input.command === 'string') {
    // A plain look at one file; anything cleverer is left alone rather than guessed at.
    const m = /^\s*(?:cat|head|tail|less|wc|sed -n '[^']*')\s+(?:-\w+\s+(?:\d+\s+)?)*("[^"]+"|'[^']+'|[^\s|;&<>$*]+)\s*(?:\||$)/.exec(input.command)
    if (m?.[1]) return { path: m[1].replace(/^["']|["']$/g, ''), mark: 'read', pose: 'lesen' }
  }
  return undefined
}

/** `git status --porcelain -z` as a letter per absolute path: M changed, N new, D gone. */
export function gitMarks(root: string, out: string): Record<string, string> {
  const marks: Record<string, string> = {}
  const parts = out.split('\0')
  for (let i = 0; i < parts.length; i += 1) {
    const line = parts[i] ?? ''
    if (line.length < 4) continue
    const code = line.slice(0, 2)
    marks[join(root, line.slice(3).replace(/\/$/, ''))] = code === '??' || code.includes('A') ? 'N' : code.includes('D') ? 'D' : 'M'
    // A rename names its old path in a part of its own.
    if (code.includes('R') || code.includes('C')) i += 1
  }
  return marks
}
