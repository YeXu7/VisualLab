import { useEffect, useRef } from 'react'

const { sin, cos, exp, abs } = Math
type Context = CanvasRenderingContext2D
type Point = { x: number; y: number }
const noise = (n: number) => ((n * 137.26 + sin(n * 85.4) * 4375.83) % 1 + 1) % 1

// Sample a bell shell and trailing filaments in the creature's local coordinates.
function jelly(x: number, y: number, t: number) {
  const r = Math.hypot(x, y * 1.45)
  const lip = .09 * cos(x * 7 + t)
  if (y < lip) {
    const shell = exp(-14 * abs(r - .91))
    return shell * .86 + exp(-r * r * 2) * (.5 + .17 * cos(x * 19 + y * 6))
  }
  const u = x + .16 * sin(y * 4 - t) * y
  const threads = Math.pow(abs(cos(13 * u + sin(y * 6 + x * 7 + t))), 10)
  return exp(-8 * abs(y - lip) - x * x * 2) + threads * exp(-1.4 * y - u * u * 3)
}

function field(ctx: Context, w: number, h: number, t: number, mouse: Point) {
  const step = w < 768 ? 10 : Math.max(7, Math.ceil(w / 225))
  const size = Math.min(Math.max(58,w*.082), h*.30)
  const forms = [
    [.17,.42,1,-.38,1], [.83,.38,.81,.42,.93],
    [.68,.16,.43,-.28,.35], [.29,.71,.46,.54,.43],
  ].map(([u,v,r,tilt,gain],i) => ({
    x: w * (u + .067*sin(.43*t+i*2.1) + .018*sin(.71*t+i)),
    y: h * (v + .095*cos(.52*t+i*1.7) + .025*sin(.83*t+i)),
    radius: size*r, tilt: tilt + .09*sin(.59*t+i), gain: gain*(.93+.07*cos(1.2*t+i))
  }))
  for (const f of forms) {
    const glow = ctx.createRadialGradient(f.x,f.y,0,f.x,f.y,f.radius*1.85)
    glow.addColorStop(0,'#729eff59')
    glow.addColorStop(.48,'#5659de30')
    glow.addColorStop(1,'#3345ad00')
    ctx.globalAlpha = f.gain
    ctx.fillStyle = glow
    ctx.fillRect(0,0,w,h)
  }
  ctx.font = Math.floor(step*.86)+'px monospace'
  const glyphs = '01+:.*#'
  for (let y=step/2; y<h; y+=step) for (let x=step/2; x<w; x+=step) {
    const seed = noise(x*17+y)
    let light = 0
    for (const f of forms) {
      const a=(x-f.x)/f.radius, b=(y-f.y)/f.radius
      if (abs(a)>1.65 || b < -1.1 || b>2.6) continue
      light += jelly(a-b*f.tilt,b+a*f.tilt,t*2)*f.gain
    }
    if (mouse.x>=0) {
      const d=Math.hypot(x-mouse.x,y-mouse.y)
      light += .11*exp(-d/48)*(.65+.35*cos(d*.09-t*12))
    }
    light = Math.min(1,light*(.72+seed*.66))
    const side = Math.round((step-1)*(.51+.49*Math.sqrt(light)))
    ctx.fillStyle = light>.72 ? '#e8f5ff' : light>.24 ? '#8ebaff' : '#867aff'
    ctx.globalAlpha = .025+seed*.042+light*.83
    ctx.fillRect(Math.round(x-side/2),Math.round(y-side/2),side,side)
    if (light<.045) continue
    ctx.fillStyle = light>.71 ? '#36559a' : '#f2f7ff'
    ctx.globalAlpha = Math.min(.95,.16+light*1.3)
    ctx.fillText(glyphs[Math.floor(seed*7)],x,y)
  }
  ctx.globalAlpha=1
}

const glyph: Record<string,number[]> = {
  V:[99,99,99,99,99,54,28], I:[15,15,6,6,6,15,15],
  S:[63,96,96,62,3,3,126], U:[99,99,99,99,99,99,62],
  A:[28,54,99,99,127,99,99], L:[96,96,96,96,96,96,127],
  B:[126,99,99,126,99,99,126],
}
function lettering() {
  let path='', offset=0
  for(const char of 'VISUAL LAB') {
    if(char===' ') {offset+=3; continue}
    const width=char==='I'?4:7
    glyph[char].forEach((row,y)=>{
      for(let x=0;x<width;x++) if(row & (1<<(width-x-1))) path+='M'+(offset+x)+' '+y+'h1v1h-1z'
    })
    offset+=width+1
  }
  return path
}
const titlePath=lettering()
export function PixelTitle() {
  return <h1 aria-label="VISUAL LAB"><svg viewBox="0 0 71 7" aria-hidden="true" shapeRendering="crispEdges">
    <path fill="currentColor" d={titlePath}/>
  </svg></h1>
}

export function Ascii() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const host = canvas.closest<HTMLElement>('[data-ascii]')!
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    const mouse = { x: -2000, y: -2000 }
    let visible = false
    let raf = 0, last = -Infinity, w = 0, h = 0
    function schedule() {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(draw)
    }
    function draw(now: number) {
      raf = 0
      if (!visible || document.hidden || !ctx) return
      if (now - last < 1000 / 30 - .5) return schedule()
      last = now
      const t = reduce.matches ? 0 : now * .00032
      const ratio = Math.min(devicePixelRatio, 2)
      if (canvas.width !== Math.round(w*ratio) || canvas.height !== Math.round(h*ratio)) {
        canvas.width = Math.round(w*ratio)
        canvas.height = Math.round(h*ratio)
        ctx.setTransform(ratio,0,0,ratio,0,0)
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
      }
      ctx.clearRect(0, 0, w, h)
      field(ctx, w, h, t, mouse)
      if (!reduce.matches) schedule()
    }
    function sync() {
      cancelAnimationFrame(raf)
      raf = 0
      if (reduce.matches || !visible || document.hidden) {
        mouse.x = -2000
      }
      schedule()
    }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync() })
    io.observe(canvas)
    const ro = new ResizeObserver(() => {
      w = canvas.clientWidth
      h = canvas.clientHeight
      schedule()
    })
    ro.observe(canvas)
    function leave() { mouse.x = -2000 }
    function move(e: PointerEvent) {
      if (reduce.matches || e.pointerType==='touch') return
      const rect = canvas.getBoundingClientRect()
      mouse.x = e.clientX - rect.left
      mouse.y = e.clientY - rect.top
    }
    host.addEventListener('pointermove', move)
    host.addEventListener('pointerleave', leave)
    document.addEventListener('visibilitychange', sync)
    reduce.addEventListener('change', sync)
    return () => {
      host.removeEventListener('pointermove', move)
      host.removeEventListener('pointerleave', leave)
      document.removeEventListener('visibilitychange', sync)
      reduce.removeEventListener('change', sync)
      io.disconnect()
      ro.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [])
  return <canvas width={0} height={0} ref={ref} className="hero" aria-hidden="true" />
}
