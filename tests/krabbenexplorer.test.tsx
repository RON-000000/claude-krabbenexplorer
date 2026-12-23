import { expect, mock, test } from 'claude-code/testing'

import type { Worker } from '../types'
import { headOf, hunksOf, isPrivate, MAX_CHARS, search, viewOf } from '../hooks/files'
import { ICONS } from '../hooks/icons'
import { iconOf, rowArt } from '../hooks/look'
import { gitMarks, parents, resolve, rowsOf, sorted, touchOf } from '../hooks/tree'

const T = { root: '/p', dirs: { '/p': [{ name: 'src', isDir: true }, { name: 'a.md', isDir: false }], '/p/src': [{ name: 'x.ts', isDir: false }] }, open: ['/p/src'], marks: {}, workers: [] as Worker[], git: {}, isTouchedOnly: false }
const worker = { id: 'main', path: '/p/src/x.ts', pose: 'bauen', label: 'Claude', at: 0, isBusy: true }

test('paths resolve, and only what is inside opens', () => {
  expect(resolve('/p/src', '../a.md')).toBe('/p/a.md')
  expect(resolve('/p', '/q/./b')).toBe('/q/b')
  expect(parents('/p', '/p/src/deep/x.ts')).toEqual(['/p/src', '/p/src/deep'])
  expect(parents('/p', '/p2/x.ts')).toEqual([])
})

test('calls name their file', () => {
  expect(touchOf('Edit', { file_path: '/p/a' })?.pose).toBe('bauen')
  expect(touchOf('Read', { file_path: '/p/a' })?.mark).toBe('read')
  expect(touchOf('Bash', { command: 'cat -n src/x.ts | head' })?.path).toBe('src/x.ts')
  expect(touchOf('Bash', { command: "sed -n '1,20p' \"a b.md\"" })?.path).toBe('a b.md')
  expect(touchOf('Bash', { command: 'cat $FILE' })).toBe(undefined)
  expect(touchOf('Bash', { command: 'npm test' })).toBe(undefined)
})

test('a crab sits at its file, or on the closed folder above it', () => {
  expect(rowsOf({ ...T, workers: [worker] }).map(r => [r.name, r.workers.length])).toEqual([['src', 0], ['x.ts', 1], ['a.md', 0]])
  expect(rowsOf({ ...T, open: [], workers: [worker] }).map(r => [r.name, r.workers.length])).toEqual([['src', 1], ['a.md', 0]])
  const fresh = { ...worker, path: '/p/src/neu/y.ts' }
  expect(rowsOf({ ...T, workers: [fresh] }).map(r => [r.name, r.isDir, r.workers.length])).toEqual([['src', true, 0], ['neu', true, 1], ['x.ts', false, 0], ['a.md', false, 0]])
  expect(rowsOf({ ...T, isTouchedOnly: true, marks: { '/p/src/x.ts': 'read' } }).map(r => r.name)).toEqual(['src', 'x.ts'])
})

test('folders come first, noise stays out, git reads right', () => {
  expect(sorted([{ name: 'b10', isDir: false }, { name: 'b2', isDir: false }, { name: 'node_modules', isDir: true }, { name: '.env', isDir: false }, { name: 'z', isDir: true }], false).map(e => e.name)).toEqual(['z', 'b2', 'b10'])
  expect(gitMarks('/p', ' M a.md\0?? neu/\0R  jetzt.ts\0vorher.ts\0 D weg.ts\0')).toEqual({ '/p/a.md': 'M', '/p/neu': 'N', '/p/jetzt.ts': 'M', '/p/weg.ts': 'D' })
})

test('an edit brings the crab, opens the folder and leaves a mark', async ($, on) => {
  const clock = mock.clock(on, { now: 1000 })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.root', () => ({ value: '/p' }))
  on('session.cwd', () => ({ value: '/p' }))
  on('command.register', () => ({ value: { command: 'explorer' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '' } }) as never)
  on('fs.list', (_, e) => ({ value: (e.path === '/p' ? [{ name: 'src', kind: 'dir', size: 0 }] : [{ name: 'x.ts', kind: 'file', size: 1 }]) as never }))
  let during: string[] = []
  const pane = { plugin: 'krabbenexplorer', component: 'Pane', requestId: 'krabbenexplorer', surface: 'desktop', props: { title: 'Krabbenexplorer', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} } } as const
  on('tool.call', async () => {
    await clock.advance(10)
    const ui = await $.ui.mount(pane)
    during = [String((await ui.find({ type: 'Text', text: /^Claude baut um$/ }))?.text)]
    await ui.unmount()
    return { result: {} } as never
  })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await clock.advance(10)
  await $.tool.call({ tool: 'Edit', file_path: '/p/src/x.ts', old_string: 'a', new_string: 'b' } as never)
  expect(during).toEqual(['Claude baut um'])
  await clock.advance(12000)
  const ui = await $.ui.mount(pane)
  expect((await ui.find({ type: 'Text', text: /Claude baut um/ })) === undefined).toBe(true)
  expect((await ui.find({ type: 'Text', text: /●/ })) !== undefined).toBe(true)
  await ui.unmount()
})

