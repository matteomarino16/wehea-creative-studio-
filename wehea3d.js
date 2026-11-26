import * as THREE from 'three'

/* =========================================================
   Wehea 3D kit: shared by the atelier room (home) and the showroom rail.
   Concrete, materials, text planes and garments hanging on hangers.
   ========================================================= */

let renderer = null
let envTex = null
let LOW = false
let reduceMotion = false
export let steel = null
export let blackMetal = null

export function initKit(opts) {
  renderer = opts.renderer
  envTex = opts.envTex
  LOW = !!opts.LOW
  reduceMotion = !!opts.reduceMotion
  steel = new THREE.MeshStandardMaterial({ color: 0xa9a49d, metalness: 1, roughness: 0.36, envMap: envTex, envMapIntensity: 0.32 })
  blackMetal = new THREE.MeshStandardMaterial({ color: 0x0e0d0c, metalness: 0.6, roughness: 0.45, envMap: envTex, envMapIntensity: 0.5 })
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
export const damp = (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt))
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

// prefer the light .webp next to each .png, fall back to the .png
export function loadImage(src) {
  const webp = src.replace(/\.png$/i, '.webp')
  if (webp === src) return loadRaw(src)
  return loadRaw(webp).catch(() => loadRaw(src))
}

export function loadRaw(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Image failed: ' + src))
    img.src = src
  })
}

export function canvasTexture(cv, { repeat = null, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(cv)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(repeat[0], repeat[1])
  }
  return t
}

/* ---------- height (luminance) -> tangent-space normal map ---------- */
export function normalFromCanvas(src, w, h, strength = 2, blurPx = 0) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const g = c.getContext('2d', { willReadFrequently: true })
  if (blurPx) g.filter = `blur(${blurPx}px)`
  g.drawImage(src, 0, 0, w, h)
  g.filter = 'none'
  const d = g.getImageData(0, 0, w, h).data
  const H = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const a = d[i * 4 + 3] / 255
    H[i] = ((d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) / 255) * a
  }
  const out = g.createImageData(w, h)
  const o = out.data
  const at = (x, y) => H[((y + h) % h) * w + ((x + w) % w)]
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1))
      const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1))
      let nx = -dx * strength, ny = dy * strength, nz = 1
      const l = Math.sqrt(nx * nx + ny * ny + 1)
      const i = (y * w + x) * 4
      o[i] = (nx / l * 0.5 + 0.5) * 255
      o[i + 1] = (ny / l * 0.5 + 0.5) * 255
      o[i + 2] = (nz / l * 0.5 + 0.5) * 255
      o[i + 3] = 255
    }
  }
  g.putImageData(out, 0, 0)
  return c
}

// seeded random so the concrete is the same on every visit
let seed = 7
export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

