import { useEffect, useRef } from 'react'

/**
 * Live, looping cosmic scene for the specifications section (canvas, no DOM per rock).
 * - 4 depth layers of rocks drifting left -> right and re-entering on the left
 * - code-drawn rocks: lumpy outline, craters, texture, lit from the galaxy glow with a cool cyan rim
 * - the space photo drifts sideways (mirrored tiles, no seams), twinkling stars + cross sparkles
 * - mouse / tilt parallax
 * - pauses off-screen, static with prefers-reduced-motion, everything is cleaned up on unmount
 * Dark mode: photo + stars + rocks. Light mode: pale background (CSS) + rocks only.
 */

interface Props {
  imageUrl: string
  light: boolean
}
type Sprite = HTMLCanvasElement
interface Layer { n: number; sz: [number, number]; sp: [number, number]; a: number; par: number; soft: boolean }
interface Rock { l: Layer; s: number; x: number; y: number; vx: number; slope: number; rot: number; vr: number; img: Sprite }
interface Star { x: number; y: number; s: number; ph: number; sp: number; big: boolean }

const LAYERS: Layer[] = [
  { n: 38, sz: [9, 24], sp: [9, 17], a: 0.55, par: 0.12, soft: false },    // 1 distant: tiny, dim, slow
  { n: 17, sz: [26, 58], sp: [19, 34], a: 0.85, par: 0.35, soft: false },  // 2 background
  { n: 7, sz: [64, 120], sp: [36, 58], a: 1, par: 0.8, soft: false },      // 3 foreground: bigger, faster
  { n: 3, sz: [170, 280], sp: [68, 100], a: 1, par: 1.5, soft: true },     // 4 near camera: huge, slightly blurred
]

// ---------- noise + rock sprites ----------
const hh = (x: number, y: number, s: number) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n) }
function vn(x: number, y: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
  return (hh(xi, yi, s) * (1 - u) + hh(xi + 1, yi, s) * u) * (1 - v) + (hh(xi, yi + 1, s) * (1 - u) + hh(xi + 1, yi + 1, s) * u) * v
}
const fbm = (x: number, y: number, s: number) =>
  0.5 * vn(x, y, s) + 0.25 * vn(x * 2.1, y * 2.1, s) + 0.125 * vn(x * 4.3, y * 4.3, s) + 0.06 * vn(x * 8.7, y * 8.7, s)

function makeRock(seed: number, blur: boolean): Sprite {
  const N = 144, P = blur ? 14 : 0, S = N + P * 2
  const out = document.createElement('canvas'); out.width = out.height = S
  const base = document.createElement('canvas'); base.width = base.height = N
  const g = base.getContext('2d')!
  const id = g.createImageData(N, N), d = id.data, R = N * 0.42
  const k = [0, 1, 2, 3, 4, 5].map((i) => ({ a: hh(i, 1, seed) * 0.3, p: hh(i, 2, seed) * 6.28, f: 2 + i }))
  const rad = (t: number) => { let r = 1; for (const q of k) r += q.a * Math.sin(q.f * t + q.p) * 0.5; return R * r * 0.84 }
  const cr = [0, 1, 2, 3].map((i) => ({ x: (hh(i, 3, seed) - 0.5) * R * 1.1, y: (hh(i, 4, seed) - 0.5) * R * 1.1, r: R * (0.14 + hh(i, 5, seed) * 0.2) }))
  const hf = (x: number, y: number): number | null => {
    const dist = Math.hypot(x, y), rr = rad(Math.atan2(y, x))
    if (dist > rr) return null
    let z = Math.sqrt(Math.max(0, 1 - (dist / rr) ** 2)) * 0.55 + fbm(x / R * 3 + seed, y / R * 3, seed) * 0.55
    for (const q of cr) { const dd = Math.hypot(x - q.x, y - q.y) / q.r; if (dd < 1) z -= (1 - dd * dd) * 0.13 }
    return z
  }
  const ln = Math.hypot(-0.5, -0.5, 0.7)
  const L = [-0.5 / ln, -0.5 / ln, 0.7 / ln]   // light comes from the galaxy glow (upper left)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const px = x - N / 2, py = y - N / 2, dist = Math.hypot(px, py), rr = rad(Math.atan2(py, px)), z = hf(px, py)
    if (z === null) continue
    const e = 1.3, g1 = hf(px + e, py), g2 = hf(px - e, py), g3 = hf(px, py + e), g4 = hf(px, py - e)
    const zx = ((g1 ?? z) - (g2 ?? z)) / (2 * e) * R * 0.8, zy = ((g3 ?? z) - (g4 ?? z)) / (2 * e) * R * 0.8
    const nl = Math.hypot(zx, zy, 1), diff = Math.max(0, (-zx * L[0] - zy * L[1] + L[2]) / nl)
    const rim = Math.pow(Math.min(1, dist / rr), 3)                  // cool cyan rim light
    const tex = fbm(px / 3.2, py / 3.2, seed + 9), b0 = 20 + tex * 34, lit = 0.22 + 1.2 * diff, i = (y * N + x) * 4
    d[i] = Math.min(255, b0 * 0.9 * lit + rim * 16)
    d[i + 1] = Math.min(255, b0 * lit + rim * (40 + 70 * diff))
    d[i + 2] = Math.min(255, b0 * 1.1 * lit + rim * (60 + 90 * diff))
    d[i + 3] = 255 * Math.min(1, (rr - dist) / 1.6)
  }
  g.putImageData(id, 0, 0)
  const cg = out.getContext('2d')!
  if (blur) cg.filter = 'blur(2.6px)'
  cg.drawImage(base, P, P)
  return out
}

