import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Mark, Worker } from '../types'
import { castFor, CHARACTERS, toneFor } from './characters'
import { figure, POSES, shellOf } from './figure'
import type { Outfit, Pose, ToneId } from './figure'
import { minutesOffset, momentOf } from './moment'
import { favoriteOf, readFavorite } from './shared'
import { gitMarks, inside, join, LINGER_MS, parents, resolve, rowsOf, sorted, touchOf } from './tree'

const PANE = 'krabbenbaum'
const root = atom({ plugin: 'krabbenbaum', key: 'root' } as const, '')
const dirs = atom({ plugin: 'krabbenbaum', key: 'dirs' } as const, {}, { shape: 'dirs-1' })
const open = atom({ plugin: 'krabbenbaum', key: 'open' } as const, [])
const marks = atom({ plugin: 'krabbenbaum', key: 'marks' } as const, {})
const workers = atom({ plugin: 'krabbenbaum', key: 'workers' } as const, [], { shape: 'workers-1' })
const git = atom({ plugin: 'krabbenbaum', key: 'git' } as const, {})
const isTouchedOnly = atom({ plugin: 'krabbenbaum', key: 'isTouchedOnly' } as const, false)
const day = atom({ plugin: 'krabbenbaum', key: 'day' } as const, 0)
const shared = atom({ plugin: 'krabbenbaum', key: 'favorite' } as const, '')
const dressed = atom({ plugin: 'krabbenbaum', key: 'dressed' } as const, '')

let showHidden = false
let sweeper: { cancel: () => void } | undefined

async function list($: EngineInterface, dir: string): Promise<void> {
  const found = await $.fs.list(dir).catch(() => [])
  // A link that leads to a folder is left closed, so the tree cannot go in circles.
  await update($, dirs, all => ({ ...all, [dir]: sorted(found.map(e => ({ name: e.name, isDir: e.kind === 'dir' })), showHidden) }))
}

async function readGit($: EngineInterface): Promise<void> {
  const at = await read($, root)
  if (!at) return
  const top = await $.process.run(['git', '-C', at, 'rev-parse', '--show-toplevel'], { timeoutMs: 4000 }).catch(() => undefined)
  if (top?.exitCode !== 0) return void (await update($, git, () => ({})))
  const out = await $.process.run(['git', '--no-optional-locks', '-C', at, 'status', '--porcelain', '-z'], { timeoutMs: 8000 }).catch(() => undefined)
  if (out?.exitCode === 0) await update($, git, () => gitMarks(top.stdout.trim(), out.stdout))
}

async function reload($: EngineInterface): Promise<void> {
  const at = await read($, root)
  if (!at) return
  await Promise.all([at, ...(await read($, open))].map(dir => list($, dir)))
  await readGit($)
}

async function begin($: EngineInterface): Promise<void> {
  const at = (await $.session.root().catch(() => '')) || (await $.session.cwd())
  await update($, root, () => at)
  const now = await $.clock.now()
  const minutes = await $.process.run(['date', '+%z'], { timeoutMs: 3000 }).then(out => minutesOffset(out.stdout), () => 0)
  await update($, day, () => now + minutes * 60_000)
  const code = await readFavorite($)
  await update($, shared, () => code)
  await reload($)
}

/** Opens the folders above a file, reading the ones not read yet. */
async function reveal($: EngineInterface, path: string): Promise<void> {
  const at = await read($, root)
  const above = parents(at, path)
  if (!above.length) return
  await update($, open, all => [...new Set([...all, ...above])])
  const known = await read($, dirs)
  await Promise.all(above.filter(dir => !known[dir]).map(dir => list($, dir)))
}

async function sweep($: EngineInterface): Promise<void> {
  const now = await $.clock.now()
  const all = await read($, workers)
  const left = all.filter(w => w.isBusy || now - w.at < LINGER_MS)
  if (left.length !== all.length) await update($, workers, () => left)
  if (!left.length) {
    sweeper?.cancel()
    sweeper = undefined
  }
}