/* ---------- procedural cast-in-place concrete ---------- */
export function makeConcrete(size = 1024, base = [128, 123, 116]) {
  const cv = document.createElement('canvas')
  cv.width = cv.height = size
  const g = cv.getContext('2d')
  g.fillStyle = `rgb(${base.join(',')})`
  g.fillRect(0, 0, size, size)

  // cloudy blotches
  for (let i = 0; i < 160; i++) {
    const x = rnd() * size, y = rnd() * size, r = 40 + rnd() * 220
    const light = rnd() > 0.5
    const grad = g.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, light ? 'rgba(255,250,240,0.07)' : 'rgba(20,16,12,0.09)')
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grad
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  // vertical pour streaks
  for (let i = 0; i < 70; i++) {
    const x = rnd() * size, w = 2 + rnd() * 18
    g.fillStyle = `rgba(${rnd() > 0.5 ? '255,250,240' : '15,12,10'},${0.02 + rnd() * 0.035})`
    g.fillRect(x, 0, w, size)
  }
  // fine grain + pores
  const img = g.getImageData(0, 0, size, size)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * 26
    d[i] += n; d[i + 1] += n; d[i + 2] += n
  }
  g.putImageData(img, 0, 0)
  for (let i = 0; i < 900; i++) {
    const x = rnd() * size, y = rnd() * size, r = 0.6 + rnd() * 2.2
    g.fillStyle = `rgba(10,8,6,${0.25 + rnd() * 0.4})`
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill()
  }
  // formwork seams + tie holes (the 'tadao ando' look)
  g.strokeStyle = 'rgba(12,10,8,0.45)'
  g.lineWidth = 2
  g.beginPath(); g.moveTo(0, 1); g.lineTo(size, 1); g.moveTo(1, 0); g.lineTo(1, size); g.stroke()
  g.strokeStyle = 'rgba(255,250,240,0.10)'
  g.beginPath(); g.moveTo(0, 4); g.lineTo(size, 4); g.moveTo(4, 0); g.lineTo(4, size); g.stroke()
  for (const hx of [0.25, 0.75]) {
    for (const hy of [0.25, 0.75]) {
      const x = hx * size, y = hy * size
      const grad = g.createRadialGradient(x, y, 2, x, y, 16)
      grad.addColorStop(0, 'rgba(5,4,3,0.95)')
      grad.addColorStop(0.45, 'rgba(20,16,12,0.65)')
      grad.addColorStop(0.7, 'rgba(255,250,240,0.12)')
      grad.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = grad
      g.beginPath(); g.arc(x, y, 16, 0, Math.PI * 2); g.fill()
    }
  }
  return cv
}

/* ---------- text on a plane ---------- */
export function textPlane(text, { font = '500 28px ui-monospace, Menlo, monospace', color = 'rgba(242,238,232,0.8)', height = 0.05, align = 'left', glow = 0 } = {}) {
  const cv = document.createElement('canvas')
  const g = cv.getContext('2d')
  g.font = font
  const m = g.measureText(text)
  const fontPx = parseInt(font.match(/(\d+)px/)[1], 10)
  const padPx = glow * 2 + 8
  cv.width = Math.ceil(m.width + padPx * 2)
  cv.height = Math.ceil(fontPx * 1.4 + padPx * 2)
  g.font = font
  g.textBaseline = 'middle'
  g.fillStyle = color
  if (glow) { g.shadowColor = color; g.shadowBlur = glow }
  g.fillText(text, padPx, cv.height / 2)
  if (glow) { g.shadowBlur = glow / 3; g.fillText(text, padPx, cv.height / 2) }
  const tex = canvasTexture(cv)
  const w = height * (cv.width / cv.height)
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, height),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: !glow })
  )
  if (align === 'left') mesh.geometry.translate(w / 2, 0, 0)
  return mesh
}


export function setSeed(s) { seed = s }

/* ---------- shared concrete: one baked image, one derived normal map, cloned per surface ---------- */
let concreteBase = null
export function loadConcrete() {
  if (concreteBase) return concreteBase
  concreteBase = loadRaw('tex-concrete.webp')
    .catch(() => { setSeed(7); return makeConcrete(1024, [128, 123, 116]) }) // offline fallback
    .then((img) => {
      const normal = normalFromCanvas(img, 1024, 1024, 3.2)
      const map = new THREE.Texture(img)
      map.colorSpace = THREE.SRGBColorSpace
      const nrm = new THREE.CanvasTexture(normal)
      const rough = new THREE.Texture(img)
      for (const t of [map, nrm, rough]) {
        t.wrapS = t.wrapT = THREE.RepeatWrapping
        t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
        t.needsUpdate = true
      }
      return { map, nrm, rough }
    })
  return concreteBase
}
// sync access once loadConcrete() has resolved
let concreteReady = null
export async function prepareConcrete() { concreteReady = await loadConcrete(); return concreteReady }
export function concreteTextures(repeat = [1, 1], offset = [0, 0]) {
  const out = {}
  for (const k of ['map', 'nrm', 'rough']) {
    const t = concreteReady[k].clone() // shares the image: uploaded to the GPU once
    t.repeat.set(repeat[0], repeat[1])
    t.offset.set(offset[0], offset[1])
    t.needsUpdate = true
    out[k] = t
  }
  return out
}

