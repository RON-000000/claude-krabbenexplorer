import { expect, mock, test } from 'claude-code/testing'

import type { Worker } from '../types'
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
  on('command.register', () => ({ value: { command: 'baum' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '' } }) as never)
  on('fs.list', (_, e) => ({ value: (e.path === '/p' ? [{ name: 'src', kind: 'dir', size: 0 }] : [{ name: 'x.ts', kind: 'file', size: 1 }]) as never }))
  let during: string[] = []
  const pane = { plugin: 'krabbenbaum', component: 'Pane', requestId: 'krabbenbaum', surface: 'desktop', props: { title: 'Krabbenbaum', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} } } as const
  on('tool.call', async () => {
    await clock.advance(10)
    const ui = await $.ui.mount(pane)
    during = [String((await ui.find({ type: 'Text', text: /Claude baut um/ }))?.text), String((await ui.find({ type: 'Svg' }))?.props.alt)]
    await ui.unmount()
    return { result: {} } as never
  })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await clock.advance(10)
  await $.tool.call({ tool: 'Edit', file_path: '/p/src/x.ts', old_string: 'a', new_string: 'b' } as never)
  expect(during).toEqual(['Claude baut um', 'baut um'])
  await clock.advance(12000)
  const ui = await $.ui.mount(pane)
  expect((await ui.find({ type: 'Svg' })) === undefined).toBe(true)
  expect((await ui.find({ type: 'Text', text: /●/ })) !== undefined).toBe(true)
  await ui.unmount()
})
