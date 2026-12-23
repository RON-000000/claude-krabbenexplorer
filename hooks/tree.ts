import type { Mark, TreeEntry, Worker } from '../types'
import type { Pose } from './figure'

export const SKIP = new Set(['.git', 'node_modules', '.DS_Store', '.next', '.turbo', 'dist', '__pycache__', '.venv', 'venv', '.cache'])
export const MAX_ROWS = 240
/** How many entries of one folder show before «und n weitere». */
export const PER_FOLDER = 60
/** How long a crab stays at a file its agent has left. */
export const LINGER_MS = 8000

export type Row = { path: string; name: string; depth: number; isDir: boolean; isOpen: boolean; mark?: Mark; git?: string; hasChanges: boolean; workers: Worker[]; /** A crab is here or below. */ isWorked: boolean; /** So many entries of the folder `path` are left out here. */ more?: number }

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

const byName = (a: TreeEntry, b: TreeEntry) => Number(b.isDir) - Number(a.isDir) || a.name.localeCompare(b.name, 'de', { numeric: true })
export function sorted(list: TreeEntry[], showHidden: boolean): TreeEntry[] {
  return list
    .filter(e => !SKIP.has(e.name) && (showHidden || !e.name.startsWith('.')))
    .sort(byName)
}

/** A folder's entries with those the list on the disk lacks: files a crab is only just making, or deleted ones. */
function withMore(dir: string, known: TreeEntry[], paths: Iterable<string>, isShown: (name: string) => boolean): TreeEntry[] {
  const names = new Set(known.map(e => e.name))
  const more = new Map<string, TreeEntry>()
  const start = dir.endsWith('/') ? dir : `${dir}/`
  for (const path of paths) {
    if (!path.startsWith(start)) continue
    const [name = '', ...rest] = path.slice(start.length).split('/')
    if (name && !names.has(name) && isShown(name)) more.set(name, { name, isDir: rest.length > 0 })
  }
  return more.size ? [...known, ...more.values()].sort(byName) : known
}

/** Paths and every folder above them. */
function withFolders(paths: Iterable<string>): Set<string> {
  const out = new Set<string>()
  for (let path of paths) {
    while (path && !out.has(path)) {
      out.add(path)
      path = path.slice(0, path.lastIndexOf('/'))
    }
  }
  return out
}

/** A path's git letter. Git names a new folder alone, so what lies in it is new as well, up to a repository of its own. */
export function stateOf(git: Record<string, string>, repos: readonly string[], path: string): string | undefined {
  if (git[path]) return git[path]
  for (let dir = path.slice(0, path.lastIndexOf('/')); dir; dir = dir.slice(0, dir.lastIndexOf('/'))) {
    if (repos.includes(dir)) return undefined
    if (git[dir] === 'N') return 'N'
  }
  return undefined
}

type Tree = { root: string; dirs: Record<string, TreeEntry[]>; open: string[]; marks: Record<string, Mark>; workers: Worker[]; git: Record<string, string>; isTouchedOnly: boolean; hasHidden?: boolean; repos?: string[]; full?: string[] }

/** The rows to draw. A crab in a closed folder sits on the folder. A long folder is cut, but not where someone works or worked. */
export function rowsOf(t: Tree): Row[] {
  const [open, full] = [new Set(t.open), new Set(t.full)]
  const at = t.workers.map(w => w.path)
  const gone = Object.keys(t.git).filter(p => t.git[p] === 'D')
  const seenByClaude = [...Object.keys(t.marks), ...at]
  const [worked, touched, changed] = [withFolders(at), withFolders(seenByClaude), withFolders(Object.keys(t.git))]
  const out: Row[] = []
  let plain = 0
  const walk = (dir: string, depth: number) => {
    const seen = withMore(dir, t.dirs[dir] ?? [], gone, name => !SKIP.has(name) && (t.hasHidden === true || !name.startsWith('.')))
    // The filter shows all it counts, the noise as well.
    const entries = t.isTouchedOnly ? withMore(dir, seen, seenByClaude, () => true) : withMore(dir, seen, at, name => !SKIP.has(name))
    let [count, left] = [0, 0]
    for (const e of entries) {
      const path = join(dir, e.name)
      if (t.isTouchedOnly && !touched.has(path)) continue
      const isOpen = e.isDir && open.has(path)
      const isWorked = worked.has(path)
      count += 1
      if (count > PER_FOLDER && !full.has(dir) && !isOpen && !touched.has(path)) {
        left += 1
        continue
      }
      // Rows past the most there can be are not even made, those with a crab aside.
      if (!isWorked && (plain += 1) > MAX_ROWS + 1) continue
      const workers = isOpen || !isWorked ? [] : t.workers.filter(w => (e.isDir ? w.path.startsWith(`${path}/`) : w.path === path))
      const mark = t.marks[path]
      const git = stateOf(t.git, t.repos ?? [], path)
      out.push({ path, name: e.name, depth, isDir: e.isDir, isOpen, isWorked, workers, hasChanges: e.isDir && !git && changed.has(path), ...(mark ? { mark } : {}), ...(git ? { git } : {}) })
      if (isOpen) walk(path, depth + 1)
    }
    if (left) out.push({ path: dir, name: '', depth, isDir: false, isOpen: false, isWorked: false, workers: [], hasChanges: false, more: left })
  }
  walk(t.root, 0)
  return out
}

/** As many rows from the top as may be drawn. Room for the rows with a crab, and the folders above them, is set aside first. */
export function fit(rows: Row[], cost: (row: Row) => number, budget: number): { rows: Row[]; isCut: boolean } {
  const costs = rows.map(cost)
  let spent = rows.reduce((sum, row, i) => sum + (row.isWorked ? costs[i] ?? 0 : 0), 0)
  let plain = 0
  let isCut = false
  const kept = rows.filter((row, i) => {
    if (row.isWorked) return true
    isCut ||= plain >= MAX_ROWS || spent + (costs[i] ?? 0) > budget
    if (isCut) return false
    plain += 1
    spent += costs[i] ?? 0
    return true
  })
  return { rows: kept, isCut }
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