export function processGarmentImage(img, item) {
  // Returns { canvas, alpha:{w,h,data}, aspect, topCurve }
  let sx, sy, sw, sh
  if (item.hanger) {
    // trim the transparent margins so the hook tip sits exactly on the rail
    const t = document.createElement('canvas')
    const k = Math.min(1, 256 / img.naturalHeight)
    t.width = Math.round(img.naturalWidth * k); t.height = Math.round(img.naturalHeight * k)
    const tg = t.getContext('2d', { willReadFrequently: true })
    tg.drawImage(img, 0, 0, t.width, t.height)
    const d = tg.getImageData(0, 0, t.width, t.height).data
    let x0 = t.width, y0 = t.height, x1 = 0, y1 = 0
    for (let y = 0; y < t.height; y++) for (let x = 0; x < t.width; x++) {
      if (d[(y * t.width + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
    }
    if (x1 <= x0) { x0 = 0; y0 = 0; x1 = t.width - 1; y1 = t.height - 1 }
    sx = x0 / k; sy = y0 / k; sw = (x1 - x0 + 1) / k; sh = (y1 - y0 + 1) / k
  } else {
    const [x0, y0, x1, y1] = item.box
    const figH = y1 - y0
    const shoulder = y0 + figH * 0.175 // cut away the head at shoulder height
    const padX = 8
    sx = Math.max(0, x0 - padX); sw = Math.min(img.naturalWidth, x1 + padX) - sx
    const cut = item.cut ?? 0.6 // where the photo ends, as a fraction of the figure height
    sy = shoulder; sh = Math.min(y1 + 4, y0 + figH * cut) - shoulder
  }
  const H = LOW ? 768 : 1024
  const W = Math.round(H * (sw / sh))
  const cv = document.createElement('canvas')
  cv.width = W; cv.height = H
  const g = cv.getContext('2d')
  g.drawImage(img, sx, sy, sw, sh, 0, 0, W, H)

  // sloped shoulder line: shape the cut so it follows the hanger
  const tip = H * 0.045
  if (!item.hanger) {
    g.globalCompositeOperation = 'destination-out'
    g.beginPath()
    g.moveTo(-2, -2); g.lineTo(W + 2, -2); g.lineTo(W + 2, tip)
    g.quadraticCurveTo(W * 0.5, -tip * 0.9, -2, tip)
    g.closePath(); g.fill()
    // soften the cut a touch
    const fade = g.createLinearGradient(0, 0, 0, tip * 1.6)
    fade.addColorStop(0, 'rgba(0,0,0,0.6)')
    fade.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = fade
    g.fillRect(0, 0, W, tip * 1.6)
    // hem: a soft, slightly curved bottom instead of a straight photo crop
    const hem = H * 0.07
    const hemFade = g.createLinearGradient(0, H - hem, 0, H)
    hemFade.addColorStop(0, 'rgba(0,0,0,0)')
    hemFade.addColorStop(1, 'rgba(0,0,0,0.85)')
    g.fillStyle = hemFade
    g.fillRect(0, H - hem, W, hem)
    g.fillStyle = '#000'
    g.beginPath()
    g.moveTo(-2, H + 2); g.lineTo(-2, H - hem * 0.55)
    g.quadraticCurveTo(W * 0.5, H + hem * 0.35, W + 2, H - hem * 0.55)
    g.lineTo(W + 2, H + 2); g.closePath(); g.fill()
    g.globalCompositeOperation = 'source-over'
  }

  // low-res alpha for pixel-accurate picking
  const aw = 64, ah = Math.round(64 * (H / W))
  const a = document.createElement('canvas')
  a.width = aw; a.height = ah
  const ag = a.getContext('2d', { willReadFrequently: true })
  ag.drawImage(cv, 0, 0, aw, ah)
  const src = ag.getImageData(0, 0, aw, ah).data
  const alpha = new Uint8Array(aw * ah)
  for (let i = 0; i < alpha.length; i++) alpha[i] = src[i * 4 + 3]

  // fabric relief from the photo itself: folds, seams and creases catch the light
  const nW = Math.round(W / 3), nH = Math.round(H / 3)
  const normal = normalFromCanvas(cv, nW, nH, 2.0)

  return { canvas: cv, normal, alpha: { w: aw, h: ah, data: alpha }, aspect: W / H, tipFrac: item.hanger ? 0 : tip / H }
}

function hangerGeometry(halfW, topY, slope) {
  // the hook, wrapping over the rail (rail centre = origin)
  const hook = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, topY + 0.004, -0.004),
    new THREE.Vector3(0, topY + 0.05, 0.0),
    new THREE.Vector3(0, -0.055, 0.02),
    new THREE.Vector3(0, -0.012, 0.027),
    new THREE.Vector3(0, 0.022, 0.012),
    new THREE.Vector3(0, 0.026, -0.012),
    new THREE.Vector3(0, 0.004, -0.026),
    new THREE.Vector3(0, -0.018, -0.02),
  ])
  const hookGeo = new THREE.TubeGeometry(hook, 64, 0.0032, 8, false)

  // shoulders (mostly hidden inside the garment)
  const bar = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-halfW, topY - slope, -0.012),
    new THREE.Vector3(-halfW * 0.5, topY - slope * 0.35, -0.014),
    new THREE.Vector3(0, topY + 0.006, -0.012),
    new THREE.Vector3(halfW * 0.5, topY - slope * 0.35, -0.014),
    new THREE.Vector3(halfW, topY - slope, -0.012),
  ])
  const barGeo = new THREE.TubeGeometry(bar, 48, 0.008, 8, false)
  return { hookGeo, barGeo }
}

