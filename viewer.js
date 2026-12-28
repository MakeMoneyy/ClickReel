function exportedViewer(p) {
  const safe = (s) =>
    String(s)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
  const payload = JSON.stringify(p).replaceAll('<', '\\u003c')
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'">
 <title>${safe(p.title)}</title><style>
 *{box-sizing:border-box}body{margin:0;min-height:100svh;background:#141628;color:#fafaff;font:16px/1.55 system-ui,"Microsoft YaHei",sans-serif;display:grid;place-items:center}
 .walk{width:min(1040px,95vw);padding:18px 0 25px}header,section,nav{display:flex;align-items:center;gap:12px}header{margin:0 110px 18px 0;font-weight:650;overflow-wrap:anywhere}
 header span{font-size:13px;font-weight:700;letter-spacing:.2px;color:#cac2ff;background:#332e5d;border-radius:7px;padding:5px 10px;white-space:nowrap}
 .stage{position:relative;display:grid;place-items:center;border-radius:16px;background:radial-gradient(ellipse at 2% 100%,#faaec7,transparent 55%),linear-gradient(135deg,#ded1ff,#9d99fb 50%,#ffd2ac);height:min(62vh,59vw);min-height:270px;overflow:hidden}
 #frame{position:absolute;box-shadow:0 15px 44px #2b1c6244;border-radius:9px}
 img{width:100%;height:100%;border-radius:inherit;display:block}
 button,a{cursor:pointer;background:#303350;color:white;border:1px solid #505571;border-radius:9px;font:600 15px system-ui,"Microsoft YaHei",sans-serif;padding:11px 15px;white-space:nowrap;text-decoration:none}
 #pin{position:absolute;width:30px;height:30px;transform:translate(-50%,-50%);border-radius:50%;background:#6445f6;border:4px solid #fff;box-shadow:0 0 0 8px #6844ff5e;display:grid;place-items:center;font-size:14px;padding:0}
 #pin:after{content:'';position:absolute;inset:-8px;border-radius:50%;border:2px solid white;animation:pulse 1.7s infinite}
 @keyframes pulse{to{opacity:0;transform:scale(1.8)}}button:hover,a:hover{filter:brightness(1.2)}button:disabled{opacity:.35;cursor:default}
 #next,a{background:#f0edff;color:#36218a}
 section{justify-content:space-between;margin-top:17px}h1{font-size:23px;margin:0;overflow-wrap:anywhere}p{font-size:16px;color:#c4c7de;margin:6px 0;overflow-wrap:anywhere;white-space:pre-wrap}
 #ticks{display:flex;gap:5px;margin-top:18px}#ticks button{border:0;padding:0;flex:1;height:7px;background:#3c405d}#ticks .past{background:#ab9dff}
 @media(max-width:680px){section{display:block}.stage{height:min(48svh,84vw);min-height:195px}nav{margin-top:18px}h1{font-size:19px}
 nav>*{flex:1;text-align:center;padding:11px 8px}header{font-size:14px;gap:5px}#pin{width:24px;height:24px;border-width:2px}}
 @media(prefers-reduced-motion:reduce){#pin:after{animation:none}}
 </style></head>
 <body><main class="walk"><header><span id="number"></span>${safe(p.title)}</header>
 <div class="stage"><div id="frame"><img alt=""><button id="pin" aria-label="点击此处进入下一步"></button></div></div>
 <div id="ticks"></div><section><div aria-live="polite"><h1></h1><p></p></div><nav><button id="back">上一步</button><button id="next"></button><a id="visit" target="_blank" rel="noopener noreferrer" hidden>访问项目</a></nav></section></main>
 <script>
 const model=${payload},$=s=>document.querySelector(s),frames=model.steps
 let pos=0
 function size(){
  const m=frames[pos],s=$('.stage'),f=$('#frame'),k=Math.min(s.clientWidth*.89/m.w,s.clientHeight*.87/m.h)
  f.style.width=m.w*k+'px';f.style.height=m.h*k+'px'
 }
 function go(i){
  pos=Math.max(0,i)%frames.length;const m=frames[pos],last=pos===frames.length-1
  $('#number').textContent=(pos+1)+' / '+frames.length
  $('img').src=m.src;$('img').alt=m.caption
  $('#pin').style.left=m.x*100+'%';$('#pin').style.top=m.y*100+'%'
  $('#pin').textContent=last?'✓':pos+1
  $('#pin').ariaLabel=last?'重新播放':'点击进入下一步'
  $('h1').textContent=m.caption;$('p').textContent=m.body
  $('#back').disabled=pos===0;$('#next').textContent=last?'重新播放':'下一步'
  $('#visit').hidden=!last||!model.url
  if(model.url)$('#visit').href=model.url
  $('#ticks').replaceChildren(...frames.map((_,j)=>{const el=document.createElement('button');el.ariaLabel='第 '+(j+1)+' 步';el.className=j<=pos?'past':'';el.onclick=()=>go(j);return el}))
  size()
 }
 $('#pin').onclick=$('#next').onclick=()=>go(pos+1)
 $('#back').onclick=()=>go(pos-1)
 onkeydown=e=>{if(e.key==='ArrowRight')go(pos+1);if(e.key==='ArrowLeft')go(pos-1)}
 onresize=size;go(0)
 <\/script></body></html>`
}

// Also used by the local OpenLaunch integration.
if (typeof module !== 'undefined' && module.exports) module.exports = exportedViewer
