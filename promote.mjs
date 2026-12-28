// Read the data only. Never execute scripts, HTML, or configuration from an input archive.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import fflate from './fflate.js'
const { unzipSync } = fflate
import exportedViewer from './viewer.js'
const root = path.dirname(fileURLToPath(import.meta.url))
const check = (ok, message) => {
  if (!ok) throw new Error(message)
}
function run() {
  const [, , file, studio = path.resolve(root, '../OpenLaunch')] = process.argv
  check(file, '用法 node promote.mjs <发布包.zip 或项目.json> [OpenLaunch 目录]')
  check(
    fs.existsSync(path.join(studio, 'cli.js')),
    '请把 OpenLaunch 和 ClickReel 放在同一目录，或填写 OpenLaunch 的路径。',
  )
  const max = 64 * 1024 * 1024
  check(fs.statSync(file).size <= max, '文件请控制在 64 MiB 以内')
  let data = fs.readFileSync(file)
  if (/\.zip$/i.test(file)) {
    let found = false
    data = unzipSync(data, {
      filter(entry) {
        if (entry.name !== 'project.json') return false
        check(!found && entry.originalSize > 0 && entry.originalSize <= max, '项目文件过大或重复')
        return (found = true)
      },
    })['project.json']
  }
  check(data?.length > 0 && data.length <= max, '未找到有效的 project.json')
  const obj = JSON.parse(Buffer.from(data).toString('utf8'))
  check(
    obj.format === 'ClickReel/1' &&
      Array.isArray(obj.steps) &&
      obj.steps.length >= 2 &&
      obj.steps.length <= 32,
    '需要 2 至 32 步的 ClickReel 项目',
  )
  const title =
    String(obj.title || '产品演示')
      .trim()
      .slice(0, 64) || '产品演示'
  const steps = obj.steps.map(({ caption, body, w, h, src, x, y }, i) => {
    check(
      typeof src === 'string' &&
        /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(src) &&
        [w, h].every((n) => Number.isInteger(n) && n > 0 && n <= 1600) &&
        [x, y].every((n) => Number.isFinite(n) && n >= 0 && n <= 1),
      '第 ' + (i + 1) + ' 步格式错误',
    )
    return {
      caption:
        String(caption || '')
          .trim()
          .slice(0, 80) || '步骤 ' + (i + 1),
      body: String(body || '').slice(0, 300),
      w,
      h,
      src,
      x,
      y,
    }
  })
  const link = obj.url ? new URL(String(obj.url)) : null
  check(!link || (link.protocol === 'https:' && !link.username && !link.password), '仅接受 HTTPS 项目链接')
  const url = link?.href || ''
  const model = { format: 'ClickReel/1', title, url, steps }
  const id = 'reel-' + createHash('sha256').update(JSON.stringify(model)).digest('hex').slice(0, 14)
  const folder = path.join(studio, 'examples', id)
  const target = path.join(studio, 'projects', id + '.json')
  const scenes = steps
    .slice(0, 12)
    .map(({ caption }, i) => ({
      caption: caption.slice(0, 36),
      actions: i ? [{ click: '#next' }] : [],
      wait: 300,
    }))
  const config = {
    id,
    name: title.slice(0, 20),
    source: '../examples/' + id + '/index.html',
    selector: '.walk',
    ready: '#pin',
    url,
    repo: '',
    version: 'v1',
    width: 1200,
    height: 860,
    accent: '#c4b8ff',
    description: steps[0].body || title,
    episodes: [{ id: 'intro', hook: title.slice(0, 30), topic: '操作演示', scenes }],
  }
  function writeNew(dest, value) {
    if (!fs.existsSync(dest)) fs.writeFileSync(dest, value, { flag: 'wx' })
    else check(fs.readFileSync(dest, 'utf8') === value, '项目已被修改，请从 OpenLaunch 工作台打开该项目')
  }
  fs.mkdirSync(folder, { recursive: true })
  writeNew(path.join(folder, 'index.html'), exportedViewer(model))
  writeNew(target, JSON.stringify(config, null, 2))
  if (steps.length > 12) console.log('视频仅使用前 12 步。')
  console.log('OpenLaunch / ' + id)
  const r = spawnSync(process.execPath, ['--no-warnings', 'cli.js', 'generate', id, 'intro', 'v1'], {
    cwd: studio,
    windowsHide: true,
    stdio: 'inherit',
    env: { ...process.env, OLLAMA_MODEL: '' },
  })
  if (r.error) throw r.error
  process.exitCode = r.status ?? 1
}
try {
  run()
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