// Built once for the whole app, one sprite per tick so the page never freezes
const sharp: Sprite[] = []
const soft: Sprite[] = []
let building: Promise<void> | null = null
function buildSprites(): Promise<void> {
  if (building) return building
  building = new Promise((resolve) => {
    const jobs: Array<[number, boolean]> = []
    for (let i = 0; i < 9; i++) jobs.push([i * 13 + 3, false])
    for (let i = 0; i < 3; i++) jobs.push([i * 29 + 101, true])
    let i = 0
    const step = () => {
      if (i >= jobs.length) { resolve(); return }
      const [seed, blur] = jobs[i++]
      ;(blur ? soft : sharp).push(makeRock(seed, blur))
      setTimeout(step, 0)
    }
    step()
  })
  return building
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a)

export default function SpaceScene({ imageUrl, light }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const lightRef = useRef(light)
  const redrawRef = useRef<() => void>(() => {})

  useEffect(() => {
    lightRef.current = light
    redrawRef.current()
  }, [light])

  useEffect(() => {
    const cv = canvasRef.current
    const host = cv?.parentElement
    const ctx = cv?.getContext('2d')
    if (!cv || !host || !ctx) return

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const M = reduce ? 0 : 1
    const lowPower = window.innerWidth < 700 || (navigator.hardwareConcurrency || 8) <= 4
    let W = 1, H = 1, U = 1, dpr = 1
    let alive = true, visible = true, ready = false, raf = 0
    let rocks: Rock[] = []
    let tx = 0, ty = 0, px = 0, py = 0
    const t0 = performance.now()
    let last = t0

    const stars: Star[] = Array.from({ length: lowPower ? 70 : 140 }, () => ({
      x: Math.random(), y: Math.random(), s: rnd(0.5, 1.6), ph: rnd(0, 6.28), sp: rnd(0.6, 2.2), big: Math.random() < 0.05,
    }))

    const img = new Image()
    img.src = imageUrl

    function spawn(l: Layer, first: boolean): Rock {
      const s = rnd(l.sz[0], l.sz[1])
      const set = l.soft ? soft : sharp
      return {
        l, s, x: first ? rnd(-0.1 * W, 1.1 * W) : -s * (1 + Math.random()), y: rnd(-0.05 * H, 1.05 * H),
        vx: rnd(l.sp[0], l.sp[1]), slope: rnd(-0.04, 0.2),
        rot: rnd(0, 6.28), vr: (Math.random() < 0.5 ? -1 : 1) * rnd(0.04, l.par > 1 ? 0.12 : 0.38),
        img: set[(Math.random() * set.length) | 0],
      }
    }
    function initRocks() {
      U = Math.max(0.55, Math.min(1.4, Math.min(W, H) / 760))
      const area = Math.max(0.55, Math.min(1.6, (W * H) / 1000000 + 0.3))
      const density = lowPower ? 0.5 : 1
      rocks = []
      for (const l of LAYERS) {
        const n = Math.max(1, Math.round(l.n * density * area))
        for (let i = 0; i < n; i++) rocks.push(spawn(l, true))
      }
    }

    function drawBg(t: number) {
      if (!img.complete || !img.naturalWidth) return
      const s = Math.max(H / img.naturalHeight, W / img.naturalWidth)
      const tw = img.naturalWidth * s, th = img.naturalHeight * s, y0 = (H - th) / 2 - py * 14
      const pan = (t * 6) % (2 * tw), n = Math.ceil(W / tw) + 2        // slow sideways drift, mirrored tiles = no seams
      for (let i = -2; i <= n; i++) {
        const x0 = i * tw + pan - px * 18
        if (i % 2 === 0) ctx!.drawImage(img, x0, y0, tw + 1, th)
        else {
          ctx!.save(); ctx!.translate(x0 + tw + 1, y0); ctx!.scale(-1, 1); ctx!.drawImage(img, 0, 0, tw + 1, th); ctx!.restore()
        }
      }
    }
    function drawStars(t: number) {
      ctx!.globalCompositeOperation = 'lighter'
      for (const q of stars) {
        const x = (((q.x * W + t * 5) % W) + W) % W - px * 10, y = q.y * H - py * 8
        const a = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * q.sp + q.ph))
        ctx!.fillStyle = `rgba(200,230,255,${a * 0.8})`
        ctx!.beginPath(); ctx!.arc(x, y, q.s, 0, 6.283); ctx!.fill()
        if (q.big) {
          ctx!.strokeStyle = `rgba(190,235,255,${a * 0.5})`; ctx!.lineWidth = 0.8
          ctx!.beginPath(); ctx!.moveTo(x - 7, y); ctx!.lineTo(x + 7, y); ctx!.moveTo(x, y - 7); ctx!.lineTo(x, y + 7); ctx!.stroke()
        }
      }
      ctx!.globalCompositeOperation = 'source-over'
    }

    function draw(now: number, dt: number) {
      const isLight = lightRef.current
      const t = ((now - t0) / 1000) * M
      px += (tx - px) * 0.05; py += (ty - py) * 0.05
      ctx!.clearRect(0, 0, W, H)
      if (!isLight) { drawBg(t); drawStars(t) }
      if (!ready) return
      for (const r of rocks) {
        r.x += r.vx * dt * U * M; r.y += r.vx * r.slope * dt * U * M; r.rot += r.vr * dt * M
        const sz = r.s * U
        if (r.x > W + sz || r.y > H + sz || r.y < -sz * 2) { Object.assign(r, spawn(r.l, false)); continue }   // out on the right -> back in on the left
        ctx!.globalAlpha = r.l.a * (isLight ? 0.85 : 1)
        ctx!.save(); ctx!.translate(r.x - px * r.l.par * 40, r.y - py * r.l.par * 26); ctx!.rotate(r.rot)
        const w = sz * (r.img.width / 144)
        ctx!.drawImage(r.img, -w / 2, -w / 2, w, w); ctx!.restore()
      }
      ctx!.globalAlpha = 1
    }
    const drawOnce = () => draw(performance.now(), 0)
    redrawRef.current = drawOnce

    function tick(now: number) {
      raf = 0
      if (!alive || !visible || document.hidden) return
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      draw(now, dt)
      raf = requestAnimationFrame(tick)
    }
    function start() {
      if (reduce) { drawOnce(); return }
      if (raf || !alive) return
      last = performance.now(); raf = requestAnimationFrame(tick)
    }

    const ro = new ResizeObserver(() => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      W = host.clientWidth; H = host.clientHeight
      cv.width = Math.max(1, Math.round(W * dpr)); cv.height = Math.max(1, Math.round(H * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (ready) initRocks()
      if (reduce) drawOnce()
    })
    ro.observe(host)

    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) start() }, { rootMargin: '200px' })
    io.observe(host)

    const onVis = () => { if (!document.hidden) start() }
    const onMove = (e: PointerEvent) => { tx = e.clientX / window.innerWidth - 0.5; ty = e.clientY / window.innerHeight - 0.5 }
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return
      tx = Math.max(-0.5, Math.min(0.5, e.gamma / 45)); ty = Math.max(-0.5, Math.min(0.5, (e.beta - 45) / 60))
    }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('deviceorientation', onTilt)
    img.onload = () => { if (reduce) drawOnce() }

    buildSprites().then(() => { if (!alive) return; ready = true; initRocks(); start() })

    return () => {
      alive = false
      cancelAnimationFrame(raf)
      ro.disconnect(); io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('deviceorientation', onTilt)
      img.onload = null
      redrawRef.current = () => {}
    }
  }, [imageUrl])

  return (
    <div className="space-scene" aria-hidden="true">
      <canvas ref={canvasRef} className="space-canvas" />
    </div>
  )
}
