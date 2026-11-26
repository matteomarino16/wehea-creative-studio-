import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { COLLECTIONS, WHATSAPP_NUMBER } from './showroom-data.js'
import {
  initKit, steel, blackMetal, clamp, damp, easeInOut, loadImage, canvasTexture, normalFromCanvas,
  rnd, setSeed, textPlane, makeHangingGarment, stepSwing, prepareConcrete, concreteTextures, makeGovernor,
} from './wehea3d.js'

/* =========================================================
   Wehea — 3D showroom
   ========================================================= */

const $ = (id) => document.getElementById(id)
const canvas = $('sr-canvas')
const isTouch = matchMedia('(pointer: coarse)').matches
const isSmall = () => innerWidth < 760
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const LOW = isTouch || (navigator.hardwareConcurrency || 8) <= 4

// ---------- scene constants (metres) ----------
const WALL_Z = -0.55
const RAIL_Y = 2.02
const SPACING = 0.98
const GARMENT_H = 0.95
const FOV = 35
const LOOK_Y = 1.3
const CAM_Y = 1.5

// ---------- renderer ----------
let renderer
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
} catch (e) {
  $('sr-fallback').hidden = false
  $('sr-loader').classList.add('is-done')
  throw e
}
renderer.setPixelRatio(Math.min(devicePixelRatio, LOW ? 1.5 : 1.75))
renderer.setSize(innerWidth, innerHeight, false)
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.0
renderer.shadowMap.enabled = true
renderer.shadowMap.type = LOW ? THREE.PCFSoftShadowMap : THREE.VSMShadowMap

const scene = new THREE.Scene()
const BG = new THREE.Color(0x0b0a09)
scene.background = BG
scene.fog = new THREE.Fog(BG, 6, 16)

const camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, 0.05, 60)

// studio reflections for metal and polished floor only
const pmrem = new THREE.PMREMGenerator(renderer)
const envTex = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture
initKit({ renderer, envTex, LOW, reduceMotion })

let composer = null
if (!LOW) {
  const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { samples: 4, type: THREE.HalfFloatType })
  composer = new EffectComposer(renderer, rt)
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.55, 1.8))
  composer.addPass(new OutputPass())
}

// ---------- helpers ----------
const pad = (n) => String(n).padStart(2, '0')


/* =========================================================
   Room
   ========================================================= */
let railStartX = 0, railEndX = 0, sectionStarts = [], sceneMinX = 0, sceneMaxX = 0

function buildRoom(totalWidth) {
  const wallW = totalWidth + 16
  const wt = concreteTextures([wallW / 2.2, 4.4 / 2.2], [0.13, 0.4])
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(wallW, 4.4),
    new THREE.MeshStandardMaterial({
      map: wt.map, normalMap: wt.nrm, normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: wt.rough, roughness: 1, color: 0xa79f95,
    })
  )
  wall.position.set(totalWidth / 2 - 3, 2.2, WALL_Z)
  wall.receiveShadow = true
  scene.add(wall)

  const ft = concreteTextures([wallW / 3, 8 / 3], [0.7, 0.2])
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(wallW, 8),
    new THREE.MeshStandardMaterial({
      map: ft.map, normalMap: ft.nrm, normalScale: new THREE.Vector2(0.3, 0.3),
      roughness: 0.38, metalness: 0, color: 0x3d3935, envMap: envTex, envMapIntensity: 0.12,
    })
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.set(totalWidth / 2 - 3, 0, WALL_Z + 4)
  floor.receiveShadow = true
  scene.add(floor)

  // skirting shadow line where wall meets floor
  const skirt = new THREE.Mesh(
    new THREE.PlaneGeometry(wallW, 0.04),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5 })
  )
  skirt.position.set(totalWidth / 2 - 3, 0.02, WALL_Z + 0.002)
  scene.add(skirt)
}

