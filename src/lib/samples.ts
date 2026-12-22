import type { AssetRecord } from '../types/assets'

function illustration(height: number, content: string) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 ${height}" width="800" height="${height}">${content}</svg>`)
}

const caustic = illustration(540, `
<defs>
  <radialGradient id="mist"><stop stop-color="#657da5"/><stop offset=".45" stop-color="#243756"/><stop offset="1" stop-color="#080c15"/></radialGradient>
  <linearGradient id="silk" x2="1" y2=".25"><stop stop-color="#536a91"/><stop offset=".5" stop-color="#ecfaff"/><stop offset="1" stop-color="#8594c8"/></linearGradient>
</defs>
<rect width="800" height="540" fill="#080c15"/>
<ellipse cx="400" cy="270" rx="485" ry="246" fill="url(#mist)" transform="rotate(-23 400 270)"/>
<g fill="none" stroke="url(#silk)" stroke-opacity=".5">
${Array.from({ length: 150 }, (_, i) => `<path d="M-10 ${245+i} C240 ${640-i*3.9} 500 ${-340+i*6.2} 810 ${240-i*.58}"/>`).join('')}
</g>`)

// A common studio lighting setup with a different silhouette for each print.
function print(height: number, tint: string, highlight: string, shape: (i:number)=>string) {
  return illustration(height, `
    <defs>
      <radialGradient id="room" cx=".42" cy=".36" r=".68">
        <stop stop-color="${tint}" stop-opacity=".52"/><stop offset="1" stop-color="#03050a"/>
      </radialGradient>
      <linearGradient id="foil" x2=".74" y2="1">
        <stop stop-color="${tint}"/><stop offset=".24" stop-color="${highlight}"/>
        <stop offset=".42" stop-color="${tint}"/><stop offset=".56" stop-color="#11101f"/>
        <stop offset=".73" stop-color="${highlight}"/><stop offset="1" stop-color="${tint}"/>
      </linearGradient>
      <filter id="halo" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="17"/></filter>
    </defs>
    <rect width="100%" height="100%" fill="#06070e"/><rect width="100%" height="100%" fill="url(#room)"/>
    <g transform="translate(400 ${height/2}) rotate(-28)" fill="none" stroke="url(#foil)">
      <g id="form" stroke-width="2" opacity=".86">${Array.from({length:120},(_,i)=>shape(i)).join('')}</g>
      <use href="#form" filter="url(#halo)" opacity=".58"/>
    </g>`)
}

const orbit = print(860,'#7352bb','#f4dbff',i =>
  `<ellipse rx="306" ry="${72+i*.58}" transform="rotate(${i*.84-40})" stroke-opacity=".64"/>`)
const folds = print(1050,'#ad4a33','#ffe3ab',i =>
  `<ellipse cx="${i*3.4-202}" rx="165" ry="238" transform="rotate(${i*1.5} ${i*3.4-202} 0)"/>`)
const eclipse = print(720,'#187885','#bffff0',i =>
  `<circle cx="${55*Math.sin(i*.051)}" cy="${43*Math.cos(i*.051)}" r="${140+i*1.48}" stroke-opacity=".65"/>`)

function demo(ring: boolean) {
  return `<!doctype html><meta charset="utf-8">
<style>body{margin:0;overflow:hidden}canvas{display:block;width:100vw;height:100vh}</style>
<canvas></canvas>
<script>
const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
let bg=new URLSearchParams(location.search).get('bg')||'dark'
let x=.5,y=.5,tx=x,ty=y,frame=0,last=0,count=0
function paint(now){
  const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio,2)
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
  }
  ctx.setTransform(d,0,0,d,0,0)
  ctx.clearRect(0,0,w,h)
  const t=reduce.matches?0:now*.0006
  x+=(tx-x)*.08;y+=(ty-y)*.08
  ctx.save()
  ctx.translate(w*x,h*y)
  ctx.strokeStyle=bg==='paper'?'rgba(23,43,86,.45)':'rgba(179,219,255,.52)'
  ctx.shadowColor='#729de8';ctx.shadowBlur=5
  for(let i=0;i<96;i++){
    const p=i/96-.5
    ctx.beginPath()
    ${ring ? `const r=Math.min(w,h)*.32
    ctx.ellipse(0,0,r,r*(.25+.2*Math.sin(t+p)),t*.4+p*2,0,Math.PI*2)` :
    `ctx.moveTo(-w,p*h*.32)
    ctx.bezierCurveTo(-w*.18,h*(.95-p*2+Math.sin(t)*.24),w*.24,h*(-.95+p*2+Math.cos(t)*.24),w,-p*h*.32)`}
    ctx.stroke()
  }
  ctx.restore()
  count++
  if(now-last>=1000){
    parent.postMessage({type:'visual-lab:telemetry',fps:Math.round(count*1000/(now-last)),status:'CANVAS 2D'},'*')
    count=0;last=now
  }
  if(!reduce.matches&&!document.hidden) frame=requestAnimationFrame(paint)
}
function reset(){
  cancelAnimationFrame(frame);count=0;last=performance.now()
  if(!document.hidden) paint(last)
}
onpointermove=e=>{tx=.5+(e.clientX/innerWidth-.5)*.6;ty=.5+(e.clientY/innerHeight-.5)*.6}
onpointerleave=()=>{tx=ty=.5}
onmessage=e=>{
  if(e.source===parent&&e.data?.type==='visual-lab:set-bg'&&['dark','paper','grid'].includes(e.data.bg)){
    bg=e.data.bg
    if(reduce.matches)reset()
  }
}
onresize=reset
document.addEventListener('visibilitychange',reset)
reduce.addEventListener('change',reset)
reset()
</script>`
}

