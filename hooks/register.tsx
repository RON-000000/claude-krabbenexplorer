import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Mark, Preview, Worker } from '../types'
import { castFor, CHARACTERS, toneFor } from './characters'
import { figure, POSES, shellOf } from './figure'
import type { Outfit, Pose, ToneId } from './figure'
import { headOf, hunksOf, isPrivate, search, viewOf } from './files'
import { GIT_INK, GIT_WORD, iconOf, MARK_INK, ROW_H, rowArt } from './look'
import { minutesOffset, momentOf } from './moment'
import { favoriteOf, readFavorite } from './shared'
import { gitMarks, SKIP, inside, join, LINGER_MS, MAX_ROWS, parents, resolve, rowsOf, sorted, touchOf } from './tree'

const PANE = 'krabbenexplorer'
const FILE_PANE = 'krabbenexplorer-datei'
const CRAB_H = 32
// The app refuses a drawing that is too long, so rows stop before that; the search finds the rest.
const MAX_ART = 150_000
const root = atom({ plugin: 'krabbenexplorer', key: 'root' } as const, '')
const dirs = atom({ plugin: 'krabbenexplorer', key: 'dirs' } as const, {}, { shape: 'dirs-1' })
const open = atom({ plugin: 'krabbenexplorer', key: 'open' } as const, [])
const marks = atom({ plugin: 'krabbenexplorer', key: 'marks' } as const, {})
const workers = atom({ plugin: 'krabbenexplorer', key: 'workers' } as const, [], { shape: 'workers-1' })
const git = atom({ plugin: 'krabbenexplorer', key: 'git' } as const, {})
const isTouchedOnly = atom({ plugin: 'krabbenexplorer', key: 'isTouchedOnly' } as const, false)
const day = atom({ plugin: 'krabbenexplorer', key: 'day' } as const, 0)
const shared = atom({ plugin: 'krabbenexplorer', key: 'favorite' } as const, '')
const dressed = atom({ plugin: 'krabbenexplorer', key: 'dressed' } as const, '')
const hasHidden = atom({ plugin: 'krabbenexplorer', key: 'hasHidden' } as const, false)
const query = atom({ plugin: 'krabbenexplorer', key: 'query' } as const, '')
const preview = atom({ plugin: 'krabbenexplorer', key: 'preview' } as const, null, { shape: 'preview-1' })

// Every file below the root, for the search; paths from the root on.
let files: string[] = []
let sweeper: { cancel: () => void } | undefined