test('names find their icon as in VS Code', () => {
  expect(iconOf('app.ts', false)).toBe('typescript')
  expect(iconOf('app.test.ts', false)).toBe('test-ts')
  expect(iconOf('App.tsx', false)).toBe('react_ts')
  expect(iconOf('package.json', false)).toBe('nodejs')
  expect(iconOf('Dockerfile', false)).toBe('docker')
  expect(iconOf('main.PY', false)).toBe('python')
  expect(iconOf('src', true)).toBe('folder-src')
  expect(iconOf('src', true, true)).toBe('folder-src-open')
  expect(iconOf('constructor', false)).toBe('file')
  expect(iconOf('irgendwas', true, true)).toBe('folder-open')
  for (const [box, art] of Object.values(ICONS)) expect(/^[\d. -]+$/.test(box) && !/url\(|<script|href=/.test(art)).toBe(true)
  expect(rowArt(3, 'typescript', 'none').source.split('stroke-opacity').length).toBe(4)
})

test('the search puts names first and takes several words', () => {
  const files = ['src/seiten/galerie.tsx', 'galerie/alt.md', 'docs/galerie.md', 'src/x.ts']
  expect(search(files, 'galerie').map(f => f.path)).toEqual(['docs/galerie.md', 'src/seiten/galerie.tsx', 'galerie/alt.md'])
  expect(search(files, 'src gal').map(f => f.name)).toEqual(['galerie.tsx'])
  expect(search(files, '  ')).toEqual([])
})

test('keys stay shut, long files are cut at a line', () => {
  for (const p of ['/p/.env', '/p/.env.local', '/p/server.pem', '/h/id_rsa', '/p/secrets.yaml']) expect(isPrivate(p)).toBe(true)
  for (const p of ['/p/.env.example', '/p/keys.ts', '/p/environment.md']) expect(isPrivate(p)).toBe(false)
  const long = headOf('zeile\n'.repeat(MAX_CHARS))
  expect(long.text.length <= MAX_CHARS && long.text.endsWith('zeile') && long.left > 0).toBe(true)
  expect(hunksOf('diff --git a b\n--- a\n+++ b\n@@ -1 +1 @@\n-a\n+b\n')).toBe('@@ -1 +1 @@\n-a\n+b\n')
  expect(viewOf('/p/a.MD')).toBe('markdown')
  expect(viewOf('/p/a.zip')).toBe('none')
})

test('a click opens a file with its changes, a key file stays shut', async ($, on) => {
  const clock = mock.clock(on, { now: 1000 })
  const reads: string[] = []
  const opened: string[] = []
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.root', () => ({ value: '/p' }))
  on('command.register', () => ({ value: { command: 'explorer' } }))
  on('ui.open', (_, e) => {
    opened.push(e.id)
    return { value: { isPlaced: true } }
  })
  on('process.run', (_, e) => ({ value: { exitCode: 0, stdout: e.argv.includes('--show-toplevel') ? '/p\n' : e.argv.includes('ls-files') ? 'a.ts\0.env\0' : e.argv.includes('status') ? ' M a.ts\0' : e.argv.includes('diff') ? '@@ -1 +1 @@\n-alt\n+neu\n' : '', stderr: '' } }) as never)
  on('fs.list', () => ({ value: [{ name: 'a.ts', kind: 'file', size: 3 }, { name: '.env', kind: 'file', size: 3 }] as never }))
  on('fs.stat', () => ({ value: { kind: 'file', size: 3, mtimeMs: 0 } }) as never)
  on('fs.read', (_, e) => {
    reads.push(e.path)
    return { value: 'const neu = 1' } as never
  })
  const at = (requestId: string, surface: 'vscode' | 'desktop' = 'vscode') => ({ plugin: 'krabbenexplorer', component: 'Pane', requestId, surface, props: { title: 'x', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} } }) as const
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await clock.advance(50)
  const desk = await $.ui.mount(at('krabbenexplorer', 'desktop'))
  expect((await desk.find({ type: 'Text', text: /^M$/ })) !== undefined).toBe(true)
  await desk.unmount()
  const tree = await $.ui.mount(at('krabbenexplorer'))
  await tree.press({ key: 'f:/p/a.ts' })
  await tree.input({ key: 'suche', text: '.env', kind: 'change' })
  await tree.press({ key: 'f:/p/.env' })
  await tree.input({ key: 'suche', text: 'a.ts', kind: 'submit' })
  await tree.unmount()
  expect(opened.filter(id => id === 'krabbenexplorer-datei').length).toBe(3)
  expect(reads.filter(p => p.endsWith('.env'))).toEqual([])
  const file = await $.ui.mount(at('krabbenexplorer-datei', 'desktop'))
  expect((await file.find({ type: 'Code' }))?.props.source).toBe('const neu = 1')
  await file.press({ key: 'ansicht' })
  expect((await file.find({ type: 'Code' }))?.props.format).toBe('diff')
  await file.unmount()
})
