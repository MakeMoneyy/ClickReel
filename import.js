function assert(ok, msg) {
  if (!ok) throw Error(msg)
}
function waitEvent(node, event, ms = 12000) {
  return new Promise((resolve, reject) => {
    const clear = () => {
      clearTimeout(timer)
      node.removeEventListener(event, pass)
      node.removeEventListener('error', fail)
    }
    const pass = () => {
        clear()
        resolve()
      },
      fail = () => {
        clear()
        reject(Error('无法解码或等待超时。请使用浏览器支持的 MP4 或 WebM。'))
      }
    const timer = setTimeout(fail, ms)
    node.addEventListener(event, pass)
    node.addEventListener('error', fail)
  })
}
let aborted = false
function busy(p, msg) {
  if (aborted) throw Error('已取消导入')
  $('#progress').value = p
  $('#progressText').textContent = msg
}
async function seek(v, t) {
  const pos = limit(t, 0, Math.max(0, v.duration - 0.01))
  if (Math.abs(v.currentTime - pos) < 0.0001 && v.readyState >= 2) return
  const ready = waitEvent(v, 'seeked')
  v.currentTime = pos
  await ready
}
async function snap(img) {
  const cv = document.createElement('canvas'),
    w = img.videoWidth || img.width,
    h = img.videoHeight || img.height
  assert(w && h, '无法获取画面')
  const k = Math.min(1, 1600 / Math.max(w, h))
  cv.width = Math.round(w * k)
  cv.height = Math.round(h * k)
  const ctx = cv.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, cv.width, cv.height)
  ctx.drawImage(img, 0, 0, cv.width, cv.height)
  return decode(cv.toDataURL('image/jpeg', 0.95))
}
function parseSrt(str) {
  const seconds = (text) => text.split(':').reduce((a, b) => a * 60 + Number(b.replace(',', '.')), 0)
  return str
    .replaceAll('\r', '')
    .trim()
    .split(/\n\s*\n/)
    .map((block) => {
      const m = block.match(/(\d+:\d\d:\d\d[,.]\d+)\s*-->\s*(\d+:\d\d:\d\d[,.]\d+)[^\n]*\n([\s\S]+)/)
      return (
        m && {
          t: (seconds(m[1]) + seconds(m[2])) / 2,
          caption: m[3]
            .replace(/<[^>]*>/g, '')
            .trim()
            .slice(0, 80),
        }
      )
    })
    .filter(Boolean)
}
async function detect(v) {
  const cv = document.createElement('canvas')
  cv.width = 80
  cv.height = 48
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  const count = Math.min(240, Math.max(6, Math.ceil(v.duration * 2.5)))
  const diffs = [],
    delta = v.duration / count
  let prev
  for (let i = 0; i < count; i++) {
    const t = (i + 0.35) * delta
    busy((0.63 * i) / count, '寻找画面变化　' + (i + 1) + ' / ' + count)
    await seek(v, t)
    ctx.drawImage(v, 0, 0, 80, 48)
    const next = ctx.getImageData(0, 0, 80, 48).data
    if (prev) {
      let sum = 0
      for (let j = 0; j < next.length; j += 4) {
        const diff =
          (Math.abs(next[j] - prev[j]) +
            Math.abs(next[j + 1] - prev[j + 1]) +
            Math.abs(next[j + 2] - prev[j + 2])) /
          3
        if (diff > 18) sum += diff
      }
      diffs.push({ t, score: sum / 3840 })
    }
    prev = next
  }
  const median = diffs.map((d) => d.score).sort((a, b) => a - b)[Math.floor(diffs.length / 2)]
  const times = [0]
  for (const d of diffs.sort((a, b) => b.score - a.score)) {
    if (d.score < Math.max(0.78, median * 2.2) || times.length >= 12) break
    if (times.every((t) => Math.abs(t - d.t) > Math.min(0.82, delta * 1.6))) times.push(d.t)
  }
  if (times.length === 1 && v.duration > 1) times.push(v.duration * 0.75)
  return times
    .sort((a, b) => a - b)
    .map((time, i) => ({
      t: time + Math.min(0.35, ((times[i + 1] ?? v.duration) - time) * 0.4),
      caption: '步骤 ' + pad(i + 1),
    }))
}
async function fromVideo(file, srt) {
  const v = document.createElement('video')
  v.muted = true
  v.playsInline = true
  v.preload = 'auto'
  const ready = waitEvent(v, 'loadeddata', 20000)
  v.src = URL.createObjectURL(file)
  try {
    await ready
    assert(Number.isFinite(v.duration) && v.duration > 0, '视频没有可读取的时长，请重新编码或改用截图。')
    const list = srt ? parseSrt(await srt.text()).filter((s) => s.t < v.duration) : await detect(v)
    assert(list.length > 0 && list.length <= 32, '字幕需包含 1 到 32 条有效时间段。也可单独导入视频。')
    const steps = []
    for (const [i, item] of list.entries()) {
      busy(0.65 + (i / list.length) * 0.34, '提取画面　' + (i + 1) + ' / ' + list.length)
      await seek(v, item.t)
      steps.push({ ...step(await snap(v), item.caption), t: item.t })
    }
    return { v, steps }
  } catch (err) {
    URL.revokeObjectURL(v.src)
    throw err
  }
}
function validateURL(str) {
  if (!str) return ''
  let u
  try {
    u = new URL(str)
  } catch {}
  assert(u && u.protocol === 'https:' && !u.username && !u.password, '请填写完整的 HTTPS 地址，或留空')
  return u.href
}
async function loadJSON(file) {
  const obj = JSON.parse(await file.text())
  assert(
    obj.format === 'ClickReel/1' && Array.isArray(obj.steps) && obj.steps.length && obj.steps.length <= 32,
    '请选择 ClickReel 项目文件',
  )
  const steps = []
  for (const s of obj.steps) {
    assert(
      /^data:image\/(jpeg|png|webp);base64,/.test(s.src) && Number.isFinite(s.x) && Number.isFinite(s.y),
      '项目图片或引导点无效',
    )
    const img = await decode(s.src)
    assert(img.width <= 2000 && img.height <= 2000, '图片尺寸过大')
    steps.push(
      step(img, String(s.caption).slice(0, 80), String(s.body).slice(0, 300), limit(s.x), limit(s.y)),
    )
  }
  return { title: String(obj.title).slice(0, 64), url: validateURL(obj.url), masks: [], steps }
}
async function importFiles(raw, extra = false) {
  const files = Array.from(raw)
  if (pending || !files.length) return
  if (!extra && dirty && !confirm('导入新素材将替换当前草稿。已导出需要保留的项目吗？')) return
  aborted = false
  pending = true
  openModal(
    '正在本地处理',
    '<progress id="progress" max="1" value="0"></progress><p id="progressText">读取素材…</p>',
  )
  try {
    const images = files.filter((f) => /^image\/(png|jpeg|webp)$/.test(f.type)),
      videos = files.filter((f) => /^video\//.test(f.type)),
      srt = files.find((f) => /\.srt$/i.test(f.name))
    if (images.length === files.length) {
      assert(images.length + (extra ? project.steps.length : 0) <= 32, '每个演示最多 32 步')
      const steps = []
      for (const [i, file] of images.entries()) {
        busy(i / images.length, '读取第 ' + (i + 1) + ' 张截图')
        const url = URL.createObjectURL(file)
        try {
          steps.push(step(await snap(await decode(url)), file.name.replace(/\.[^.]+$/, '').slice(0, 80)))
        } finally {
          URL.revokeObjectURL(url)
        }
      }
      busy(1, '准备完成')
      if (extra) {
        remember()
        index = project.steps.length
        project.steps.push(...steps)
        render()
      } else change({ title: '我的产品演示', url: '', masks: [], steps })
    } else if (!extra && videos.length === 1 && files.length === (srt ? 2 : 1)) {
      const { v, steps } = await fromVideo(videos[0], srt)
      if (aborted) {
        URL.revokeObjectURL(v.src)
        throw Error('已取消导入')
      }
      change({ title: videos[0].name.replace(/\.[^.]+$/, '').slice(0, 64), url: '', masks: [], steps }, v)
    } else if (!extra && files.length === 1 && /\.json$/i.test(files[0].name)) {
      const restored = await loadJSON(files[0])
      busy(1, '准备完成')
      change(restored)
    } else
      throw Error(
        extra ? '请添加 PNG、JPG 或 WebP 截图' : '请选择一段视频（可附一份 SRT）、多张截图或一份项目 JSON。',
      )
    modal.close()
    inform('已生成 ' + project.steps.length + ' 步，请核对引导点和隐私信息')
  } catch (e) {
    modal.close()
    inform(e.message)
  } finally {
    pending = false
    append = false
  }
}
async function retime(at) {
  if (!video || pending) return
  pending = true
  try {
    await seek(video, at)
    const img = await snap(video)
    remember()
    current().img = img
    current().t = at
    render()
  } catch (e) {
    inform(e.message)
  } finally {
    pending = false
  }
}
$('#seek').oninput = (e) => ($('#stamp').textContent = fmt(+e.target.value))
$('#seek').onchange = (e) => retime(+e.target.value)
$('#files').onchange = (e) => {
  const files = [...e.target.files]
  e.target.value = ''
  const extra = append
  append = false
  importFiles(files, extra)
}
document.addEventListener('dragover', (e) => {
  e.preventDefault()
  if (!pending) document.body.classList.add('drag')
})
document.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) document.body.classList.remove('drag')
})
document.addEventListener('drop', (e) => {
  e.preventDefault()
  document.body.classList.remove('drag')
  if (!theater.open) importFiles(e.dataTransfer.files)
})