// cloth: the hem lags behind the swing and breathes a little
const CLOTH_VERTEX = `
  float hang = clamp((uTop - position.y) / uLen, 0.0, 1.0);
  float h2 = hang * hang;
  transformed.x += -uSway.x * 0.05 * h2;
  transformed.z += -uSway.y * 0.05 * h2
    + sin(uTime * 1.6 + position.x * 9.0 + position.y * 4.0) * 0.004 * h2
    + sin(uTime * 0.9 + position.x * 3.0) * 0.006 * h2 * uBreath;
`
function addCloth(shader, u) {
  Object.assign(shader.uniforms, u)
  shader.vertexShader = 'uniform float uTime; uniform vec2 uSway; uniform float uTop; uniform float uLen; uniform float uBreath;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + CLOTH_VERTEX)
}

function garmentMaterial(tex, normalTex, u) {
  const params = {
    map: tex,
    normalMap: normalTex,
    normalScale: new THREE.Vector2(0.5, 0.5),
    alphaTest: 0.4,
    alphaToCoverage: !LOW,
    side: THREE.DoubleSide,
    roughness: 0.82,
    metalness: 0,
  }
  const mat = LOW
    ? new THREE.MeshStandardMaterial(params)
    : new THREE.MeshPhysicalMaterial({ ...params, sheen: 0.12, sheenRoughness: 0.8, sheenColor: new THREE.Color(0x9a948c), specularIntensity: 0.35 })
  mat.onBeforeCompile = (shader) => {
    addCloth(shader, u)
    // the back of the plane reads as the dark inside of the garment
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      '#include <map_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb *= 0.22;'
    )
  }
  return mat
}