async function arrive($: EngineInterface, id: string, path: string, pose: Pose): Promise<void> {
  const label = id === 'main' ? 'Claude' : ((await $.agent.list().catch(() => [])).find(a => a.id === id)?.description ?? 'Sub-Agent')
  const at = await $.clock.now()
  const one: Worker = { id, path, pose, label, at, isBusy: true }
  await update($, workers, all => [...all.filter(w => w.id !== id), one])
  await reveal($, path)
  sweeper ??= $.clock.every(2000, () => void sweep($).catch(() => undefined))
}

async function leave($: EngineInterface, id: string, path: string, mark: Mark, isDone: boolean): Promise<void> {
  const at = await $.clock.now()
  await update($, workers, all => all.map(w => (w.id === id && w.path === path ? { ...w, isBusy: false, at } : w)))
  if (!isDone) return
  await update($, marks, all => (all[path] === 'write' ? all : { ...all, [path]: mark }))
  const dir = path.slice(0, path.lastIndexOf('/'))
  const known = await read($, dirs)
  // A file written for the first time is not in its folder's list yet.
  if (mark === 'write' && known[dir] && !known[dir].some(e => join(dir, e.name) === path)) await list($, dir)
  if (mark === 'write') await readGit($)
}

async function toggle($: EngineInterface, path: string): Promise<void> {
  const isOpen = (await read($, open)).includes(path)
  if (!isOpen) await list($, path)
  await update($, open, all => (isOpen ? all.filter(p => p !== path) : [...all, path]))
}

/** Who Krabbenteam has on show, by agent; empty where that mod is not there. */
async function crewOf($: EngineInterface): Promise<Record<string, { character: string; tone: string }>> {
  try {
    const got = (await $.state.get({ plugin: 'krabbenteam', key: 'crew' } as never)) as { value?: unknown }
    const held = got?.value as { value?: unknown } | unknown[] | undefined
    const crew = (Array.isArray(held) ? held : Array.isArray(held?.value) ? held.value : []) as { id: string; character: string; tone: string }[]
    return Object.fromEntries(crew.map(m => [m.id, m]))
  } catch {
    return {}
  }
}