const base = {
  source: '演示样本', createdAt: '2026-12-13', category: 'motion',
  techStack: ['Canvas 2D'], hasLiveDemo: true, defaultPreviewBg: 'dark', referenceUrls: [], referenceItems: [],
  modelHint: 'Canvas 2D · JavaScript',
} satisfies Partial<AssetRecord>

export const samples: AssetRecord[] = [
  { ...base, id: 'sample-tide', index: '001', title: '潮汐光谱',
    tags: ['光影', '交互'], coverUrl: caustic, aspectRatio: 800/540,
    palette: ['#080C15','#657DA5','#ECFAFF'], demoCode: demo(false),
    notes: '## 光线如何汇聚\n让 96 条三次贝塞尔曲线共享交点，沿两侧展开。移动指针，观察光束中心的滞后。\n\n- 只插值中心位置，避免逐线抖动。\n- 在纸白底上使用深蓝描边。',
    params: [{ key: '位置插值', value: '0.08' }, { key: '曲线数量', value: '96' }],
    prompt: '以冷白细线构成一束交错的潮汐光带，指针牵引交点。保留柔和惯性与线条之间的负空间。用 96 条贝塞尔曲线铺开光束，每帧让交点向指针靠近剩余距离的 8%，移出画面后缓慢回到中央。切换纸白底时改用半透明深蓝细线。' },
  { ...base, id: 'sample-orbit', index: '002', title: '双轨星环',
    tags: ['几何', '交互'], coverUrl: orbit, aspectRatio: 800/860, demoCode: demo(true),
    notes: '## 轨道投影\n将不同倾角的椭圆叠放，沿共同轴线旋转，观察线束密度变化。\n\n拖动指针可移动圆心。',
    params: [{ key: '半径', value: '32vmin' }], prompt: '以不同倾角排列椭圆，沿共同轴线缓慢旋转。指针移动时使圆心柔和跟随。长轴半径取画布短边的 32%，短轴随相位变化，让环面逐渐收窄再展开。用半透明冰蓝描边表现轨道交叠，中心留出一块通透的暗面。' },
  { ...base, id: 'sample-forma', index: '003', title: '琥珀褶面',
    category: 'style', tags: ['几何', '金属'], hasLiveDemo: false, demoCode: '',
    techStack: ['矢量绘图'], modelHint: '矢量设计工具',
    coverUrl: folds, aspectRatio: 800/1050, referenceUrls: [eclipse], referenceItems: [{ path: 'media/eclipse.svg', url: eclipse }],
    palette: ['#06070E','#AD4A33','#FFE3AB'], params: [{ key: '旋转步长', value: '1.5°' }],
    notes: '## 折面反光\n沿斜轴排布 120 个椭圆，每次旋转 1.5 度。让高光在曲率变化最大的位置汇聚，暗部保留清晰的线间距。',
    prompt: '以黑褐色为底，沿对角线展开一组扭转的铜箔曲面。用细密的金色轮廓和深棕阴影交替表现折痕，仅在外沿加入柔光。将 120 个椭圆沿轴线等距错开，每次旋转 1.5 度，让亮金色集中在转折最急的两处，保留铜箔之间的暗缝。' },
  { ...base, id: 'sample-eclipse', index: '004', title: '青瓷月蚀',
    category: 'style', tags: ['冷调','玻璃'], hasLiveDemo: false, demoCode: '',
    techStack: ['矢量绘图'], modelHint: '矢量设计工具',
    coverUrl: eclipse, aspectRatio: 800/720, palette: ['#06070E','#187885','#BFFFF0'],
    params: [{key:'轮廓数量',value:'120'}],
    notes: '## 偏心构图\n让圆心沿椭圆轨道缓慢偏移，同时递增半径。轮廓相切处形成高光，中央留出深色负空间。用 96 条贝塞尔曲线铺开光束，每帧让交点向指针靠近剩余距离的 8%，移出画面后缓慢回到中央。切换纸白底时改用半透明深蓝细线。',
    prompt: '深蓝黑背景，叠加半透明偏心圆环，以冷青色玻璃质感表现月蚀。保留中心暗面，让冰白反光集中在两侧。绘制 120 道由小到大的圆形轮廓，圆心沿椭圆轨道逐步移动。让密集的线条形成釉面亮边，疏松的部分透出背景，不填充实色。' },
]