/* ---------- a garment on its hanger, pivoting on the rail (origin = rail centre) ---------- */
export function makeHangingGarment(img, data, { garmentH = 0.95 } = {}) {
  const p = processGarmentImage(img, data)
  const tex = canvasTexture(p.canvas)
  const normalTex = canvasTexture(p.normal, { srgb: false })
  const photoHanger = !!data.hanger
  // a real hanger photo already contains the hook: its top sits on the rail
  const GH = photoHanger ? (data.height ?? 1.05) : garmentH
  const GW = GH * p.aspect
  const topY = photoHanger ? 0.03 : -0.17 // relative to the rail
  const slope = p.tipFrac * GH * 2 // matches the mask

  // gently curved plane: reads as volume under raking light
  const geo = new THREE.PlaneGeometry(GW, GH, 24, 28)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i) / (GW / 2)
    const vy = (pos.getY(i) + GH / 2) / GH // 0 bottom, 1 top
    const bulge = (1 - vx * vx) * 0.055 * GW * (0.55 + 0.45 * Math.sin(vy * Math.PI * 0.9))
    pos.setZ(i, bulge)
  }
  geo.computeVertexNormals()
  geo.translate(0, topY - GH / 2, 0)

  const cloth = {
    uTime: { value: 0 }, uSway: { value: new THREE.Vector2() },
    uTop: { value: topY - (photoHanger ? GH * 0.12 : 0) }, uLen: { value: GH }, uBreath: { value: reduceMotion ? 0 : 1 },
  }
  const mat = garmentMaterial(tex, normalTex, cloth)
  const mesh = new THREE.Mesh(geo, mat)
  mesh.castShadow = true
  mesh.receiveShadow = !LOW
  const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.4 })
  depthMat.onBeforeCompile = (shader) => addCloth(shader, cloth)
  mesh.customDepthMaterial = depthMat

  const swing = new THREE.Group()
  swing.add(mesh)
  if (!photoHanger) {
    const { hookGeo, barGeo } = hangerGeometry(Math.min(0.2, GW * 0.36), topY, slope)
    const hook = new THREE.Mesh(hookGeo, steel)
    hook.castShadow = true
    const bar = new THREE.Mesh(barGeo, blackMetal)
    bar.castShadow = true
    swing.add(hook, bar)
  }
  const root = new THREE.Group()
  root.add(swing)
  return { root, swing, mesh, cloth, alpha: p.alpha, GH, GW, topY }
}

/* ---------- pendulum + cloth, call once per frame ---------- */
export function stepSwing(it, dt, t, still = 0) {
  const breeze = reduceMotion ? 0 : Math.sin(t * 0.7 + it.phase) * 0.05 + Math.sin(t * 1.9 + it.phase * 2) * 0.03
  const k = 16, c = 2.0, kt = 9, ct = 1.5
  it.vel.x += (-k * it.ang.x - c * it.vel.x + breeze * 0.4) * dt
  it.vel.z += (-k * it.ang.z - c * it.vel.z + breeze * 0.3) * dt
  it.vel.y += (-kt * it.ang.y - ct * it.vel.y + breeze * 0.6) * dt
  it.ang.addScaledVector(it.vel, dt)
  it.ang.x = clamp(it.ang.x, -0.25, 0.35)
  it.ang.z = clamp(it.ang.z, -0.35, 0.35)
  it.ang.y = clamp(it.ang.y, -0.7, 0.7)
  it.swing.rotation.set(it.ang.x * (1 - still), it.ang.y * (1 - still), it.ang.z * (1 - still), 'YXZ')
  it.cloth.uTime.value = t + it.phase
  it.cloth.uSway.value.set(it.vel.z * (1 - still), it.vel.x * (1 - still))
}

/* ---------- keeps the frame rate smooth: lowers resolution on slow machines ---------- */
export function makeGovernor(composer, maxDpr, onDropEffects = null) {
  let dpr = Math.min(devicePixelRatio, maxDpr), ema = 1 / 60, acc = 0, dropped = false
  return function govern(dt) {
    if (document.hidden || dt > 0.5) return
    ema += (dt - ema) * 0.08
    acc += dt
    if (acc < 1.5) return
    acc = 0
    if (ema <= 1 / 38) return
    if (dpr > 1) {
      dpr = Math.max(1, dpr - 0.25)
      renderer.setPixelRatio(dpr)
      if (composer && !dropped) composer.setPixelRatio(dpr)
    } else if (!dropped && onDropEffects) {
      dropped = true
      onDropEffects()
    }
  }
}