export const register: Register = (on, options) => {
  showHidden = options.versteckte === 'an'
  const moves = options.bewegung !== 'aus'

  /** Krabbenteam's crab for an agent where that mod runs, so it is the same one in both; else one of our own. */
  const dress = (id: string, now: number, crew: Record<string, { character: string; tone: string }>, favorite: Outfit | undefined, task: string): { outfit: Outfit; name: string } => {
    if (id === 'main' && favorite) return { outfit: favorite, name: 'Claude' }
    const seed = id === 'main' ? `tag${Math.floor(now / 10_800_000)}` : `${id}:0`
    const known = crew[id]
    const who = CHARACTERS.find(c => c.id === (id === 'main' ? task : known?.character)) ?? castFor(seed, momentOf(now), new Set())
    const tone = (known?.tone as ToneId | undefined) ?? toneFor(seed, new Set())
    return { outfit: { tone, hat: who.hat, face: who.face, sky: 'keiner' }, name: id === 'main' ? 'Claude' : who.name }
  }
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'baum', description: 'Den Dateibaum mit den Krabben öffnen' })
    void begin($).catch(() => undefined)
    if (options.start !== 'aus') void $.ui.open({ id: PANE, title: 'Krabbenbaum' }).catch(() => undefined)
    return next(e)
  })
  on('command.run', { command: 'baum' }, async $ => {
    await begin($)
    await $.ui.open({ id: PANE, title: 'Krabbenbaum' })
    return { text: 'Der Krabbenbaum ist offen.' }
  })

  on('turn.start', async ($, e, next) => {
    if (!e.agentId) {
      const now = await $.clock.now()
      const who = castFor(`tag${Math.floor(now / 10_800_000)}`, momentOf(await read($, day)), new Set(), e.text)
      await update($, dressed, () => who.id)
      const code = await readFavorite($)
      await update($, shared, () => code)
    }
    return next(e)
  })
  on('tool.call', async ($, e, next) => {
    const touch = touchOf(e.tool, e as unknown as Record<string, unknown>)
    if (!touch) return next(e)
    const at = await read($, root)
    const path = resolve(await $.session.cwd().catch(() => at), touch.path)
    if (!at || !inside(at, path)) return next(e)
    const id = e.agentId ?? 'main'
    void arrive($, id, path, touch.pose).catch(() => undefined)
    let isDone = false
    try {
      const ran = await next(e)
      isDone = !('deny' in ran && ran.deny)
      return ran
    } finally {
      void leave($, id, path, touch.mark, isDone).catch(() => undefined)
    }
  })
  // Shell commands may have changed anything, so the open folders are read again after the turn.
  on('turn.complete', async ($, e, next) => {
    if (!e.agentId) void reload($).catch(() => undefined)
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const elements = $.ui.resolve(e)
    const { Box, Text, Button } = elements
    const [at, d, o, m, w, g, only, now, crew, code, task] = await Promise.all([read($, root), read($, dirs), read($, open), read($, marks), read($, workers), read($, git), read($, isTouchedOnly), read($, day), crewOf($), read($, shared), read($, dressed)])
    const favorite = favoriteOf(options.lieblingskrabbe, code)?.outfit
    const rows = rowsOf({ root: at, dirs: d, open: o, marks: m, workers: w, git: g, isTouchedOnly: only })
    const count = Object.keys(m).length
    return (
      <Box flexDirection="column">
        <Box flexDirection="row" alignItems="center" gap={1}>
          <Text bold>{at.slice(at.lastIndexOf('/') + 1) || 'Projekt'}</Text>
          <Button key="only" plain dimColor onPress={() => update($, isTouchedOnly, v => !v)}>{only ? 'Alle zeigen' : `Nur berührte (${count})`}</Button>
          <Button key="reload" plain dimColor onPress={() => void reload($)}>Neu lesen</Button>
        </Box>
        {rows.length === 0 && <Text dimColor>{only ? 'Claude hat noch keine Datei berührt.' : 'Dieser Ordner ist leer.'}</Text>}
        {rows.map(row => (
          <Box key={row.path} flexDirection="row" alignItems="center" gap={1} paddingLeft={row.depth * 2}>
            <Button
              key={`zeile:${row.path}`}
              plain
              {...(row.mark || row.isDir || row.workers.length ? {} : { dimColor: true })}
              onPress={() => void (row.isDir ? toggle($, row.path) : $.prompt.fill({ text: `@${row.path.slice(at.length + 1)} `, mode: 'insert' }))}
            >
              {`${row.isDir ? (row.isOpen ? '▾ ' : '▸ ') : '  '}${row.name}`}
            </Button>
            {row.mark && <Text color={row.mark === 'write' ? '#d98a3a' : '#9a86d6'}>●</Text>}
            {row.git && <Text dimColor>{row.git}</Text>}
            {row.workers.map(one => {
              const { outfit, name } = dress(one.id, now, crew, favorite, task)
              const pose = (one.isBusy ? one.pose : 'denken') as Pose
              return (
                <Box key={`krabbe:${one.id}`} flexDirection="row" alignItems="center" gap={1}>
                  {'Svg' in elements ? <elements.Svg source={figure(pose, outfit, moves && one.isBusy)} alt={POSES[pose]} width={45} height={36} isInteractive /> : <Text color={shellOf(outfit.tone).base}>▟█▙</Text>}
                  <Text dimColor wrap="truncate">{`${name} ${POSES[pose]}`}</Text>
                </Box>
              )
            })}
          </Box>
        ))}
      </Box>
    )
  })
}