function buildRail(x0, x1) {
  const len = x1 - x0
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, len, 20), steel)
  rail.rotation.z = Math.PI / 2
  rail.position.set((x0 + x1) / 2, RAIL_Y, 0)
  rail.castShadow = true
  scene.add(rail)

  // end caps
  for (const x of [x0, x1]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.018, 16, 12), steel)
    cap.position.set(x, RAIL_Y, 0)
    scene.add(cap)
  }
  // wall brackets
  const n = Math.max(2, Math.round(len / 2.6) + 1)
  for (let i = 0; i < n; i++) {
    const x = x0 + 0.12 + (len - 0.24) * (i / (n - 1))
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, -WALL_Z, 12), steel)
    arm.rotation.x = Math.PI / 2
    arm.position.set(x, RAIL_Y, WALL_Z / 2)
    arm.castShadow = true
    scene.add(arm)
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 24), steel)
    plate.rotation.x = Math.PI / 2
    plate.position.set(x, RAIL_Y, WALL_Z + 0.006)
    scene.add(plate)
  }
}

function buildSign(x) {
  const group = new THREE.Group()
  const word = textPlane('Wehea', {
    font: '220px ConegaSite, Georgia, serif',
    color: 'rgba(255,48,40,1)',
    height: 0.62,
    align: 'center',
    glow: 26,
  })
  word.material.color.setRGB(2.6, 0.5, 0.45)
  group.add(word)

  // neon frame
  const fw = 1.7, fh = 1.0, t = 0.012
  const neon = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.1, 0.08), toneMapped: false })
  for (const [w, h, px, py] of [[fw, t, 0, fh / 2], [fw, t, 0, -fh / 2], [t, fh, fw / 2, 0], [t, fh, -fw / 2, 0]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), neon)
    bar.position.set(px, py, 0)
    group.add(bar)
  }
  const sub = textPlane('CREATIVE STUDIO  /  HANDCRAFTED IN APULIA', { height: 0.045, align: 'center', color: 'rgba(242,238,232,0.6)' })
  sub.position.set(0, -fh / 2 - 0.1, 0)
  group.add(sub)

  group.position.set(x, 1.55, WALL_Z + 0.03)
  scene.add(group)

  // the sign washes the wall with warm light
  const glow = new THREE.PointLight(0xff2a1e, 2.2, 3.6, 2)
  glow.position.set(x, 1.55, WALL_Z + 0.4)
  scene.add(glow)
}

/* =========================================================
   Garments on hangers
   ========================================================= */
const items = [] // { root, swing, pick, data, collection, index, kind, ... }

function buildGarment(img, data, x, collection, index) {
  const { root, swing, mesh, cloth, alpha, GH, GW, topY } = makeHangingGarment(img, data, { garmentH: GARMENT_H })
  root.position.set(x, RAIL_Y, 0)
  scene.add(root)
  const p = { alpha }

  // a pool of light on the wall behind each piece
  const spot = new THREE.SpotLight(0xffd9b0, LOW ? 30 : 34, 7, 0.36, 0.8, 2)
  spot.position.set(x + 0.15, 3.8, 1.5)
  spot.target.position.set(x, 1.0, WALL_Z)
  scene.add(spot, spot.target)

  const item = {
    kind: 'garment', data, collection, index,
    root, swing, pick: mesh, alpha: p.alpha,
    homePos: root.position.clone(), homeQuat: root.quaternion.clone(),
    centerLocalY: topY - GH / 2, height: GH, width: GW,
    ang: new THREE.Vector3(), vel: new THREE.Vector3(),
    phase: rnd() * 10, focus: 0, focusTarget: 0, spin: 0, spinVel: 0,
    spot, cloth,
  }
  mesh.userData.item = item
  items.push(item)
  return item
}

