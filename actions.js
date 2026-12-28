function exportBox() {
  openModal(
    '导出演示',
    `<p>只导出已处理的截图、文字和点击位置。原视频、音频与未遮挡的底图不会打包。请检查敏感信息。</p>
 <label>最后一步的项目链接（选填）<input id="url" type="url" value="${escapeHTML(project.url)}" placeholder="https://github.com/…"></label>
 ${option('html', 'play', '交互演示 · HTML', '一个文件，浏览器离线打开，点击引导点体验')}
 ${option('bundle', 'box', '发布包 · ZIP', '演示、带标记的 Markdown 图文、项目文件及多步推广配置')}
 ${option('json', 'code', '可编辑项目 · JSON', '稍后继续编辑。已遮挡的像素无法恢复')}`,
  )
}
function importBox() {
  openModal(
    '导入录屏或截图',
    `<button id="drop" data-act="choose">${icon('in')}选择文件，或直接拖放到页面</button>
 <p><b>录屏</b>　支持浏览器能解码的 MP4、WebM 等视频。按画面变化生成最多 12 步，可手动微调取帧。自动检测适合短录屏，捕捉不到所有点击。</p>
 <p><b>视频和字幕</b>　同时选中视频和 SRT 文件，按每条字幕的中点取图，字幕作为步骤标题。</p>
 <p><b>截图或项目</b>　选择多张 PNG、JPG、WebP 截图，或打开之前导出的项目 JSON。每个演示最多 32 步。</p>
 ${option('sample', 'play', '载入配色工具示例', '用五张真实截图试一遍')}`,
  )
}
async function doAction(k) {
  if (k === 'close') {
    if (pending) aborted = true
    modal.close()
    return
  }
  if (pending) return
  if (k === 'help')
    openModal(
      '三步做出可点击的演示',
      `<ol><li>导入录屏或一组截图。点击底部缩略图选择步骤，检查画面，修改标题和说明。</li><li>在画面上点一下设置引导点。选「隐私遮挡」后，按住并拖动即可遮住信息。全局遮挡按相对位置应用，请逐张检查。</li><li>点击「预览」试走流程。导出 HTML 分享，或下载 ZIP 用于项目文档和 OpenLaunch。</li></ol><p>素材仅在本机处理，刷新会清空草稿。保存 JSON 便于以后修改。导出的打码无法撤回。</p>`,
    )
  if (k === 'import') importBox()
  if (k === 'sample') {
    if (dirty && !confirm('用示例替换草稿？')) return
    modal.close()
    await sample()
  }
  if (k === 'choose' || k === 'append') {
    append = k === 'append'
    $('#files').accept = append
      ? 'image/png,image/jpeg,image/webp'
      : 'image/png,image/jpeg,image/webp,video/mp4,video/webm,video/quicktime,.srt,.json'
    $('#files').click()
  }
  if (k === 'preview') {
    $('#theater iframe').srcdoc = exportedViewer(pack())
    theater.showModal()
  }
  if (k === 'exit') theater.close()
  if (k === 'pin' || k === 'mask') {
    mode = k
    buttons()
    mark()
  }
  if (k === 'undo' || k === 'redo') undo(k === 'undo')
  if (k === 'left' || k === 'right') {
    const i = index + (k === 'left' ? -1 : 1)
    if (i < 0 || i >= project.steps.length) return
    remember()
    const s = project.steps.splice(index, 1)[0]
    project.steps.splice(i, 0, s)
    index = i
    render()
  }
  if (k === 'delete' && project.steps.length > 1) {
    remember()
    project.steps.splice(index, 1)
    index = Math.min(index, project.steps.length - 1)
    render()
  }
  if (k === 'duplicate' || k === 'insert') {
    if (project.steps.length >= 32) return inform('每个演示最多 32 步')
    remember()
    const s = current()
    project.steps.splice(index + 1, 0, { ...s, masks: s.masks.slice() })
    index++
    render()
    if (k === 'insert') inform('已添加步骤，拖动滑块选择这一帧')
  }
  if (k === 'export') exportBox()
  if (['html', 'json', 'bundle'].includes(k)) {
    project.url = validateURL($('#url').value.trim())
    const p = pack()
    if (k === 'html') download(exportedViewer(p), 'text/html;charset=utf-8', '.html')
    if (k === 'json') download(JSON.stringify(p), 'application/json', '.json')
    if (k === 'bundle') bundle(p)
    modal.close()
    inform('已生成文件，请在浏览器下载中查看')
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b || b.disabled) return
  if (b.dataset.act)
    doAction(b.dataset.act).catch((e) => {
      if (modal.open) $('#err').textContent = e.message
      else inform(e.message)
    })
  if (pending) return
  if (b.dataset.index != null) {
    index = +b.dataset.index
    render()
  }
  if (b.dataset.remove != null) {
    remember()
    const i = +b.dataset.remove
    if (i < project.masks.length) project.masks.splice(i, 1)
    else current().masks.splice(i - project.masks.length, 1)
    render()
  }
})
modal.oncancel = () => {
  if (pending) aborted = true
}
theater.onclose = () => $('#theater iframe').removeAttribute('srcdoc')
document.addEventListener('keydown', (e) => {
  if (modal.open || theater.open || pending || e.target.matches('input,textarea')) return
  if ((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase())) {
    e.preventDefault()
    undo(e.key.toLowerCase() === 'z' && !e.shiftKey)
  }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    index = limit(index + (e.key === 'ArrowLeft' ? -1 : 1), 0, project.steps.length - 1)
    render()
  }
})
sample().then(() => {
  new ResizeObserver(fit).observe($('.canvas'))
  document.fonts.ready.then(fitTitle)
})