async function list($: EngineInterface, dir: string): Promise<void> {
  const found = await $.fs.list(dir).catch(() => [])
  const showHidden = await read($, hasHidden)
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

async function readFiles($: EngineInterface): Promise<void> {
  const at = await read($, root)
  const known = await $.process.run(['git', '-C', at, 'ls-files', '-co', '--exclude-standard', '-z'], { timeoutMs: 8000 }).catch(() => undefined)
  if (known?.exitCode === 0) {
    files = known.stdout.split('\0').filter(Boolean).slice(0, 40_000)
    return
  }
  const skip = [...SKIP].flatMap((name, i) => [...(i ? ['-o'] : []), '-name', name])
  const out = await $.process.run(['find', at, '-maxdepth', '8', '(', ...skip, ')', '-prune', '-o', '-type', 'f', '-print0'], { timeoutMs: 8000 }).catch(() => undefined)
  files = (out?.stdout ?? '').split('\0').filter(p => inside(at, p)).map(p => p.slice(at.length + 1)).slice(0, 40_000)
}

async function reload($: EngineInterface): Promise<void> {
  const at = await read($, root)
  if (!at) return
  await Promise.all([at, ...(await read($, open))].map(dir => list($, dir)))
  await Promise.all([readGit($), readFiles($)])
}

/** Shows a file in the second pane, its changes since the last commit beside it. */
async function show($: EngineInterface, path: string, shows: Preview['shows'] = 'file'): Promise<void> {
  const at = await read($, root)
  const next: Preview = { path, view: viewOf(path), text: '', note: '', diff: '', shows }
  if (isPrivate(path)) {
    next.view = 'none'
    next.note = 'Diese Datei enthält wahrscheinlich Schlüssel. Der Krabbenexplorer öffnet sie deshalb nicht.'
  } else {
    const stat = await $.fs.stat(path).catch(() => undefined)
    if (!stat) next.note = 'Die Datei gibt es nicht mehr.'
    else if (next.view === 'none') next.note = 'Für diesen Dateityp gibt es hier keine Vorschau.'
    else if (stat.size > 1_500_000) next.note = 'Die Datei ist zu gross für die Vorschau.'
    else if (next.view === 'png') next.text = (await $.fs.read(path, { as: 'bytes' }).catch(() => ({ base64: '' }))).base64
    else {
      const text = String(await $.fs.read(path).catch(() => ''))
      if (text.slice(0, 4000).includes('\0')) next.note = 'Das ist keine Textdatei.'
      else {
        const head = headOf(text)
        next.text = head.text
        if (head.left) next.note = `Nur der Anfang, ${head.left} Zeilen fehlen.`
      }
    }
    if (next.note && !next.text) next.view = 'none'
    const out = await $.process.run(['git', '-C', at, '--no-pager', 'diff', '--no-color', '--no-ext-diff', 'HEAD', '--', path], { timeoutMs: 6000 }).catch(() => undefined)
    if (out?.exitCode === 0) next.diff = headOf(hunksOf(out.stdout)).text
  }
  await update($, preview, () => next)
}

async function openFile($: EngineInterface, path: string): Promise<void> {
  await show($, path)
  await $.ui.open({ id: FILE_PANE, title: path.slice(path.lastIndexOf('/') + 1) })
}

async function insert($: EngineInterface, path: string): Promise<void> {
  const at = await read($, root)
  await $.prompt.fill({ text: `@${path.slice(at.length + 1)} `, mode: 'insert' })
}

/** Hands a file to the system: shown in its folder, or opened with its own program. */
async function handOver($: EngineInterface, path: string, how: 'folder' | 'program'): Promise<void> {
  const mac = how === 'folder' ? ['open', '-R', path] : ['open', path]
  const other = ['xdg-open', how === 'folder' ? path.slice(0, path.lastIndexOf('/')) : path]
  const ran = await $.process.run(mac, { timeoutMs: 5000 }).catch(() => $.process.run(other, { timeoutMs: 5000 })).catch(() => undefined)
  if (ran?.exitCode !== 0) $.ui.toast('Das System konnte die Datei nicht öffnen.')
}

async function press($: EngineInterface, id: string): Promise<void> {
  const [kind, path] = [id.slice(0, 1), id.slice(2)]
  if (kind === 'd') await toggle($, path)
  else if (kind === 'f') await openFile($, path)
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
  // A file on show follows the edit.
  const on = await read($, preview)
  if (mark === 'write' && on?.path === path) await show($, path, on.shows)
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
  const startsHidden = options.versteckte === 'an'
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
    await $.command.register({ name: 'explorer', description: 'Den Dateibaum mit den Krabben öffnen' })
    await update($, hasHidden, () => startsHidden)
    void begin($).catch(() => undefined)
    if (options.start !== 'aus') void $.ui.open({ id: PANE, title: 'Krabbenexplorer' }).catch(() => undefined)
    return next(e)
  })
  on('command.run', { command: 'explorer' }, async $ => {
    await begin($)
    await $.ui.open({ id: PANE, title: 'Krabbenexplorer' })
    return { text: 'Der Krabbenexplorer ist offen.' }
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

  on('ui.message', async ($, e, next) => {
    if (e.requestId !== PANE) return next(e)
    const id = typeof e.data === 'object' && e.data !== null && 'press' in e.data ? e.data.press : undefined
    if (typeof id === 'string') await press($, id)
    return {}
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const elements = $.ui.resolve(e)
    const { Box, Text, Button, Input } = elements
    const [at, d, o, m, w, g, only, now, crew, code, task, q, hidden, shown] = await Promise.all([read($, root), read($, dirs), read($, open), read($, marks), read($, workers), read($, git), read($, isTouchedOnly), read($, day), crewOf($), read($, shared), read($, dressed), read($, query), read($, hasHidden), read($, preview)])
    const favorite = favoriteOf(options.lieblingskrabbe, code)?.outfit
    const rows = rowsOf({ root: at, dirs: d, open: o, marks: m, workers: w, git: g, isTouchedOnly: only })
    const count = Object.keys(m).length
    let art = 0
    /** One line of the list, clickable over its whole width where the app can do that. */
    const line = (id: string, icon: { name: string; depth: number; arrow: 'open' | 'closed' | 'none' }, name: string, ink: string | undefined, look: { isGone?: boolean; isDim?: boolean; height?: number }, tail: unknown, beside: unknown = null) => {
      const height = look.height ?? ROW_H
      const left = rowArt(icon.depth, icon.name, icon.arrow, height)
      const isOn = shown !== null && id === `f:${shown.path}`
      const label = <Text wrap="truncate-end" {...(ink ? { color: ink } : look.isDim ? { dimColor: true } : {})} {...(look.isGone ? { strikethrough: true } : {})}>{name}</Text>
      if (!('Svg' in elements)) {
        return (
          <Box key={id} flexDirection="row" gap={1} paddingLeft={icon.depth * 2}>
            <Button key={id} plain onPress={() => void press($, id)}>{`${icon.arrow === 'open' ? '▾' : icon.arrow === 'closed' ? '▸' : ' '} ${name}`}</Button>
            {beside as never}
            {tail as never}
          </Box>
        )
      }
      art += left.source.length + 400
      const hasSheet = e.surface === 'desktop' && 'Client' in elements
      return (
        <Box key={id} position="relative" flexDirection="row" alignItems="center" {...(isOn ? { backgroundColor: 'userMessageBackground' } : {})} hover={{ backgroundColor: 'userMessageBackground' }}>
          <elements.Svg source={left.source} alt={icon.arrow === 'none' ? 'Datei' : 'Ordner'} width={left.width} height={height} />
          <Box flexShrink={1} overflow="hidden">{hasSheet ? label : <Button key={id} plain label={name} onPress={() => void press($, id)} />}</Box>
          {beside as never}
          <Box flexGrow={1} />
          {tail as never}
          {hasSheet && 'Client' in elements && <Box position="absolute" top={0} left={0} right={0} bottom={0}><elements.Client key={`hit:${id}`} module="./hit.tsx" props={{ id }} width="100%" height="100%" /></Box>}
        </Box>
      )
    }
    const crabs = (at: Worker[]) => at.map(one => {
      const { outfit, name } = dress(one.id, now, crew, favorite, task)
      const pose = (one.isBusy ? one.pose : 'denken') as Pose
      const source = figure(pose, outfit, moves && one.isBusy)
      art += source.length
      return (
        <Box key={`krabbe:${one.id}`} flexDirection="row" alignItems="center" gap={1} paddingLeft={1} flexShrink={0}>
          {'Svg' in elements ? <elements.Svg source={source} alt={POSES[pose]} width={CRAB_H * 1.25} height={CRAB_H} isInteractive /> : <Text color={shellOf(outfit.tone).base}>▟█▙</Text>}
          <Text dimColor wrap="truncate-end">{`${name} ${POSES[pose]}`}</Text>
        </Box>
      )
    })
    const found = q.trim() ? search(files, q) : undefined
    const body = found
      ? found.map(f => line(`f:${join(at, f.path)}`, { name: iconOf(f.name, false), depth: 0, arrow: 'none' }, f.name, GIT_INK[g[join(at, f.path)] ?? ''], {}, <Text dimColor wrap="truncate-start">{f.dir}</Text>))
      : rows.map(row => {
        if (art > MAX_ART) return null
        const tail = (
          <Box flexDirection="row" alignItems="center" gap={1} flexShrink={0}>
            {row.mark && <Text color={MARK_INK[row.mark]}>●</Text>}
            {row.git ? <Text bold color={GIT_INK[row.git] ?? ''}>{row.git}</Text> : row.hasChanges ? <Text color={GIT_INK.M ?? ''}>•</Text> : null}
          </Box>
        )
        const ink = GIT_INK[row.git ?? (row.hasChanges ? 'M' : '')]
        return line(`${row.isDir ? 'd' : 'f'}:${row.path}`, { name: iconOf(row.name, row.isDir, row.isOpen), depth: row.depth, arrow: row.isDir ? (row.isOpen ? 'open' : 'closed') : 'none' }, row.name, ink, { isGone: row.git === 'D', isDim: row.name.startsWith('.'), ...(row.workers.length ? { height: CRAB_H } : {}) }, tail, crabs(row.workers))
      })
    const cut = !found && (body.includes(null) || rows.length >= MAX_ROWS)
    return (
      <Box flexDirection="column" gap={0}>
        <Input key="suche" label="Suchen" placeholder="Dateiname oder Pfad" value={q} submitLabel="öffnen" onInput={v => void update($, query, () => v)} onSubmit={v => { const first = search(files, v)[0]; if (first) void openFile($, join(at, first.path)) }} />
        <Text bold>{at.slice(at.lastIndexOf('/') + 1) || 'Projekt'}</Text>
        <Box flexDirection="row" flexWrap="wrap" gap={1}>
          {found ? (
            <Button key="leeren" onPress={() => update($, query, () => '')}>Suche leeren</Button>
          ) : (
            <Box flexDirection="row" flexWrap="wrap" gap={1}>
              <Button key="only" variant={only ? 'primary' : 'secondary'} onPress={() => update($, isTouchedOnly, v => !v)}>{`Nur berührte (${count})`}</Button>
              <Button key="versteckt" variant={hidden ? 'primary' : 'secondary'} onPress={() => void update($, hasHidden, v => !v).then(() => reload($))}>Versteckte</Button>
              <Button key="zu" onPress={() => update($, open, () => [])}>Zuklappen</Button>
              <Button key="reload" onPress={() => void reload($)}>Neu laden</Button>
            </Box>
          )}
        </Box>
        {found && found.length === 0 && <Text dimColor>Keine Datei gefunden.</Text>}
        {!found && rows.length === 0 && <Text dimColor>{only ? 'Claude hat noch keine Datei berührt.' : 'Dieser Ordner ist leer.'}</Text>}
        {body}
        {cut && <Text dimColor>Die Liste ist hier gekürzt. Klappe Ordner zu oder benutze die Suche.</Text>}
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: FILE_PANE }, async ($, e) => {
    const elements = $.ui.resolve(e)
    const { Box, Text, Button, Code, Markdown } = elements
    const [at, p, g] = await Promise.all([read($, root), read($, preview), read($, git)])
    if (!p) return <Text dimColor>Klicke im Krabbenexplorer auf eine Datei.</Text>
    const name = p.path.slice(p.path.lastIndexOf('/') + 1)
    const state = g[p.path]
    const isDiff = p.shows === 'diff'
    const content = () => {
      if (isDiff) return p.diff ? <Code source={p.diff} format="diff" path={name} /> : <Text dimColor>Keine Änderungen seit dem letzten Commit.</Text>
      if (p.view === 'none' || !p.text) return null
      if (p.view === 'markdown') return <Markdown text={p.text} />
      if (p.view === 'svg' && 'Svg' in elements && p.text.length < 60_000 && p.text.trimStart().startsWith('<svg')) return <elements.Svg source={p.text} alt={name} width={480} />
      if (p.view === 'png') return 'Image' in elements ? <elements.Image source={{ png: p.text }} columns={70} rows={26} alt={name} /> : null
      return <Code source={p.text} path={name} startLine={1} />
    }
    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="row" alignItems="center" gap={1}>
          {'Svg' in elements && <elements.Svg source={rowArt(0, iconOf(name, false), 'none').source} alt="Datei" width={40} height={ROW_H} />}
          <Text bold wrap="truncate-end">{name}</Text>
          {state && <Text color={GIT_INK[state] ?? ''}>{GIT_WORD[state] ?? state}</Text>}
        </Box>
        <Text dimColor wrap="truncate-start">{p.path.slice(at.length + 1)}</Text>
        <Box flexDirection="row" gap={1}>
          {(p.diff !== '' || isDiff) && <Button key="ansicht" onPress={() => update($, preview, x => (x ? { ...x, shows: (isDiff ? 'file' : 'diff') as Preview['shows'] } : x))}>{isDiff ? 'Ganze Datei' : 'Änderungen'}</Button>}
          <Button key="einsetzen" variant="primary" onPress={() => void insert($, p.path)}>Ins Eingabefeld</Button>
          <Button key="finder" onPress={() => void handOver($, p.path, 'folder')}>Im Ordner zeigen</Button>
          <Button key="programm" onPress={() => void handOver($, p.path, 'program')}>Öffnen</Button>
        </Box>
        {p.note !== '' && <Text dimColor>{p.note}</Text>}
        {content()}
      </Box>
    )
  })
}