function buildLightbox(img, data, x, collection, index) {
  const [x0, y0, x1, y1] = data.box
  const sw = x1 - x0, sh = y1 - y0
  const cv = document.createElement('canvas')
  const H = LOW ? 640 : 900
  cv.height = H; cv.width = Math.round(H * (sw / sh))
  cv.getContext('2d').drawImage(img, x0, y0, sw, sh, 0, 0, cv.width, cv.height)
  const tex = canvasTexture(cv)

  const BW = 0.86, BH = 1.08, D = 0.06
  const group = new THREE.Group()
  const frame = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.05, BH + 0.05, D), blackMetal)
  frame.castShadow = true
  group.add(frame)
  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(BW, BH),
    new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xe9e1d5, emissiveIntensity: 0.5, roughness: 1 })
  )
  panel.position.z = D / 2 + 0.001
  group.add(panel)
  // fit the portrait inside, sitting on the bottom edge
  const aspect = cv.width / cv.height
  let pw = BW * 0.96, ph = pw / aspect
  if (ph > BH * 0.96) { ph = BH * 0.96; pw = ph * aspect }
  const photo = new THREE.Mesh(
    new THREE.PlaneGeometry(pw, ph),
    new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.55, alphaTest: 0.4, roughness: 0.9 })
  )
  photo.position.set(0, -BH / 2 + ph / 2, D / 2 + 0.002)
  group.add(photo)

  const root = new THREE.Group()
  root.add(group)
  root.position.set(x, 1.42, WALL_Z + D / 2 + 0.01)
  scene.add(root)

  const spot = new THREE.SpotLight(0xffe4c8, LOW ? 14 : 16, 7, 0.4, 0.8, 2)
  spot.position.set(x, 3.7, 1.4)
  spot.target.position.set(x, 1.2, WALL_Z)
  scene.add(spot, spot.target)

  const item = {
    kind: 'lightbox', data, collection, index,
    root, swing: group, pick: frame, alpha: null,
    homePos: root.position.clone(), homeQuat: root.quaternion.clone(),
    centerLocalY: 0, height: BH + 0.05, width: BW + 0.05,
    ang: new THREE.Vector3(), vel: new THREE.Vector3(),
    phase: 0, focus: 0, focusTarget: 0, spin: 0, spinVel: 0,
    spot,
  }
  frame.userData.item = item
  panel.userData.item = item
  photo.userData.item = item
  items.push(item)
  return item
}

/* =========================================================
   Lights
   ========================================================= */
const hemi = new THREE.HemisphereLight(0xe8eefc, 0x120e0b, 0.16)
scene.add(hemi)

// one shadow-casting key light that travels with the camera
const key = new THREE.DirectionalLight(0xf2f0ff, 0.75)
key.castShadow = true
key.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048)
key.shadow.camera.left = -4; key.shadow.camera.right = 4
key.shadow.camera.top = 3; key.shadow.camera.bottom = -3
key.shadow.camera.near = 0.5; key.shadow.camera.far = 12
key.shadow.bias = LOW ? -0.0004 : -0.0012
key.shadow.normalBias = 0.02
key.shadow.radius = LOW ? 4 : 14
key.shadow.blurSamples = 16
scene.add(key, key.target)

// soft front fill used while a piece is pulled forward
const focusLight = new THREE.SpotLight(0xfff3e6, 0, 6, 0.5, 1, 2)
scene.add(focusLight, focusLight.target)

/* =========================================================
   Camera rig + input
   ========================================================= */
const rig = {
  x: -2.2, tx: 0,
  z: 6.2, tz: 4,
  vx: 0,
  px: 0, py: 0, // parallax
  overview: false,
}

function baseCamZ() {
  const a = innerWidth / innerHeight
  return a < 1 ? 3.6 + (1 - a) * 1.4 : 4.3
}
function overviewZ() {
  const tanH = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
  const span = sceneMaxX - sceneMinX + 1.6
  return clamp(span / (2 * tanH * camera.aspect), baseCamZ(), 15)
}
function worldPerPixel() {
  const d = rig.z
  return (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * d) / innerHeight
}

const pointer = new THREE.Vector2(-9, -9)
const raycaster = new THREE.Raycaster()
let down = null
let hovered = null
let selected = null
let lastMove = { x: 0, y: 0, t: 0 }

function pickAt(clientX, clientY) {
  pointer.set((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1)
  raycaster.setFromCamera(pointer, camera)
  const targets = []
  for (const it of items) {
    if (it.kind === 'garment') targets.push(it.pick)
    else it.swing.traverse((o) => o.isMesh && targets.push(o))
  }
  const hits = raycaster.intersectObjects(targets, false)
  for (const h of hits) {
    const it = h.object.userData.item
    if (!it) continue
    if (it.alpha && h.uv) {
      const { w, h: ah, data } = it.alpha
      const px = clamp(Math.floor(h.uv.x * w), 0, w - 1)
      const py = clamp(Math.floor((1 - h.uv.y) * ah), 0, ah - 1)
      if (data[py * w + px] < 60) continue
    }
    return { item: it, point: h.point }
  }
  return null
}

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId)
  down = { x: e.clientX, y: e.clientY, startX: rig.tx, t: performance.now(), moved: false, id: e.pointerId, lastX: e.clientX, lastT: performance.now() }
  rig.vx = 0
})

