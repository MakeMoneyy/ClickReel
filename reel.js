'use strict'
const $ = (s) => document.querySelector(s),
  $$ = (s) => Array.from(document.querySelectorAll(s))
const paths = {
  in: 'M4 14v6h16v-6M12 16V3m-5 5 5-5 5 5',
  out: 'M4 14v6h16v-6M12 3v13m-5-5 5 5 5-5',
  play: 'M6 4v16l14-8z',
  cursor: 'M4 3l17 9-8 2-3 7zM13 14l7 7',
  mask: 'M3 4h18v16H3zM3 12l8-8M3 18 17 4M7 20 21 6M13 20l8-8',
  undo: 'M4 4v7h7M4 10Q9 4 15 6t4 10q-1 4-8 4',
  redo: 'M20 4v7h-7m7-1Q15 4 9 6T5 16q1 4 8 4',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.1',
  plus: 'M4 12h16M12 4v16',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  duplicate: 'M8 8h13v13H8zM5 16H3V3h13v2',
  trash: 'M3 6h18M9 6V3h6v3M5 7l1 14h12l1-14m-9 3v7m4-7v7',
  pencil: 'M4 16 16 4l4 4L8 20l-5 1ZM14 6l4 4',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3',
  close: 'M5 5l14 14M5 19 19 5',
  box: 'M3 7l9-4 9 4-9 5zM3 7v10l9 5 9-5V7M12 12v10',
  code: 'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
}
const icon = (k) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`
const escapeHTML = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const limit = (v, min = 0, max = 1) => Math.max(min, Math.min(v, max)),
  pad = (i) => String(i).padStart(2, '0')
const button = (k) => $('[data-act="' + k + '"]')
const modal = $('#modal'),
  theater = $('#theater')
$$('[data-icon]').forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)))
$('#pencil').innerHTML = icon('pencil')
$('#privacy').innerHTML = icon('lock') + '素材仅在本机处理'
let project,
  index = 0,
  mode = 'pin',
  historyPast = [],
  future = [],
  drag,
  toastID,
  dirty = false,
  video = null,
  pending = false,
  append = false,
  edited = false
const current = () => project.steps[index]
const snapshot = () => ({
  index,
  project: {
    ...project,
    masks: project.masks.slice(),
    steps: project.steps.map((s) => ({ ...s, masks: s.masks.slice() })),
  },
})
function remember() {
  historyPast.push(snapshot())
  if (historyPast.length > 32) historyPast.shift()
  future = []
  dirty = true
  buttons()
}
function undo(back) {
  const from = back ? historyPast : future,
    to = back ? future : historyPast
  if (!from.length) return
  to.push(snapshot())
  const old = from.pop()
  index = old.index
  project = old.project
  edited = false
  render()
}
function step(img, caption, body = '', x = 0.5, y = 0.5) {
  return { img, caption, body, x, y, masks: [] }
}
function decode(src) {
  return new Promise((resolve, reject) => {
    const im = new Image()
    im.onload = () => resolve(im)
    im.onerror = () => reject(Error('图片无法读取'))
    im.src = src
  })
}
function inform(t) {
  clearTimeout(toastID)
  $('#toast').textContent = t
  toastID = setTimeout(() => ($('#toast').textContent = ''), 2800)
}
function change(next, src = null) {
  if (video && video !== src) URL.revokeObjectURL(video.src)
  project = next
  video = src
  index = 0
  historyPast = []
  future = []
  dirty = !project.demo
  mode = 'pin'
  edited = false
  $('#all').checked = false
  render()
}
async function sample() {
  const imgs = await Promise.all(exampleImages.map(decode))
  const titles = ['切换配色方案', '尝试大地色', '查看互补色', '挑选森林绿', '收下这组色值']
  const desc = [
    '点击 Next palette，看看同一个界面换一套配色的效果。',
    '陶土红与暖沙色适合旅行主题。点右下角继续。',
    '紫色和薄荷绿形成鲜明对比。继续切换到自然色系。',
    '这组绿色从深到浅。再点一次，看看日出配色。',
    '记录喜欢的十六进制色值。点击标记，回到第一个方案。',
  ]
  change({
    title: 'Palette 配色工具导览',
    url: '',
    demo: true,
    masks: [],
    steps: imgs.map((img, i) => step(img, titles[i], desc[i], i === 4 ? 0.14 : 0.85, 0.814)),
  })
}
function fmt(t) {
  return Math.floor(t / 60) + ':' + (t % 60).toFixed(2).padStart(5, '0')
}
function position(el, m) {
  Object.assign(el.style, {
    left: m.x * 100 + '%',
    top: m.y * 100 + '%',
    width: m.w * 100 + '%',
    height: m.h * 100 + '%',
  })
}
function fit() {
  const s = current(),
    area = $('.canvas'),
    k = Math.min((area.clientWidth * 0.88) / s.img.width, (area.clientHeight * 0.86) / s.img.height)
  $('#shot').style.width = s.img.width * k + 'px'
  $('#shot').style.height = s.img.height * k + 'px'
}
function fitTitle() {
  const ctx = document.createElement('canvas').getContext('2d')
  ctx.font = getComputedStyle($('#title')).font || 'bold 25px sans-serif'
  $('#title').style.width = Math.max(90, ctx.measureText($('#title').value).width + 14) + 'px'
}
const masks = (s) => [...project.masks, ...s.masks]
function paint(s, width = 1600) {
  let k = Math.min(1, width / Math.max(s.img.width, s.img.height)),
    out = document.createElement('canvas')
  out.width = Math.max(1, Math.round(s.img.width * k))
  out.height = Math.max(1, Math.round(s.img.height * k))
  const ctx = out.getContext('2d', { alpha: false })
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, out.width, out.height)
  ctx.drawImage(s.img, 0, 0, out.width, out.height)
  ctx.fillStyle = '#171b2f'
  for (const m of masks(s))
    ctx.fillRect(
      Math.floor(m.x * out.width) - 2,
      Math.floor(m.y * out.height) - 2,
      Math.ceil(m.w * out.width) + 4,
      Math.ceil(m.h * out.height) + 4,
    )
  return out
}
function buttons() {
  button('left').disabled = !index
  button('right').disabled = index === project.steps.length - 1
  button('delete').disabled = project.steps.length === 1
  button('undo').disabled = !historyPast.length
  button('redo').disabled = !future.length
  button('pin').classList.toggle('active', mode === 'pin')
  button('mask').classList.toggle('active', mode === 'mask')
  $('#help').innerHTML =
    mode === 'pin'
      ? icon('cursor') +
        '点击画面设置引导点，观众点这里进入' +
        (index === project.steps.length - 1 ? '第一步' : '下一步')
      : icon('mask') + '拖出矩形遮住敏感信息。导出后无法移除遮挡。'
}
function mark() {
  const s = current(),
    dot = $('#dot')
  dot.style.left = s.x * 100 + '%'
  dot.style.top = s.y * 100 + '%'
  dot.hidden = mode === 'mask'
  const all = masks(s)
  $('#overlays').replaceChildren(
    ...all.map((m) => {
      const el = document.createElement('div')
      el.className = 'redact'
      position(el, m)
      return el
    }),
  )
  $('#rectCount').textContent = all.length + ' 处'
  $('#zones').innerHTML = all
    .map(
      (_, i) =>
        `<div class="zone">${i < project.masks.length ? '全局' : '本步'}遮挡 ${i + 1}<span class="push"></span><button data-remove="${i}" class="plain">移除</button></div>`,
    )
    .join('')
}
function film() {
  $('#film').replaceChildren(
    ...project.steps.map((s, i) => {
      const b = document.createElement('button')
      b.dataset.index = i
      b.className = i === index ? 'active' : ''
      b.innerHTML = `<div class="thumb"><span>${pad(i + 1)}</span></div><strong></strong>`
      b.querySelector('strong').textContent = s.caption || '未命名步骤'
      b.querySelector('div').prepend(paint(s, 325))
      return b
    }),
  )
  const b = $('#film .active'),
    r = $('#film')
  if (b.offsetLeft + b.offsetWidth > r.scrollLeft + r.clientWidth || b.offsetLeft < r.scrollLeft)
    r.scrollLeft = b.offsetLeft - r.offsetLeft - 8
}
function render() {
  const s = current()
  $('#title').value = project.title
  fitTitle()
  $('#caption').value = s.caption
  $('#body').value = s.body
  $('#badge').textContent = project.demo ? '示例项目' : ''
  $('#image').src = s.img.src
  $('#number').textContent = pad(index + 1) + ' / ' + pad(project.steps.length)
  $('#count').textContent = project.steps.length + ' 步'
  $('#retime').hidden = !video || s.t == null
  if (!$('#retime').hidden) {
    $('#stamp').textContent = fmt(s.t)
    $('#seek').max = video.duration - 0.01
    $('#seek').value = s.t
  }
  buttons()
  fit()
  mark()
  film()
}
function point(e) {
  const r = $('#shot').getBoundingClientRect()
  return { x: limit((e.clientX - r.left) / r.width), y: limit((e.clientY - r.top) / r.height) }
}
function zone(e) {
  const p = point(e)
  return {
    x: Math.min(drag.x, p.x),
    y: Math.min(drag.y, p.y),
    w: Math.abs(p.x - drag.x),
    h: Math.abs(p.y - drag.y),
  }
}
$('#shot').onpointerdown = (e) => {
  if (e.button !== 0 || drag || pending) return
  $('#shot').setPointerCapture(e.pointerId)
  drag = { ...point(e), id: e.pointerId }
}
$('#shot').onpointermove = (e) => {
  if (drag?.id !== e.pointerId) return
  if (mode === 'mask') {
    position($('#draft'), zone(e))
    $('#draft').style.display = 'block'
  } else {
    const p = point(e)
    $('#dot').style.left = p.x * 100 + '%'
    $('#dot').style.top = p.y * 100 + '%'
  }
}
$('#shot').onpointerup = (e) => {
  if (drag?.id !== e.pointerId) return
  if (mode === 'pin') {
    remember()
    Object.assign(current(), point(e))
  } else {
    const m = zone(e)
    if (m.w > 0.005 && m.h > 0.005) {
      remember()
      ;($('#all').checked ? project : current()).masks.push(m)
    } else inform('按住拖动才能添加遮挡')
  }
  $('#draft').style.display = 'none'
  drag = null
  mark()
  film()
  buttons()
}
$('#shot').onpointercancel = () => {
  drag = null
  $('#draft').style.display = 'none'
  mark()
}
for (const key of ['title', 'caption', 'body']) {
  const input = $('#' + key)
  input.onblur = () => {
    edited = false
  }
  input.oninput = () => {
    if (!edited) {
      remember()
      edited = true
    }
    if (key === 'title') {
      project.title = input.value
      fitTitle()
    } else {
      current()[key] = input.value
      $('#film .active strong').textContent = current().caption || '未命名步骤'
    }
  }
}
$('#pencil').onclick = () => {
  $('#title').focus()
  $('#title').select()
}
function openModal(name, html) {
  modal.innerHTML = `<div class="row"><h2>${name}</h2><span class="push"></span><button class="iconbtn" aria-label="关闭" data-act="close">${icon('close')}</button></div>${html}<p id="err" role="alert"></p>`
  if (!modal.open) modal.showModal()
}
const option = (id, ico, head, sub) =>
  `<button class="option" data-act="${id}">${icon(ico)}<div><b>${head}</b><small>${sub}</small></div></button>`
function pack() {
  return {
    format: 'ClickReel/1',
    title: project.title.trim() || '产品演示',
    url: project.url,
    steps: project.steps.map((s, i) => {
      const cv = paint(s)
      return {
        caption: s.caption.trim() || '步骤 ' + (i + 1),
        body: s.body,
        x: s.x,
        y: s.y,
        w: cv.width,
        h: cv.height,
        src: cv.toDataURL('image/jpeg', 0.94),
      }
    }),
  }
}
const fileName = () =>
  project.title
    .replace(/[\\/:*?"<>|]/g, '-')
    .slice(0, 60)
    .trim() || 'ClickReel'
function download(data, type, ext) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([data], { type }))
  link.download = fileName() + ext
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
// Keep the static guide usable in Markdown viewers that cannot run the interactive demo.
function guideImage(s, i) {
  const cv = paint(project.steps[i]),
    ctx = cv.getContext('2d')
  const r = Math.min(cv.width / 42, cv.height / 15),
    x = s.x * cv.width,
    y = s.y * cv.height
  const circle = (cx, cy, r, fill, stroke, width) => {
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, 2 * Math.PI)
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill()
    }
    ctx.strokeStyle = stroke
    ctx.lineWidth = width
    ctx.stroke()
  }
  circle(x, y, r * 1.25, null, '#fff', r * 0.38)
  circle(x, y, r * 1.25, null, '#6541ec', r * 0.21)
  const nx = x + (x > cv.width / 2 ? -1 : 1) * r * 1.55,
    ny = y + (y > cv.height / 2 ? -1 : 1) * r * 1.55
  circle(nx, ny, r, '#6541ec', '#fff', r * 0.15)
  ctx.font = 'bold ' + r * 1.12 + 'px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  ctx.fillText(String(i + 1), nx, ny + r * 0.06)
  return cv.toDataURL('image/jpeg', 0.94)
}
function bundle(p) {
  const files = {},
    utf = fflate.strToU8,
    md = (s) =>
      s.replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('[', '&#91;').replaceAll(']', '&#93;')
  let readme = '# ' + md(p.title) + '\n\n[离线交互演示](index.html)\n\n'
  const scenes = []
  p.steps.forEach((s, i) => {
    const path = 'images/' + pad(i + 1) + '.jpg'
    files[path] = Uint8Array.from(atob(guideImage(s, i).split(',')[1]), (ch) => ch.charCodeAt(0))
    readme += `## ${i + 1}. ${md(s.caption)}\n\n${md(s.body)}\n\n![步骤 ${i + 1}](${path})\n\n`
    if (i < 12)
      scenes.push({ caption: s.caption.slice(0, 38), actions: i ? [{ click: '#next' }] : [], wait: 300 })
  })
  files['README.md'] = utf(readme + (p.url ? '[访问项目](' + p.url + ')' : ''))
  files['index.html'] = utf(exportedViewer(p))
  files['project.json'] = utf(JSON.stringify(p))
  if (scenes.length > 1) {
    const id = 'demo-' + Math.random().toString(36).slice(2, 9)
    files[id + '.json'] = utf(
      JSON.stringify(
        {
          id,
          name: p.title.slice(0, 22),
          url: p.url,
          repo: '',
          source: '../examples/' + id + '/index.html',
          selector: '.walk',
          ready: '#pin',
          width: 1200,
          height: 860,
          version: 'v1',
          accent: '#c4b8ff',
          description: p.steps[0].body || p.title,
          episodes: [{ id: 'intro', hook: p.title.slice(0, 38), topic: '演示', scenes }],
        },
        null,
        2,
      ),
    )
    files['OpenLaunch.txt'] = utf(
      '将整个解压目录放到 OpenLaunch/examples/ 下，目录名改为 ' +
        id +
        '。把 ' +
        id +
        '.json 复制到 OpenLaunch/projects/，重新打开工作台。自动视频最多使用前 12 步。',
    )
  }
  download(fflate.zipSync(files, { level: 1 }), 'application/zip', '.zip')
}
