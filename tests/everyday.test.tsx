import { expect, mock, test } from 'claude-code/testing'

import type { Mark, Worker } from '../types'
import { isPrivate } from '../hooks/files'
import { fit, gitMarks, PER_FOLDER, rowsOf, stateOf } from '../hooks/tree'

const w = (path: string, id = 'main'): Worker => ({ id, path, pose: 'bauen', label: 'Claude', at: 0, isBusy: true })
const base = { root: '/p', marks: {} as Record<string, Mark>, workers: [] as Worker[], git: {} as Record<string, string>, isTouchedOnly: false }
const pane = (id = 'krabbenexplorer', surface: 'desktop' | 'vscode' = 'desktop') => ({ plugin: 'krabbenexplorer', component: 'Pane', requestId: id, surface, props: { title: 'x', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} } }) as const
type Disk = Record<string, { name: string; kind: string; size: number }[]>
type Ran = { exitCode: number; stdout: string; isStdoutTruncated?: boolean }
const file = (name: string) => ({ name, kind: 'file', size: 1 })
const dir = (name: string) => ({ name, kind: 'dir', size: 0 })
const none: Ran = { exitCode: 1, stdout: '' }

/** A made-up disk under /p, and every process and folder the mod asked for. */
function world(on: any, disk: Disk, run: (argv: string[]) => Ran | Promise<Ran> = () => none) {
  const clock = mock.clock(on, { now: 1000 })
  const ran: string[][] = []
  const listed: string[] = []
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
  on('session.root', () => ({ value: '/p' }))
  on('session.cwd', () => ({ value: '/p' }))
  on('command.register', () => ({ value: { command: 'explorer' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('process.run', async (_: unknown, e: any) => {
    ran.push([...e.argv])
    return { value: { stderr: '', isStdoutTruncated: false, ...(await run(e.argv)) } }
  })
  on('fs.list', (_: unknown, e: any) => {
    listed.push(e.path)
    if (!disk[e.path]) throw new Error('ENOENT')
    return { value: disk[e.path] }
  })
  return { clock, ran, listed }
}
const textsOf = async (ui: any) => (await ui.findAll({ type: 'Text' })).map((x: any) => String(x.text)) as string[]
const texts = async ($: any, id?: string) => {
  const ui = await $.ui.mount(pane(id))
  const all = await textsOf(ui)
  await ui.unmount()
  return all
}
const start = async ($: any, clock: any) => {
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await clock.advance(50)
}
const edit = (path: string) => ({ tool: 'Edit', file_path: path, old_string: 'a', new_string: 'b' }) as never

test('a workflow agent, in no list, has its crab beside the file', async ($, on) => {
  const { clock } = world(on, { '/p': [file('a.md')] })
  on('agent.list', () => new Promise(() => undefined) as never)
  on('tool.call', async () => {
    await clock.advance(10)
    const all = await texts($)
    expect(all.filter(t => / baut um$/.test(t)).length).toBe(1)
    expect(all).not.toContain('Claude baut um')
    return { result: {} } as never
  })
  await start($, clock)
  await $.tool.call({ ...(edit('/p/a.md') as object), agentId: 'w1' } as never)
})

test('a file in a new folder stays in the tree', async ($, on) => {
  const disk: Disk = { '/p': [file('a.md')] }
  const { clock, listed } = world(on, disk)
  on('tool.call', () => {
    disk['/p'] = [file('a.md'), dir('neu')]
    disk['/p/neu'] = [dir('tief')]
    disk['/p/neu/tief'] = [file('y.ts')]
    return { result: {} } as never
  })
  await start($, clock)
  await $.tool.call({ tool: 'Write', file_path: '/p/neu/tief/y.ts', content: 'x' } as never)
  await clock.advance(12_000)
  expect(await texts($)).toContain('y.ts')
  const before = listed.length
  await $.tool.call(edit('/p/neu/tief/y.ts'))
  await clock.advance(12_000)
  expect(listed.length).toBe(before)
})

const REPO = (a: string[]): Ran => {
  // /p is a folder of projects and no repository; /p/eins and /p/zwei are.
  const at = a[a.indexOf('-C') + 1] ?? ''
  const top = /^\/p\/(eins|zwei)/.exec(at)?.[0]
  if (a[0] !== 'git' || !top) return { exitCode: 128, stdout: '' }
  return { exitCode: 0, stdout: a.includes('--show-toplevel') ? `${top}\n` : a.includes('status') ? ' M a.ts\0' : a.includes('diff') ? '@@ -1 +1 @@\n-a\n+b\n' : '' }
}
test('in a folder of projects each file is asked about in its own repository', async ($, on) => {
  const { clock, ran } = world(on, { '/p': [dir('eins'), dir('zwei'), dir('drei')], '/p/eins': [file('a.ts'), dir('src')], '/p/eins/src': [file('b.ts')], '/p/zwei': [file('a.ts')], '/p/drei': [] }, REPO)
  on('fs.stat', () => ({ value: { kind: 'file', size: 3, mtimeMs: 0 } }) as never)
  on('fs.read', () => ({ value: 'b' }) as never)
  await start($, clock)
  const tree = await $.ui.mount(pane('krabbenexplorer', 'vscode'))
  for (const key of ['d:/p/eins', 'd:/p/eins/src', 'd:/p/zwei']) {
    await tree.press({ key })
    await clock.advance(1000)
  }
  expect((await texts($)).filter(t => t === 'M').length).toBe(2)
  const n = ran.length
  await tree.press({ key: 'reload' })
  await clock.advance(1000)
  expect(ran.slice(n).filter(a => a.includes('status')).length).toBe(2)
  await tree.press({ key: 'f:/p/eins/a.ts' })
  await tree.unmount()
  const shown = await $.ui.mount(pane('krabbenexplorer-datei'))
  expect((await shown.find({ key: 'ansicht' })) !== undefined).toBe(true)
  await shown.unmount()
})

test('a deleted file has a row with D, a deleted folder too', () => {
  const git = gitMarks('/p', ' D src/weg.ts\0 D alt/x.ts\0 D .punkt\0')
  const t = { ...base, git, open: ['/p/src', '/p/alt'], dirs: { '/p': [{ name: 'src', isDir: true }], '/p/src': [{ name: 'a.ts', isDir: false }] } }
  expect(rowsOf(t).map(r => [r.name, r.git])).toEqual([['alt', undefined], ['x.ts', 'D'], ['src', undefined], ['a.ts', undefined], ['weg.ts', 'D']])
  expect(rowsOf({ ...t, hasHidden: true }).map(r => r.name)).toContain('.punkt')
})

test('a click on a deleted file shows what was in it', async ($, on) => {
  const { clock } = world(on, { '/p': [dir('.git'), file('a.md')] }, a => {
    // git itself cannot start in a folder that is gone.
    if (a[2] !== '/p' && a[3] !== '/p') return { exitCode: 128, stdout: '' }
    return { exitCode: 0, stdout: a.includes('--show-toplevel') ? '/p\n' : a.includes('status') ? ' D alt/weg.ts\0' : a.includes('diff') ? '@@ -1 +0,0 @@\n-weg\n' : '' }
  })
  on('fs.stat', (_, e) => {
    if (e.path !== '/p') throw new Error('ENOENT')
    return { value: { kind: 'dir', size: 0, mtimeMs: 0 } } as never
  })
  await start($, clock)
  const tree = await $.ui.mount(pane('krabbenexplorer', 'vscode'))
  await tree.press({ key: 'd:/p/alt' })
  await clock.advance(1000)
  await tree.press({ key: 'f:/p/alt/weg.ts' })
  await tree.unmount()
  const shown = await $.ui.mount(pane('krabbenexplorer-datei'))
  expect((await shown.find({ type: 'Code' }))?.props.format).toBe('diff')
  await shown.unmount()
})

test('a failed edit leaves no mark', async ($, on) => {
  const { clock } = world(on, { '/p': [file('a.md')] })
  on('tool.call', () => ({ isError: true, result: 'String to replace not found', text: 'String to replace not found' }) as never)
  await start($, clock)
  await $.tool.call(edit('/p/a.md'))
  await clock.advance(12_000)
  const all = await texts($)
  expect(all).toContain('a.md')
  expect(all).not.toContain('●')
})

const many = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `bild${i}.png`, isDir: false }))
test('a big folder is cut, the crab and what was touched stay', () => {
  const t = { ...base, open: ['/p/assets', '/p/src'], marks: { '/p/assets/bild249.png': 'read' as const }, workers: [w('/p/src/x.ts'), w('/p/assets/bild200.png', 'b')], dirs: { '/p': [{ name: 'assets', isDir: true }, { name: 'src', isDir: true }], '/p/assets': many(250), '/p/src': [{ name: 'x.ts', isDir: false }] } }
  const rows = rowsOf(t)
  expect(rows.filter(r => r.workers.length).map(r => r.name)).toEqual(['bild200.png', 'x.ts'])
  expect(rows.map(r => r.name)).toContain('bild249.png')
  expect(rows.filter(r => r.more).map(r => [r.path, r.more, r.depth])).toEqual([['/p/assets', 250 - PER_FOLDER - 2, 1]])
  const full = rowsOf({ ...t, full: ['/p/assets'] })
  expect(full.some(r => r.more)).toBe(false)
  expect(full.filter(r => r.workers.length).map(r => r.name)).toEqual(['bild200.png', 'x.ts'])
})

test('where drawing runs short, a crab and the folders above it are drawn first', () => {
  const rows = rowsOf({ ...base, open: ['/p/assets', '/p/src'], workers: [w('/p/src/x.ts')], dirs: { '/p': [{ name: 'assets', isDir: true }, { name: 'src', isDir: true }], '/p/assets': many(50), '/p/src': [{ name: 'x.ts', isDir: false }] } })
  const cut = fit(rows, () => 10, 100)
  expect(cut.isCut).toBe(true)
  expect(cut.rows.length).toBe(10)
  expect(cut.rows.slice(-2).map(r => r.name)).toEqual(['src', 'x.ts'])
  expect(fit(rows, () => 1, 100)).toEqual({ rows, isCut: false })
})

test('«und n weitere» opens the rest of a folder, and crabs show below it', async ($, on) => {
  const { clock } = world(on, { '/p': [dir('assets'), dir('src')], '/p/assets': many(250).map(f => file(f.name)), '/p/src': [file('x.ts')] })
  on('tool.call', async () => {
    await clock.advance(10)
    expect(await texts($)).toContain('Claude baut um')
    return { result: {} } as never
  })
  await start($, clock)
  const ui = await $.ui.mount(pane('krabbenexplorer', 'vscode'))
  await ui.press({ key: 'd:/p/assets' })
  expect((await ui.find({ key: 'm:/p/assets' }))?.text).toContain(`und ${250 - PER_FOLDER} weitere`)
  await ui.press({ key: 'm:/p/assets' })
  expect((await ui.find({ key: 'm:/p/assets' })) === undefined).toBe(true)
  expect((await ui.find({ key: 'f:/p/assets/bild100.png' })) !== undefined).toBe(true)
  await ui.unmount()
  await $.tool.call(edit('/p/src/x.ts'))
})

test('what the filter counts, it also shows: dot folders and build folders', async ($, on) => {
  const { clock } = world(on, { '/p': [dir('.github'), dir('dist')], '/p/.github': [file('x.yml')], '/p/dist': [file('out.js')] })
  on('tool.call', () => ({ result: {} }) as never)
  await start($, clock)
  await $.tool.call(edit('/p/.github/x.yml'))
  await $.tool.call(edit('/p/dist/out.js'))
  await clock.advance(12_000)
  expect(await texts($)).not.toContain('x.yml')
  const ui = await $.ui.mount(pane())
  await ui.press({ key: 'only' })
  const all = await textsOf(ui)
  await ui.unmount()
  expect(all).toContain('x.yml')
  expect(all).toContain('out.js')
})

test('a file in a new folder is new, one in a repository of its own is not', () => {
  const git = gitMarks('/p', '?? frisch/\0?? fremd/\0')
  const rows = rowsOf({ ...base, git, repos: ['/p/fremd'], open: ['/p/frisch', '/p/fremd'], dirs: { '/p': [{ name: 'fremd', isDir: true }, { name: 'frisch', isDir: true }], '/p/frisch': [{ name: 'eins.ts', isDir: false }], '/p/fremd': [{ name: 'zwei.ts', isDir: false }] } })
  expect(rows.map(r => [r.name, r.git])).toEqual([['fremd', 'N'], ['zwei.ts', undefined], ['frisch', 'N'], ['eins.ts', 'N']])
  expect(stateOf(git, [], '/p/frisch/tief/drei.ts')).toBe('N')
  expect(stateOf({ '/p/a': 'M' }, [], '/p/a/b')).toBe(undefined)
})

test('the open preview follows «Neu laden» and the end of a turn', async ($, on) => {
  let [text, mtimeMs, reads] = ['alt', 1, 0]
  const { clock } = world(on, { '/p': [file('a.ts')] })
  on('fs.stat', () => ({ value: { kind: 'file', size: 3, mtimeMs } }) as never)
  on('fs.read', (_, e) => {
    if (String(e.path).endsWith('a.ts')) reads += 1
    return { value: text } as never
  })
  on('turn.complete', () => ({ text: '' }) as never)
  await start($, clock)
  const tree = await $.ui.mount(pane('krabbenexplorer', 'vscode'))
  await tree.press({ key: 'f:/p/a.ts' })
  const source = async () => {
    const shown = await $.ui.mount(pane('krabbenexplorer-datei'))
    const got = (await shown.find({ type: 'Code' }))?.props.source
    await shown.unmount()
    return got
  }
  expect(await source()).toBe('alt')
  text = 'neu'
  await tree.press({ key: 'reload' })
  await clock.advance(1000)
  expect(await source()).toBe('neu')
  const before = reads
  await $.turn.complete({ reason: 'completed', answer: '', text: '' } as never)
  await clock.advance(1000)
  expect(reads).toBe(before)
  ;[text, mtimeMs] = ['neuer', 2]
  await $.turn.complete({ reason: 'completed', answer: '', text: '' } as never)
  await clock.advance(1000)
  expect(await source()).toBe('neuer')
  await tree.unmount()
})

test('the usual key files stay shut, code about the environment opens', () => {
  for (const n of ['.envrc', '.dev.vars', 'prod.env', '.git-credentials', 'terraform.tfvars', 'credentials.json', 'service-account-prod.json', '.pypirc']) expect(isPrivate(`/p/${n}`)).toBe(true)
  for (const n of ['prod.env.example', 'env.ts', 'env.d.ts', 'environment.ts', 'service.json']) expect(isPrivate(`/p/${n}`)).toBe(false)
})

const hint = 'Nicht alle Dateien sind erfasst.'
const searched = async ($: any, words: string) => {
  const ui = await $.ui.mount(pane())
  await ui.input({ key: 'suche', text: words, kind: 'change' })
  const all = await textsOf(ui)
  await ui.unmount()
  return all
}
test('the search reaches far into a big repository', async ($, on) => {
  const all = Array.from({ length: 50_000 }, (_, i) => `src/f${i}.ts`)
  const { clock } = world(on, { '/p': [dir('src')] }, a => (a.includes('ls-files') ? { exitCode: 0, stdout: `${all.join('\0')}\0` } : none))
  await start($, clock)
  const got = await searched($, 'f45000')
  expect(got).toContain('f45000.ts')
  expect(got).not.toContain(hint)
})
test('without git the search goes to any depth, past the worktrees, and says when it was cut', async ($, on) => {
  const deep = 'a/b/c/d/e/f/g/h/i/j/tief.ts'
  const { clock, ran } = world(on, { '/p': [dir('a')] }, a => (a[0] === 'find' ? { exitCode: 0, stdout: `./${deep}\0./a/halb`, isStdoutTruncated: true } : none))
  await start($, clock)
  const got = await searched($, 'tief')
  expect(got).toContain('tief.ts')
  expect(got).toContain(hint)
  expect(await searched($, 'halb')).toContain('Keine Datei gefunden.')
  const find = ran.find(a => a[0] === 'find') ?? []
  expect(find).not.toContain('-maxdepth')
  // In a folder of projects each project has worktrees of its own.
  expect(find[find.indexOf('-path') + 1]).toBe('*/.claude/worktrees')
})
test('a search that could not read the files says so', async ($, on) => {
  const { clock } = world(on, { '/p': [] }, a => {
    if (a[0] === 'find') throw new Error('timed out')
    return none
  })
  await start($, clock)
  expect(await searched($, 'x')).toContain(hint)
})

test('twelve edits at once ask git once, and never twice at a time', async ($, on) => {
  let [busy, most] = [0, 0]
  const { clock, ran } = world(on, { '/p': [file('a.md')] }, async a => {
    if (a.includes('status')) {
      busy += 1
      most = Math.max(most, busy)
      await Promise.resolve()
      busy -= 1
    }
    return { exitCode: 0, stdout: a.includes('--show-toplevel') ? '/p\n' : '' }
  })
  on('tool.call', () => ({ result: {} }) as never)
  on('turn.complete', () => ({ text: '' }) as never)
  await start($, clock)
  const n = ran.length
  await Promise.all(Array.from({ length: 12 }, () => $.tool.call(edit('/p/a.md'))))
  await clock.advance(5000)
  expect(ran.slice(n).map(a => (a.includes('status') ? 'status' : a.join(' ')))).toEqual(['status'])
  await Promise.all([1, 2, 3].map(() => $.turn.complete({ reason: 'completed', answer: '', text: '' } as never)))
  await clock.advance(5000)
  expect(most).toBe(1)
})