canvas.addEventListener('pointermove', (e) => {
  const now = performance.now()
  const dxScreen = e.clientX - lastMove.x
  lastMove = { x: e.clientX, y: e.clientY, t: now }
  rig.px = (e.clientX / innerWidth) * 2 - 1
  rig.py = (e.clientY / innerHeight) * 2 - 1

  if (down) {
    const dx = e.clientX - down.x
    if (Math.abs(dx) > 6 || Math.abs(e.clientY - down.y) > 6) down.moved = true
    if (down.moved) {
      canvas.classList.add('is-dragging')
      if (selected) {
        if (e.pointerType === 'mouse') selected.spinVel += (e.clientX - down.lastX) * 0.012
        else selected.spinVel += (e.clientX - down.lastX) * 0.004
      } else {
        const wpp = worldPerPixel()
        rig.tx = clamp(down.startX - dx * wpp * 1.15, sceneMinX, sceneMaxX)
        const dt = Math.max(1, now - down.lastT)
        rig.vx = -((e.clientX - down.lastX) * wpp * 1.15) / dt * 1000
      }
      down.lastX = e.clientX
      down.lastT = now
    }
  }

  if (selected) return
  const hit = pickAt(e.clientX, e.clientY)
  const it = hit ? hit.item : null
  if (it !== hovered) {
    hovered = it
    canvas.classList.toggle('is-hover', !!it && !down)
  }
  if (tip) {
    if (it && !down && e.pointerType === 'mouse') {
      const p = it.data.pieces
      tip.hidden = false
      tip.textContent = `${it.collection.type === 'rail' ? 'Look' : 'Piece'} ${pad(it.index + 1)} · ${p[0].name}${p.length > 1 ? ` +${p.length - 1}` : ''}`
      tip.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 14}px)`
    } else tip.hidden = true
  }
  // brushing a hand through the rail
  if (it && it.kind === 'garment') {
    const push = clamp(dxScreen, -40, 40)
    it.vel.z += -push * 0.035
    it.vel.y += push * 0.03
    it.vel.x += Math.abs(push) * 0.008
  }
})

function endPointer(e) {
  if (!down) return
  const wasClick = !down.moved && performance.now() - down.t < 500
  canvas.classList.remove('is-dragging')
  if (!selected && down.moved) {
    rig.tx = clamp(rig.tx + clamp(rig.vx, -12, 12) * 0.22, sceneMinX, sceneMaxX)
    scheduleSnap(60)
  }
  // a quick horizontal swipe on a focused piece moves to the next one
  if (selected && down.moved && e.pointerType !== 'mouse') {
    const dx = e.clientX - down.x
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(e.clientY - down.y)) step(dx < 0 ? 1 : -1)
  }
  down = null
  if (wasClick) {
    const hit = pickAt(e.clientX, e.clientY)
    if (selected) {
      if (!hit || hit.item !== selected) closeDetail()
    } else if (hit) {
      openDetail(hit.item)
    }
  }
}
canvas.addEventListener('pointerup', endPointer)
canvas.addEventListener('pointercancel', () => { down = null; canvas.classList.remove('is-dragging') })
canvas.addEventListener('pointerleave', () => { hovered = null; canvas.classList.remove('is-hover'); if (tip) tip.hidden = true })
const tip = $('sr-tip')

addEventListener('wheel', (e) => {
  if (selected) return
  e.preventDefault()
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
  rig.tx = clamp(rig.tx + d * 0.0032, sceneMinX, sceneMaxX)
  scheduleSnap(220)
}, { passive: false })

/* ---------- snapping, stepping ---------- */
let snapTimer = 0
function scheduleSnap(ms) {
  clearTimeout(snapTimer)
  if (rig.overview) return
  snapTimer = setTimeout(() => {
    if (down || selected || rig.overview) return
    let best = null, bd = Infinity
    for (const it of items) { const d = Math.abs(it.homePos.x - rig.tx); if (d < bd) { bd = d; best = it } }
    if (best && bd < 0.75) rig.tx = clamp(best.homePos.x, sceneMinX, sceneMaxX)
  }, ms)
}
// move to the previous/next piece; in the detail view, open it
function step(dir) {
  if (selected) {
    const i = items.indexOf(selected)
    const next = items[(i + dir + items.length) % items.length]
    closeDetail(true)
    openDetail(next)
    return
  }
  rig.overview = false
  const sorted = [...items].sort((a, b) => a.homePos.x - b.homePos.x)
  const cur = rig.tx
  const next = dir > 0 ? sorted.find((it) => it.homePos.x > cur + 0.1) : [...sorted].reverse().find((it) => it.homePos.x < cur - 0.1)
  rig.tx = clamp(next ? next.homePos.x : dir > 0 ? sceneMaxX : sceneMinX, sceneMinX, sceneMaxX)
}

addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && selected) return closeDetail()
  if (selected) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') step(e.key === 'ArrowRight' ? 1 : -1)
    return
  }
  if (e.key === 'ArrowRight') step(1)
  if (e.key === 'ArrowLeft') step(-1)
  if (e.key === 'Enter') {
    const near = nearestItem()
    if (near) openDetail(near)
  }
})

function nearestItem() {
  let best = null, bd = Infinity
  for (const it of items) {
    const d = Math.abs(it.homePos.x - rig.x)
    if (d < bd) { bd = d; best = it }
  }
  return best
}

/* =========================================================
   Detail view
   ========================================================= */
const panel = $('sr-panel')
const closeBtn = $('sr-close')

function openDetail(it) {
  if (selected === it) return
  if (selected) closeDetail(true)
  selected = it
  rig.overview = false
  rig.tx = clamp(it.homePos.x, sceneMinX, sceneMaxX)
  it.focusTarget = 1
  it.spin = 0
  it.spinVel = 0.6
  hovered = null
  canvas.classList.remove('is-hover')
  document.body.classList.add('is-detail')
  renderPanel(it)
  panel.hidden = false
  closeBtn.hidden = false
  history.replaceState(null, '', '#' + it.data.id)
  updateTabs()
}

function closeDetail(silent) {
  if (!selected) return
  selected.focusTarget = 0
  selected = null
  document.body.classList.remove('is-detail')
  panel.hidden = true
  closeBtn.hidden = true
  if (!silent) history.replaceState(null, '', location.pathname + location.search)
}
closeBtn.addEventListener('click', () => closeDetail())

function renderPanel(it) {
  const col = it.collection
  const n = col.items.length
  $('sr-panel-kicker').textContent = `${col.title.split('/')[0].trim()} / ${col.type === 'rail' ? 'Look' : 'Piece'} ${pad(it.index + 1)} of ${pad(n)}`
  $('sr-panel-title').textContent = col.label
  const ul = $('sr-pieces')
  ul.replaceChildren()
  for (const piece of it.data.pieces) {
    const li = document.createElement('li')
    li.className = 'sr-piece'
    const name = document.createElement('span'); name.className = 'sr-piece-name'; name.textContent = piece.name
    const price = document.createElement('span'); price.className = 'sr-piece-price'; price.textContent = piece.price
    li.append(name, price)
    if (piece.desc) {
      const desc = document.createElement('span'); desc.className = 'sr-piece-desc'; desc.textContent = piece.desc
      li.append(desc)
    }
    const btn = document.createElement('button')
    btn.type = 'button'; btn.className = 'sr-order'; btn.textContent = 'Order now'
    btn.addEventListener('click', () => order(piece))
    li.append(btn)
    ul.append(li)
  }
}

function order(piece) {
  let message = `Ciao! Vorrei ordinare questo prodotto:\n\n*Prodotto:* ${piece.name}`
  if (piece.price) message += `\n*Prezzo:* ${piece.price}`
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer')
  const t = document.createElement('div')
  t.className = 'toast'
  t.textContent = 'Reindirizzamento a WhatsApp...'
  document.body.append(t)
  setTimeout(() => t.remove(), 3500)
}

// where a focused piece should float, in front of the camera
const _v = new THREE.Vector3(), _dir = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler()
function focusPose(it, outPos, outQuat) {
  const small = isSmall()
  const tanH = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
  const fill = small ? 0.34 : 0.6
  let d = it.height / fill / (2 * tanH)
  // never push it back behind the rail: bring it closer and shrink it instead
  const dMax = Math.max(1.2, camera.position.z - 1.3)
  it.focusScale = 1
  if (d > dMax) { it.focusScale = dMax / d; d = dMax }
  const ndcX = small ? 0 : -0.34
  const ndcY = small ? 0.3 : 0.02
  _v.set(ndcX, ndcY, 0.5).unproject(camera)
  _dir.copy(_v).sub(camera.position).normalize()
  outPos.copy(camera.position).addScaledVector(_dir, d)
  outQuat.copy(camera.quaternion)
  // put the garment's centre (not the hook) on that point
  _v.set(0, -it.centerLocalY * it.focusScale, 0).applyQuaternion(outQuat)
  outPos.add(_v)
}

/* =========================================================
   Tabs / HUD
   ========================================================= */
const tabsEl = $('sr-tabs')
const tabs = []
function buildTabs() {
  for (const col of COLLECTIONS) {
    const b = document.createElement('button')
    b.type = 'button'; b.className = 'sr-tab'; b.textContent = col.label
    b.addEventListener('click', () => {
      closeDetail()
      rig.overview = false
      rig.tx = clamp(col._center, sceneMinX, sceneMaxX)
      updateTabs()
    })
    tabsEl.append(b)
    tabs.push({ b, col })
  }
  const all = document.createElement('button')
  all.type = 'button'; all.className = 'sr-tab'; all.textContent = 'All pieces'
  all.addEventListener('click', () => {
    closeDetail()
    rig.overview = !rig.overview
    rig.tx = (sceneMinX + sceneMaxX) / 2
    updateTabs()
  })
  tabsEl.append(all)
  tabs.push({ b: all, col: null })
}

let lastMeta = ''
function updateTabs() {
  let current = null
  if (!rig.overview) {
    let bd = Infinity
    for (const col of COLLECTIONS) {
      const d = rig.tx < col._x0 ? col._x0 - rig.tx : rig.tx > col._x1 ? rig.tx - col._x1 : 0
      if (d < bd) { bd = d; current = col }
    }
  }
  for (const t of tabs) t.b.setAttribute('aria-pressed', String(t.col ? t.col === current && !rig.overview : rig.overview))

  const near = nearestItem()
  let meta = 'Atelier / Showroom'
  if (rig.overview) meta = `Atelier / ${items.length} pieces`
  else if (near && Math.abs(near.homePos.x - rig.x) < 0.7) {
    meta = `${near.collection.label} / ${near.collection.type === 'rail' ? 'Look' : 'Piece'} ${pad(near.index + 1)}`
  }
  if (meta !== lastMeta) { $('sr-meta').textContent = meta; lastMeta = meta }
}

/* =========================================================
   Position track + arrows
   ========================================================= */
const trackEl = $('sr-track')
const trackNow = $('sr-track-now')
const ticks = []
const frac = (x) => (sceneMaxX - sceneMinX > 0 ? (x - sceneMinX) / (sceneMaxX - sceneMinX) : 0)
function buildTrack() {
  for (const it of items) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'sr-tick'
    const name = `${it.collection.type === 'rail' ? 'Look' : 'Piece'} ${pad(it.index + 1)} · ${it.data.pieces[0].name}`
    b.setAttribute('aria-label', name)
    b.innerHTML = `<span class="sr-tick-label"></span>`
    b.firstChild.textContent = name
    b.style.left = (frac(it.homePos.x) * 100).toFixed(2) + '%'
    b.addEventListener('click', () => {
      if (selected) { closeDetail(true); openDetail(it); return }
      rig.overview = false
      rig.tx = clamp(it.homePos.x, sceneMinX, sceneMaxX)
    })
    trackEl.append(b)
    ticks.push({ b, it })
  }
}
let nearTick = null
function updateTrack() {
  if (!trackNow) return
  trackNow.style.left = (clamp(frac(rig.x), 0, 1) * 100).toFixed(2) + '%'
  const near = nearestItem()
  const n = near && Math.abs(near.homePos.x - rig.x) < 0.45 ? near : null
  if (n !== nearTick) {
    nearTick = n
    for (const t of ticks) t.b.classList.toggle('is-near', t.it === n)
  }
}
$('sr-prev').addEventListener('click', () => step(-1))
$('sr-next').addEventListener('click', () => step(1))
$('sr-panel-prev').addEventListener('click', () => step(-1))
$('sr-panel-next').addEventListener('click', () => step(1))

/* =========================================================
   Loop
   ========================================================= */
const clock = new THREE.Clock()
const govern = makeGovernor(composer, LOW ? 1.5 : 1.75)
let focusAmt = 0
let breezeT = 0
const _p = new THREE.Vector3(), _fq = new THREE.Quaternion(), _spinQ = new THREE.Quaternion()

function tick() {
  const rawDt = clock.getDelta()
  govern(rawDt)
  const dt = Math.min(rawDt, 1 / 20)
  breezeT += dt

  // ---- camera ----
  focusAmt = damp(focusAmt, selected ? 1 : 0, 3, dt)
  if (!down && !selected) {
    // settle toward the nearest piece when idle, like a gentle detent
    rig.vx *= Math.exp(-dt * 4)
  }
  rig.x = damp(rig.x, rig.tx, selected ? 3.2 : 5, dt)
  const wantZ = rig.overview ? overviewZ() : baseCamZ() * (selected ? 1.0 : 1)
  rig.tz = wantZ
  rig.z = damp(rig.z, rig.tz, 2.4, dt)
  const par = selected || isTouch ? 0 : 1
  const yaw = rig.overview ? 0 : (isSmall() ? 0.25 : 0.55) * (1 - focusAmt)
  const sway = reduceMotion ? 0 : Math.sin(breezeT * 0.45) * 0.012 // a breath of handheld camera
  camera.position.set(rig.x - yaw + rig.px * 0.12 * par + sway, CAM_Y - rig.py * 0.06 * par + (rig.overview ? 0.15 : 0) + sway * 0.5, rig.z)
  camera.lookAt(rig.x + yaw * 0.35 + rig.px * 0.05 * par, LOOK_Y, WALL_Z)
  camera.updateMatrixWorld()

  scene.fog.near = rig.z + 2
  scene.fog.far = rig.z + 12

  key.position.set(rig.x + 1.2, 4.2, 3.2)
  key.target.position.set(rig.x, 1.0, WALL_Z)

  // ---- focus dimming ----
  let anyFocus = 0
  for (const it of items) anyFocus = Math.max(anyFocus, it.focus)
  hemi.intensity = 0.16 * (1 - anyFocus * 0.5)
  key.intensity = 0.75 * (1 - anyFocus * 0.6)
  for (const it of items) it.spot.intensity = (it.kind === 'garment' ? (LOW ? 30 : 34) : (LOW ? 14 : 16)) * (1 - anyFocus * 0.65)
  focusLight.intensity = anyFocus * 18
  focusLight.position.copy(camera.position).add(_v.set(-0.8, 1.2, 0.4))
  focusLight.target.position.copy(camera.position).add(_v.set(0, -0.2, -2.5))

  // ---- pieces ----
  for (const it of items) {
    // pendulum: x = fore/aft, z = sideways, y = twist
    if (it.kind === 'garment') stepSwing(it, dt, breezeT, it.focus)

    // focus animation
    const target = it.focusTarget
    const speed = target > it.focus ? 1.25 : 1.6
    it.focus = clamp(it.focus + Math.sign(target - it.focus) * dt * speed, 0, 1)
    if (Math.abs(target - it.focus) < 0.002) it.focus = target

    if (it.focus > 0) {
      const t = easeInOut(it.focus)
      focusPose(it, _p, _fq)
      // lift off the rail first, then glide forward
      const lift = Math.sin(Math.min(1, it.focus * 1.6) * Math.PI) * 0.14
      it.root.position.lerpVectors(it.homePos, _p, t)
      it.root.scale.setScalar(1 + (it.focusScale - 1) * t)
      it.root.position.y += lift * (1 - t)

      // turntable feel (spring back to front)
      it.spinVel += (-6 * it.spin - 2.2 * it.spinVel) * dt
      if (!reduceMotion && it === selected) it.spinVel += Math.sin(breezeT * 0.6) * 0.06 * dt
      it.spin = clamp(it.spin + it.spinVel * dt, -0.75, 0.75)
      _spinQ.setFromAxisAngle(_v.set(0, 1, 0), it.spin * t)
      it.root.quaternion.copy(it.homeQuat).slerp(_fq, t).multiply(_spinQ)
      // when coming out from the wall, hover in front of other pieces
      it.root.renderOrder = 1
    } else {
      it.root.position.copy(it.homePos)
      it.root.quaternion.copy(it.homeQuat)
      it.root.scale.setScalar(1)
    }
  }

  updateTabs()
  updateTrack()

  if (composer) composer.render()
  else renderer.render(scene, camera)
}

function loop() {
  if (!document.hidden) tick()
  requestAnimationFrame(loop)
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight, false)
  if (composer) composer.setSize(innerWidth, innerHeight)
})

/* =========================================================
   Boot
   ========================================================= */
async function boot() {
  const fill = $('sr-loader-fill')
  const sources = COLLECTIONS.flatMap((c) => c.items.map((it) => it.hanger || it.img))
  let done = 0
  const step = () => { done++; fill.style.width = `${Math.round((done / (sources.length + 1)) * 100)}%` }

  const fontReady = document.fonts ? document.fonts.load('220px ConegaSite').catch(() => {}) : Promise.resolve()
  const concrete = prepareConcrete()
  const imgs = await Promise.all(sources.map((s) => loadImage(s).then((im) => { step(); return im })))
  await fontReady
  await concrete
  step()

  // ---- lay out the floor plan ----
  const SIGN_X = -2.1
  let x = 0
  let k = 0
  sectionStarts = []
  for (const col of COLLECTIONS) {
    col._x0 = x
    if (col.type === 'rail') {
      const x0 = x
      col.items.forEach((data, i) => {
        buildGarment(imgs[k++], data, x, col, i)
        if (i < col.items.length - 1) x += SPACING
      })
      buildRail(x0 - 0.55, x + 0.55)
      col._x1 = x
      const label = textPlane(col.title.toUpperCase(), { height: 0.05 })
      label.position.set(x0 - 0.5, RAIL_Y + 0.16, WALL_Z + 0.005)
      scene.add(label)
      x += 1.9
    } else {
      const x0 = x
      col.items.forEach((data, i) => {
        buildLightbox(imgs[k++], data, x, col, i)
        if (i < col.items.length - 1) x += 1.25
      })
      col._x1 = x
      const label = textPlane(col.title.toUpperCase(), { height: 0.05 })
      label.position.set(x0 - 0.45, RAIL_Y + 0.16, WALL_Z + 0.005)
      scene.add(label)
      x += 1.9
    }
    col._center = (col._x0 + col._x1) / 2
    sectionStarts.push(col._x0)
  }
  const lastX = x - 1.9
  sceneMinX = SIGN_X
  sceneMaxX = lastX
  railStartX = 0; railEndX = lastX

  buildRoom(lastX - SIGN_X + 6)
  buildSign(SIGN_X)
  // tiny plate at the end of the room
  const endNote = textPlane('CLICK OR DRAG A PIECE FORWARD', { height: 0.04 })
  endNote.position.set(lastX + 0.9, 0.5, WALL_Z + 0.005)
  scene.add(endNote)

  buildTabs()
  buildTrack()

  // deep link: showroom.html#look-03
  const hash = decodeURIComponent(location.hash.slice(1))
  const linked = items.find((it) => it.data.id === hash)

  // ?c=<collection id>: arrive in front of that collection (from the atelier room)
  const wanted = COLLECTIONS.find((c) => c.id === new URLSearchParams(location.search).get('c'))
  rig.tx = linked ? linked.homePos.x : wanted ? clamp(wanted._x0, sceneMinX, sceneMaxX) : 0
  // arriving from the room or a shared link: pick up right in front of it, as if the flight continued
  const arriving = !!(linked || wanted)
  rig.x = arriving ? rig.tx - 0.5 : SIGN_X
  rig.z = baseCamZ() + (arriving ? 1.2 : 2.2)
  if (reduceMotion) { rig.x = rig.tx; rig.z = baseCamZ() }

  performance.mark('w3d-built')
  renderer.compile(scene, camera)
  requestAnimationFrame(loop)
  setTimeout(() => $('sr-loader').classList.add('is-done'), arriving ? 60 : 250)
  if (linked) setTimeout(() => openDetail(linked), 700)

  if (isTouch) $('sr-hint').textContent = 'Swipe to walk · tap a piece'
}

boot().catch((err) => {
  console.error(err)
  $('sr-fallback').hidden = false
  $('sr-loader').classList.add('is-done')
})
