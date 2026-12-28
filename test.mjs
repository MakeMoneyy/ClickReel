import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import exportedViewer from './viewer.js'
const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')
const ctx = vm.createContext({ URL, document: { addEventListener() {} }, $: () => ({}) })
vm.runInContext(read('import.js'), ctx)

test('SRT uses midpoint and strips formatting tags', () => {
  const cues = ctx.parseSrt(read('demo/palette-input.srt').replaceAll('\n', '\r\n'))
  assert.deepEqual(
    Array.from(cues, (c) => c.t),
    [1, 3, 5, 7, 9],
  )
  assert.equal(ctx.parseSrt('1\n00:00:01.050 --> 00:00:02.950\n<b>Hi</b>')[0].caption, 'Hi')
})
test('only HTTPS destination links without embedded credentials', () => {
  assert.equal(ctx.validateURL('https://example.org'), 'https://example.org/')
  for (const link of [
    'file:///tmp',
    'javascript:void(0)',
    'https://example@example.org',
    'http://example.org',
  ])
    assert.throws(() => ctx.validateURL(link))
})
test('exported viewer escapes text and runs without external assets', () => {
  const title = '</script><b>Title</b>'
  const page = exportedViewer({
    title,
    url: '',
    steps: [
      { caption: title, body: title, src: 'data:image/jpeg;base64,AA==', w: 30, h: 30, x: 0.5, y: 0.5 },
    ],
  })
  assert.equal((page.match(/<\/script>/g) || []).length, 1)
  assert.ok(!page.includes('<b>Title</b>'))
  assert.ok(!page.includes('src="http'))
  new vm.Script(page.split('<script>')[1].split('</script>')[0])
})
