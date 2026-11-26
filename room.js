import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { COLLECTIONS } from './showroom-data.js'
import {
  initKit, steel, blackMetal, clamp, damp, easeInOut, loadImage, canvasTexture, normalFromCanvas,
  setSeed, rnd, textPlane, makeHangingGarment, loadRaw, stepSwing, prepareConcrete, concreteTextures, makeGovernor,
} from './wehea3d.js'

/* =========================================================
   Wehea — the atelier room (home)
   A concrete corridor: the rail of looks on the left, light-boxes and the
   film on the right, the red neon at the back, WEHEA raked into gravel.
   ========================================================= */

const $ = (id) => document.getElementById(id)
const canvas = $('room-canvas')
const stage = $('room')
const isTouch = matchMedia('(pointer: coarse)').matches
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const LOW = isTouch || (navigator.hardwareConcurrency || 8) <= 4

// ---------- room dimensions (metres) ----------
const HALF_W = 2.3       // walls at x = ±2.3
const BACK_Z = -4.7
const FRONT_Z = 3.4
const H = 3.4
const RAIL_X = -1.88
const RAIL_Y = 2.06
const PIT = { x0: -1.35, x1: 1.35, z0: -2.9, z1: 0.3 }

// ---------- renderer ----------
let renderer
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
} catch (e) {
  stage.classList.add('is-fallback')
  throw e
}
// retina screens would render 4x the pixels: cap the resolution, the film grain hides the difference
renderer.setPixelRatio(Math.min(devicePixelRatio, LOW ? 1 : 1.25))
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.0
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.shadowMap.autoUpdate = false // refreshed every other frame in tick()

const scene = new THREE.Scene()
const BG = new THREE.Color(0x000000)
scene.background = BG
scene.fog = new THREE.Fog(BG, 9, 17)

const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 60)
const pmrem = new THREE.PMREMGenerator(renderer)
const envTex = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture
initKit({ renderer, envTex, LOW, reduceMotion })

let composer = null
// Safari (Mac and iPhone) renders the bloom chain's half-float, multisampled buffers as a black frame:
// there we draw the scene directly; the neon keeps the glow painted into its texture.
const isSafari = /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent)
const gl2 = renderer.capabilities.isWebGL2
const floatOK = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')
if (!LOW && !isSafari && gl2 && floatOK) {
  const rt = new THREE.WebGLRenderTarget(2, 2, { samples: 2, type: THREE.HalfFloatType })
  composer = new EffectComposer(renderer, rt)
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(2, 2), 0.7, 0.6, 1.6))
  composer.addPass(new OutputPass())
}

function resize() {
  const w = stage.clientWidth, h = window.innerHeight
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.fov = camera.aspect < 0.8 ? 68 : camera.aspect < 1.2 ? 52 : 40
  camera.updateProjectionMatrix()
  // portrait: step back so both walls fit, like a cut-away of the room
  const a = camera.aspect
  cam.basePos.set(0, a < 0.8 ? 1.9 : 1.8, a < 0.8 ? 4.4 + (0.8 - a) * 8 : a < 1.2 ? 5.4 : 4.6)
  if (composer) composer.setSize(w, h)
}
addEventListener('resize', resize)

/* =========================================================
   Surfaces
   ========================================================= */
let surfaceN = 0
function concreteMat({ repeat = [1, 1], color = 0xa39b91, roughness = 1, normal = 0.9, env = 0 } = {}) {
  // every surface gets the same concrete, shifted, so no two walls repeat the same pattern
  surfaceN++
  const t = concreteTextures(repeat, [surfaceN * 0.37 % 1, surfaceN * 0.61 % 1])
  return new THREE.MeshStandardMaterial({
    map: t.map, normalMap: normal ? t.nrm : null, normalScale: new THREE.Vector2(normal, normal),
    roughnessMap: roughness === 1 ? t.rough : null, roughness, color,
    envMap: env ? envTex : null, envMapIntensity: env,
  })
}

function buildShell() {
  const depth = FRONT_Z - BACK_Z
  const wallMat = concreteMat({ repeat: [depth / 2.2, H / 2.2], normal: 0.4 })
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(depth, H), wallMat)
    wall.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2
    wall.position.set(side * HALF_W, H / 2, (FRONT_Z + BACK_Z) / 2)
    wall.receiveShadow = true
    scene.add(wall)
  }
  const backMat = concreteMat({ repeat: [HALF_W * 2 / 2.2, H / 2.2], normal: 0.4 })
  const back = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2, H), backMat)
  back.position.set(0, H / 2, BACK_Z)
  back.receiveShadow = true
  scene.add(back)

  const floorMat = concreteMat({ repeat: [HALF_W * 2 / 3, depth / 3], color: 0x403b37, roughness: 0.42, normal: 0.3, env: 0.14 })
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2, depth), floorMat)
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, 0, (FRONT_Z + BACK_Z) / 2)
  floor.receiveShadow = true
  scene.add(floor)

  const ceilMat = concreteMat({ repeat: [HALF_W * 2 / 2.2, depth / 2.2], color: 0x26231f, roughness: 0.95, normal: 0 })
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2, depth), ceilMat)
  ceil.rotation.x = Math.PI / 2
  ceil.position.set(0, H, (FRONT_Z + BACK_Z) / 2)
  scene.add(ceil)

  // shadow gaps where walls meet floor and ceiling
  const gapMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55 })
  for (const side of [-1, 1]) {
    for (const y of [0.015, H - 0.015]) {
      const g = new THREE.Mesh(new THREE.PlaneGeometry(depth, 0.03), gapMat)
      g.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2
      g.position.set(side * (HALF_W - 0.002), y, (FRONT_Z + BACK_Z) / 2)
      scene.add(g)
    }
  }
}

/* ---------- the gravel pit with WEHEA raked in ---------- */
function buildPit() {
  const w = PIT.x1 - PIT.x0, d = PIT.z1 - PIT.z0
  const CW = LOW ? 1024 : 2048
  const CH = Math.round(CW * (d / w))
  const color = document.createElement('canvas')
  color.width = CW; color.height = CH
  const g = color.getContext('2d')
  g.fillStyle = '#5d5750'
  g.fillRect(0, 0, CW, CH)
  setSeed(3)
  const stones = LOW ? 26000 : 70000
  const s = CW / 2048
  for (let i = 0; i < stones; i++) {
    const x = rnd() * CW, y = rnd() * CH
    const r = (1.2 + rnd() * rnd() * 5.5) * s
    const v = 85 + rnd() * 110
    g.fillStyle = `rgb(${v + 6},${v + 3},${v})`
    g.beginPath(); g.ellipse(x, y, r, r * (0.6 + rnd() * 0.4), rnd() * Math.PI, 0, Math.PI * 2); g.fill()
    if (r > 2.4 * s) {
      g.fillStyle = 'rgba(255,248,236,0.18)'
      g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, Math.PI * 2); g.fill()
    }
  }
  // height field: stones + the carved letters
  const height = document.createElement('canvas')
  height.width = CW; height.height = CH
  const hg = height.getContext('2d')
  hg.drawImage(color, 0, 0)

  const fontPx = Math.round(CW * 0.27)
  const font = `${fontPx}px ConegaSite, 'Arial Black', sans-serif`
  const ty = CH * 0.52
  // carved: letters sit lower (dark in the height map) with soft walls
  hg.save()
  hg.filter = `blur(${Math.round(10 * s)}px)`
  hg.font = font; hg.textAlign = 'center'; hg.textBaseline = 'middle'
  hg.fillStyle = 'rgba(0,0,0,0.92)'
  hg.fillText('WEHEA', CW / 2, ty)
  hg.restore()
  // packed, smoother sand at the bottom of the letters
  g.save()
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.filter = `blur(${Math.round(3 * s)}px)`
  g.fillStyle = 'rgba(22,20,18,0.72)'
  g.fillText('WEHEA', CW / 2, ty)
  g.restore()
  // rake lines around the letters
  g.strokeStyle = 'rgba(0,0,0,0.18)'
  g.lineWidth = 3 * s
  for (let y = 40 * s; y < CH; y += 34 * s) {
    g.beginPath(); g.moveTo(0, y)
    for (let x = 0; x <= CW; x += 40 * s) g.lineTo(x, y + Math.sin(x * 0.004 + y) * 3 * s)
    g.stroke()
  }

  const map = canvasTexture(color)
  const normalMap = canvasTexture(normalFromCanvas(height, CW / 2, CH / 2, 6), { srgb: false })
  const pit = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(2.2, 2.2), roughness: 0.95, color: 0xd8d0c6 })
  )
  pit.rotation.x = -Math.PI / 2
  pit.position.set((PIT.x0 + PIT.x1) / 2, 0.012, (PIT.z0 + PIT.z1) / 2)
  pit.receiveShadow = true
  scene.add(pit)

  // low concrete curb around it
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x4d4843, roughness: 0.8 })
  const t = 0.07, hgt = 0.05
  for (const [bw, bd, px, pz] of [
    [w + t * 2, t, (PIT.x0 + PIT.x1) / 2, PIT.z0 - t / 2],
    [w + t * 2, t, (PIT.x0 + PIT.x1) / 2, PIT.z1 + t / 2],
    [t, d, PIT.x0 - t / 2, (PIT.z0 + PIT.z1) / 2],
    [t, d, PIT.x1 + t / 2, (PIT.z0 + PIT.z1) / 2],
  ]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(bw, hgt, bd), curbMat)
    c.position.set(px, hgt / 2, pz)
    c.receiveShadow = true; c.castShadow = true
    scene.add(c)
  }
}

/* ---------- back wall: the red neon box ---------- */
let neonMats = []
// the real WE logo, lit as a red neon sign
function logoNeon(img, width) {
  const pad = 70
  const cv = document.createElement('canvas')
  cv.width = img.naturalWidth + pad * 2
  cv.height = img.naturalHeight + pad * 2
  const g = cv.getContext('2d')
  // tinted copy of the logo: chrome highlights turn hot pink-white, shadows deep red
  const t = document.createElement('canvas')
  t.width = img.naturalWidth; t.height = img.naturalHeight
  const tg = t.getContext('2d')
  tg.drawImage(img, 0, 0)
  tg.globalCompositeOperation = 'multiply'
  tg.fillStyle = 'rgb(255,92,84)'
  tg.fillRect(0, 0, t.width, t.height)
  tg.globalCompositeOperation = 'destination-in'
  tg.drawImage(img, 0, 0)
  // glow halo from the silhouette, then the logo on top
  g.shadowColor = 'rgba(255,40,30,1)'
  for (const blur of [60, 28, 10]) { g.shadowBlur = blur; g.drawImage(t, pad, pad) }
  g.shadowBlur = 0
  g.drawImage(t, pad, pad)
  const tex = canvasTexture(cv)
  const h = width * (cv.height / cv.width)
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })
  )
  mesh.material.color.setRGB(2.2, 1.6, 1.6)
  return mesh
}

let logoImg = null
function buildNeon() {
  const z = BACK_Z
  const panel = new THREE.Mesh(new THREE.BoxGeometry(2.7, 2.6, 0.3), concreteMat({ color: 0xa9a197 }))
  panel.position.set(0, 1.55, z + 0.15)
  panel.receiveShadow = true
  scene.add(panel)

  const group = new THREE.Group()
  const word = logoNeon(logoImg, 1.5)
  group.add(word)
  const fw = 1.86, fh = 1.42, tt = 0.014
  const neon = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.1, 0.08), toneMapped: false })
  for (const [w, h, px, py] of [[fw, tt, 0, fh / 2], [fw, tt, 0, -fh / 2], [tt, fh, fw / 2, 0], [tt, fh, -fw / 2, 0]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, tt), neon)
    bar.position.set(px, py, 0)
    group.add(bar)
  }
  group.position.set(0, 1.6, z + 0.32)
  scene.add(group)
  neonMats = [word.material, neon]

  const red = new THREE.PointLight(0xff2418, 3.2, 4.5, 2)
  red.position.set(0, 1.6, z + 0.9)
  scene.add(red)
  lights.neon = red
  zones.push({ id: 'neon', label: 'All pieces', href: 'showroom.html', box: new THREE.Box3(new THREE.Vector3(-1.2, 0.6, z), new THREE.Vector3(1.2, 2.6, z + 0.6)), lights: [red], base: [3.2] })
}

/* ---------- ceiling track lights ---------- */
const lights = {}
function fixture(pos, target) {
  const g = new THREE.Group()
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.16, 18), blackMetal)
  can.rotation.x = Math.PI / 2
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.042, 18), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 1.6), toneMapped: false }))
  lens.position.z = 0.081
  g.add(can, lens)
  g.position.copy(pos)
  g.lookAt(target)
  scene.add(g)
}
function buildTracks() {
  for (const x of [-1.05, 1.05]) {
    const track = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, FRONT_Z - BACK_Z - 1), blackMetal)
    track.position.set(x, H - 0.02, (FRONT_Z + BACK_Z) / 2 - 0.3)
    scene.add(track)
  }
}
/* ---------- a soft, visible cone of light (fake volumetric) ---------- */
const beams = []
const BEAM_VERT = `
  uniform float uLen;
  varying float vAlong;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    vAlong = clamp(-position.y / uLen, 0.0, 1.0);   // 0 at the lamp, 1 at the far end
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`
const BEAM_FRAG = `
  uniform vec3 uColor;
  uniform float uStrength;
  varying float vAlong;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    // brightest through the middle of the cone, soft at its edges
    float core = pow(abs(dot(vN, vView)), 2.2);
    // strong near the lamp, fading out before it reaches the wall
    float along = smoothstep(0.0, 0.06, vAlong) * pow(1.0 - vAlong, 1.6);
    gl_FragColor = vec4(uColor * core * along * uStrength, 1.0);
  }`
function beam(pos, target, angle, color) {
  const dir = new THREE.Vector3().subVectors(target, pos)
  const len = dir.length() * 0.94
  const radius = Math.tan(angle) * len * 0.9
  const geo = new THREE.ConeGeometry(radius, len, 40, 1, true)
  geo.translate(0, -len / 2, 0) // apex at the lamp
  geo.rotateY(Math.PI)          // put the seam away from the camera
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: 0 }, uLen: { value: len } },
    vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  })
  const m = new THREE.Mesh(geo, mat)
  m.position.copy(pos)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize())
  m.renderOrder = 3
  scene.add(m)
  return m
}

function spot(pos, target, { intensity = 30, angle = 0.42, penumbra = 0.7, color = 0xffd9b0, shadow = false } = {}) {
  const s = new THREE.SpotLight(color, intensity, 9, angle, penumbra, 2)
  s.position.copy(pos)
  s.target.position.copy(target)
  if (shadow && !LOW) {
    s.castShadow = true
    s.shadow.mapSize.set(1024, 1024)
    s.shadow.bias = -0.0008
    s.shadow.normalBias = 0.02
    s.shadow.camera.near = 0.3
    s.shadow.camera.far = 8
  }
  scene.add(s, s.target)
  fixture(pos, target)
  beams.push({ mesh: beam(pos, target, angle, color), light: s })
  return s
}

/* =========================================================
   Left wall: the rail of looks
   ========================================================= */
const garments = []
const boxes = []
const zones = []
// the two walls you can step up to: camera faces the wall, slides along it
const WALLS = {
  rail: { side: -1, x: RAIL_X, zMin: -3.25, zMax: 1.55, right: -1 },   // looking -x: screen-right is -z
  bolla: { side: 1, x: HALF_W, zMin: -2.95, zMax: -0.55, right: 1 },   // looking +x: screen-right is +z
}
function buildRail(imgs) {
  const col = COLLECTIONS.find((c) => c.type === 'rail')
  const n = col.items.length
  const z0 = 1.55, z1 = -3.25
  WALLS.rail.zMax = z0; WALLS.rail.zMin = z1
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, z0 - z1 + 0.5, 20), steel)
  rail.rotation.x = Math.PI / 2
  rail.position.set(RAIL_X, RAIL_Y, (z0 + z1) / 2)
  rail.castShadow = true
  scene.add(rail)
  for (const z of [z0 + 0.18, (z0 + z1) / 2, z1 - 0.18]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, HALF_W + RAIL_X, 12), steel)
    arm.rotation.z = Math.PI / 2
    arm.position.set((RAIL_X - HALF_W) / 2, RAIL_Y, z)
    scene.add(arm)
  }

  col.items.forEach((data, i) => {
    const z = z0 - (i / (n - 1)) * (z0 - z1)
    const { root, swing, mesh, cloth, alpha } = makeHangingGarment(imgs[data.img], data, { garmentH: 0.95 })
    root.position.set(RAIL_X, RAIL_Y, z)
    root.rotation.y = Math.PI / 2 // face the corridor
    scene.add(root)
    const it = {
      kind: 'garment', wall: 'rail', col, index: i, z, root, swing, mesh, cloth, alpha, data,
      ang: new THREE.Vector3(), vel: new THREE.Vector3(), phase: rnd() * 10,
      homePos: root.position.clone(), homeQuat: root.quaternion.clone(), height: 0.95, centerLocalY: -0.17 - 0.95 / 2,
      focus: 0, focusTarget: 0, spin: 0, spinVel: 0,
    }
    mesh.userData.item = it
    garments.push(it)
  })

  const ls = [1.0, -0.85, -2.7].map((z, k) => spot(
    new THREE.Vector3(-1.05, H - 0.1, z + 0.6), new THREE.Vector3(-2.15, 1.25, z),
    { intensity: LOW ? 34 : 38, angle: 0.5, shadow: k === 1 }
  ))
  zones.push({
    id: col.id, label: col.label, href: `showroom.html?c=${col.id}`,
    box: new THREE.Box3(new THREE.Vector3(-HALF_W, 0.5, z1 - 0.4), new THREE.Vector3(-1.35, 2.35, z0 + 0.4)),
    lights: ls, base: ls.map((l) => l.intensity), focus: new THREE.Vector3(-0.2, 1.45, (z0 + z1) / 2 + 0.6), look: new THREE.Vector3(-2.2, 1.35, (z0 + z1) / 2 - 0.4),
  })
}

/* =========================================================
   Right wall: light-boxes and the film
   ========================================================= */
let video = null, filmCanvas = null, filmTex = null, filmT = 0
function buildRight(imgs) {
  const col = COLLECTIONS.find((c) => c.type === 'wall')
  const x = HALF_W - 0.035
  const zs = [-2.95, -1.75, -0.55] // piece 01 on the left as you face the wall
  col.items.forEach((data, i) => {
    const img = imgs[data.img]
    const [x0, y0, x1, y1] = data.box
    const cv = document.createElement('canvas')
    cv.height = LOW ? 560 : 800; cv.width = Math.round(cv.height * ((x1 - x0) / (y1 - y0)))
    cv.getContext('2d').drawImage(img, x0, y0, x1 - x0, y1 - y0, 0, 0, cv.width, cv.height)
    const tex = canvasTexture(cv)
    const BW = 0.82, BH = 1.02
    const g = new THREE.Group()
    const frame = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.05, BH + 0.05, 0.06), blackMetal)
    frame.castShadow = true
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xe9e1d5, emissiveIntensity: 0.55 }))
    panel.position.z = 0.031
    const a = cv.width / cv.height
    let pw = BW * 0.96, ph = pw / a
    if (ph > BH * 0.96) { ph = BH * 0.96; pw = ph * a }
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.6, alphaTest: 0.4 }))
    photo.position.set(0, -BH / 2 + ph / 2, 0.032)
    g.add(frame, panel, photo)
    g.position.set(x, 1.45, zs[i])
    g.rotation.y = -Math.PI / 2
    scene.add(g)
    const it = { kind: 'box', wall: 'bolla', col, index: i, z: zs[i], group: g, data, focus: 0, focusTarget: 0 }
    for (const m of [frame, panel, photo]) m.userData.item = it
    boxes.push(it)
  })

  // the film, projected near the entrance (desktop only: it is a heavy file)
  const screen = new THREE.Group()
  const SW = 1.5, SH = SW * 9 / 16
  let mat
  if (!LOW) {
    video = document.createElement('video')
    Object.assign(video, { src: 'herovideo.mp4', muted: true, loop: true, playsInline: true, preload: 'none', crossOrigin: 'anonymous' })
    video.setAttribute('playsinline', '')
    // the film is 1080p: copy it into a small canvas a few times a second instead of uploading every frame
    filmCanvas = document.createElement('canvas')
    filmCanvas.width = 640; filmCanvas.height = 360
    filmTex = new THREE.CanvasTexture(filmCanvas)
    filmTex.colorSpace = THREE.SRGBColorSpace
    mat = new THREE.MeshBasicMaterial({ map: filmTex, toneMapped: false })
    mat.color.setScalar(0.85)
  } else {
    const t = canvasTexture(imgs['og-image.jpg'])
    mat = new THREE.MeshBasicMaterial({ map: t })
  }
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), mat)
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(SW + 0.04, SH + 0.04, 0.04), blackMetal)
  glass.position.z = 0.021
  screen.add(bezel, glass)
  screen.position.set(x - 0.02, 1.55, 1.35)
  screen.rotation.y = -Math.PI / 2
  scene.add(screen)
  // the title above the screen
  const title = textPlane('SFILATA BOLLA', { font: '600 64px ui-monospace, Menlo, monospace', color: 'rgba(255,70,62,1)', height: 0.13, align: 'center', glow: 14 })
  title.material.color.setRGB(2.2, 1.2, 1.2)
  title.position.set(x - 0.03, 1.55 + SH / 2 + 0.16, 1.35)
  title.rotation.y = -Math.PI / 2
  scene.add(title)
  const play = textPlane('▶  PLAY WITH SOUND', { height: 0.05, align: 'center', color: 'rgba(242,238,232,0.75)' })
  play.position.set(x - 0.03, 1.55 - SH / 2 - 0.1, 1.35)
  play.rotation.y = -Math.PI / 2
  scene.add(play)
  const glow = new THREE.PointLight(0xbfd4ff, 1.2, 2.6, 2)
  glow.position.set(x - 0.6, 1.5, 1.35)
  scene.add(glow)

  zones.push({
    id: 'film', label: 'Sfilata Bolla', box: new THREE.Box3(new THREE.Vector3(1.9, 1.0, 0.5), new THREE.Vector3(HALF_W, 2.15, 2.2)),
    lights: [glow], base: [1.2],
  })
  const ls = zs.map((z) => spot(new THREE.Vector3(1.05, H - 0.1, z + 0.5), new THREE.Vector3(2.25, 1.4, z), { intensity: LOW ? 16 : 18, angle: 0.34 }))
  zones.push({
    id: col.id, label: col.label, href: `showroom.html?c=${col.id}`,
    box: new THREE.Box3(new THREE.Vector3(1.6, 0.7, -3.6), new THREE.Vector3(HALF_W, 2.2, 0.1)),
    lights: ls, base: ls.map((l) => l.intensity), focus: new THREE.Vector3(0.3, 1.45, -1.2), look: new THREE.Vector3(2.3, 1.4, -2.0),
  })
}

/* =========================================================
   Realism: soft shadow where surfaces meet, dust in the light
   ========================================================= */
function shadeTexture() {
  const c = document.createElement('canvas')
  c.width = 4; c.height = 128
  const g = c.getContext('2d')
  const grad = g.createLinearGradient(0, 0, 0, 128)
  grad.addColorStop(0, 'rgba(0,0,0,0.62)')
  grad.addColorStop(0.35, 'rgba(0,0,0,0.22)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 4, 128)
  const t = new THREE.CanvasTexture(c)
  return t
}
function buildShade() {
  const tex = shadeTexture()
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide })
  const depth = FRONT_Z - BACK_Z, midZ = (FRONT_Z + BACK_Z) / 2
  // strip(width, height, position, rotation): the dark edge of the gradient sits on the corner
  const strip = (w, h, pos, rot) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)
    m.position.copy(pos); m.rotation.set(rot[0], rot[1], rot[2], 'YXZ')
    m.renderOrder = 2
    scene.add(m)
  }
  for (const side of [-1, 1]) {
    const x = side * (HALF_W - 0.004)
    const face = side < 0 ? Math.PI / 2 : -Math.PI / 2
    strip(depth, 0.5, new THREE.Vector3(x, 0.25, midZ), [Math.PI, face, 0])          // wall, above the floor
    strip(depth, 0.6, new THREE.Vector3(x, H - 0.3, midZ), [0, face, 0])             // wall, under the ceiling
    strip(depth, 0.55, new THREE.Vector3(side * (HALF_W - 0.275), 0.004, midZ), [-Math.PI / 2, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0]) // floor, along the wall
    strip(H, 0.5, new THREE.Vector3(side * (HALF_W - 0.25), H / 2, BACK_Z + 0.004), [0, 0, side < 0 ? Math.PI / 2 : -Math.PI / 2]) // back corners
  }
  strip(HALF_W * 2, 0.5, new THREE.Vector3(0, 0.25, BACK_Z + 0.004), [Math.PI, 0, 0])       // back wall, above the floor
  strip(HALF_W * 2, 0.55, new THREE.Vector3(0, 0.004, BACK_Z + 0.275), [-Math.PI / 2, 0, 0]) // floor, along the back wall
}

let dust = null
function buildDust() {
  const n = LOW ? 160 : 420
  const pos = new Float32Array(n * 3)
  const seedv = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (rnd() * 2 - 1) * (HALF_W - 0.2)
    pos[i * 3 + 1] = 0.2 + rnd() * (H - 0.4)
    pos[i * 3 + 2] = BACK_Z + 0.3 + rnd() * (FRONT_Z - BACK_Z - 0.6)
    seedv[i] = rnd() * 100
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const c = document.createElement('canvas')
  c.width = c.height = 32
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16)
  grad.addColorStop(0, 'rgba(255,240,220,1)')
  grad.addColorStop(1, 'rgba(255,240,220,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 32, 32)
  const mat = new THREE.PointsMaterial({
    size: 0.014, map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.38,
    depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffe2c0,
  })
  dust = new THREE.Points(geo, mat)
  dust.userData.base = pos.slice()
  dust.userData.seed = seedv
  scene.add(dust)
}
function stepDust(t) {
  if (!dust || reduceMotion) return
  const p = dust.geometry.attributes.position.array, b = dust.userData.base, sd = dust.userData.seed
  for (let i = 0; i < sd.length; i++) {
    const k = sd[i]
    p[i * 3] = b[i * 3] + Math.sin(t * 0.11 + k) * 0.18
    p[i * 3 + 1] = b[i * 3 + 1] + Math.sin(t * 0.07 + k * 1.7) * 0.25
    p[i * 3 + 2] = b[i * 3 + 2] + Math.cos(t * 0.09 + k * 0.6) * 0.18
  }
  dust.geometry.attributes.position.needsUpdate = true
}

/* =========================================================
   Lights
   ========================================================= */
const hemi = new THREE.HemisphereLight(0xe9e4dc, 0x100c0a, 0.22)
scene.add(hemi)
function buildPitLights() {
  // raking light across the gravel so the letters read
  spot(new THREE.Vector3(1.05, H - 0.1, 1.2), new THREE.Vector3(0, 0, -1.4), { intensity: LOW ? 34 : 40, angle: 0.55, penumbra: 0.9 })
  spot(new THREE.Vector3(-1.05, H - 0.1, 1.9), new THREE.Vector3(0.1, 0, -0.9), { intensity: 22, angle: 0.5, penumbra: 0.9 })
}

/* =========================================================
   Camera, scroll, pointer
   ========================================================= */
const cam = {
  pos: new THREE.Vector3(0, 1.7, 9), look: new THREE.Vector3(0, 1.45, -4),
  basePos: new THREE.Vector3(0, 1.8, 4.6), baseLook: new THREE.Vector3(0, 1.02, -4.2),
  px: 0, py: 0, scroll: 0,
}
let flying = null
resize()
let intro = reduceMotion ? 1 : 0

// the page never scrolls: in the overview the wheel walks you in; at a wall it slides along the rail
let walk = 0
function scrollProgress() { return walk }
addEventListener('wheel', (e) => {
  e.preventDefault()
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
  if (view.mode === 'wall') {
    if (view.selected) return
    view.tz = clampZ(view.tz + d * 0.0035 * WALLS[view.wall].right)
    scheduleSnap(240)
    return
  }
  walk = clamp(walk + e.deltaY * 0.0011, 0, 1)
}, { passive: false })

const pointer = new THREE.Vector2(-9, -9)
const raycaster = new THREE.Raycaster()
let hoverZone = null
const label = $('room-hover')

function setRay(cx, cy) {
  const rect = canvas.getBoundingClientRect()
  pointer.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1)
  raycaster.setFromCamera(pointer, camera)
}
function zoneAt(cx, cy) {
  setRay(cx, cy)
  let best = null, bd = Infinity
  const hit = new THREE.Vector3()
  for (const z of zones) {
    if (raycaster.ray.intersectBox(z.box, hit)) {
      const d = hit.distanceTo(camera.position)
      if (d < bd) { bd = d; best = z }
    }
  }
  return best
}

// the garment under the pointer (pixel-accurate), or null — call after setRay/zoneAt
function garmentAt() {
  const hits = raycaster.intersectObjects(garments.map((g) => g.mesh), false)
  for (const h of hits) {
    const it = h.object.userData.item
    const { w, h: ah, data } = it.alpha
    const px = clamp(Math.floor(h.uv.x * w), 0, w - 1), py = clamp(Math.floor((1 - h.uv.y) * ah), 0, ah - 1)
    if (data[py * w + px] >= 60) return it
  }
  return null
}
function pieceAt(cx, cy) {
  setRay(cx, cy)
  const g = garmentAt()
  const hb = raycaster.intersectObjects(boxes.flatMap((b) => b.group.children), false)[0]
  if (g && hb) return hb.distance < camera.position.distanceTo(g.root.position) ? hb.object.userData.item : g
  return g || (hb ? hb.object.userData.item : null)
}
function brush(it, dx) {
  if (!it || it.kind !== 'garment') return
  const push = clamp(dx, -40, 40)
  it.vel.z += -push * 0.03
  it.vel.y += push * 0.03
}

// drag (mouse or finger): look around in the overview, slide along the wall at a wall
const look = { yaw: 0, pitch: 0, vyaw: 0, vpitch: 0, touched: false }
let lastX = 0, lastY = 0, downAt = null
canvas.addEventListener('pointermove', (e) => {
  const dx = e.clientX - lastX, dy = e.clientY - lastY
  lastX = e.clientX; lastY = e.clientY
  if (e.pointerType === 'mouse') {
    cam.px = (e.clientX / innerWidth) * 2 - 1
    cam.py = (e.clientY / innerHeight) * 2 - 1
  }
  if (downAt) {
    if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 8) downAt.moved = true
    if (downAt.moved) {
      canvas.classList.add('is-dragging')
      setHover(null)
      if (view.mode === 'wall') {
        if (view.selected && view.selected.kind === 'garment') view.selected.spinVel += dx * (e.pointerType === 'mouse' ? 0.012 : 0.004)
        else if (!view.selected) view.tz = clampZ(view.tz - dx * worldPerPixel() * WALLS[view.wall].right)
        return
      }
      look.touched = true
      const k = 2.2 / innerWidth
      if (e.pointerType !== 'mouse') walk = clamp(walk - dy * 0.0035, 0, 1) // swipe up = walk in
      look.vyaw = clamp(dx * k * 40, -1.5, 1.5)
      look.yaw = clamp(look.yaw + dx * k, -0.7, 0.7)
      if (e.pointerType === 'mouse') look.pitch = clamp(look.pitch + dy * k * 0.6, -0.2, 0.2)
      return
    }
  }
  if (view.mode === 'wall') {
    const it = view.selected ? null : pieceAt(e.clientX, e.clientY)
    brush(it, dx)
    setHover(it ? { piece: it } : null, e.clientX, e.clientY)
    return
  }
  const z = zoneAt(e.clientX, e.clientY)
  const g = z && z.id === WALLS_ID.rail ? garmentAt() : null
  brush(g, dx)
  setHover(z, e.clientX, e.clientY, g)
})
canvas.addEventListener('pointerleave', () => setHover(null))
canvas.addEventListener('pointerdown', (e) => {
  downAt = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false }
  lastX = e.clientX; lastY = e.clientY
})
addEventListener('pointerup', (e) => {
  canvas.classList.remove('is-dragging')
  if (!downAt) return
  const d = downAt
  downAt = null
  if (e.target !== canvas) return
  if (d.moved) {
    if (view.mode === 'wall') {
      if (!view.selected) scheduleSnap(80)
      else if (e.pointerType !== 'mouse') {
        // swipe on a focused piece: next / previous
        const dx = e.clientX - d.x
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(e.clientY - d.y)) step(dx < 0 ? 1 : -1)
      }
    }
    return
  }
  if (view.mode === 'wall') {
    const it = pieceAt(e.clientX, e.clientY)
    if (view.selected) { if (it !== view.selected) deselect() }
    else if (it) select(it)
    return
  }
  const z = zoneAt(e.clientX, e.clientY)
  if (!z) return
  const g = z.id === WALLS_ID.rail ? garmentAt() : null
  if (g) { goWall('rail', g.z, { tour: false }); setTimeout(() => select(g), 700); return }
  enter(z)
})
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
  if (view.mode === 'wall') {
    if (e.key === 'Escape') { view.selected ? deselect() : goOverview(); return }
    if (e.key === 'ArrowRight') step(1)
    if (e.key === 'ArrowLeft') step(-1)
    if (e.key === 'Enter' && !view.selected) { const n = nearestPiece(); if (n) select(n) }
    return
  }
  if (e.target !== canvas) return
  if (e.key === 'ArrowLeft') look.yaw = clamp(look.yaw + 0.15, -0.7, 0.7) // look left
  if (e.key === 'ArrowRight') look.yaw = clamp(look.yaw - 0.15, -0.7, 0.7)
  if (e.key === 'ArrowUp') walk = clamp(walk + 0.15, 0, 1)
  if (e.key === 'ArrowDown') walk = clamp(walk - 0.15, 0, 1)
})

const pad2 = (n) => String(n).padStart(2, '0')
if (isTouch) {
  const hint = stage.querySelector('.room-scrollhint')
  if (hint) hint.textContent = 'Swipe to look · tap a wall'
}
function pieceLabel(it) {
  const p = it.data.pieces
  return `${it.kind === 'garment' ? 'Look' : 'Piece'} ${pad2(it.index + 1)} · ${p[0].name}${p.length > 1 ? ` +${p.length - 1}` : ''}`
}
function setHover(z, x, y, g = null) {
  hoverZone = z && !z.piece ? z : null
  canvas.style.cursor = z ? 'pointer' : ''
  for (const s of spots) s.el.classList.toggle('is-hot', s.zone === hoverZone)
  if (!label) return
  if (!z || isTouch) { label.hidden = true; return }
  label.hidden = false
  label.textContent = z.piece ? `${pieceLabel(z.piece)} →` : g ? `${pieceLabel(g)} →` : z.id === 'film' ? 'Play Sfilata Bolla with sound ▶' : `Enter ${z.label} →`
  label.style.transform = `translate(${x + 18}px, ${y + 14}px)`
}

/* =========================================================
   Views: the overview, or standing in front of a wall
   ========================================================= */
const view = { mode: 'overview', wall: null, z: 0, tz: 0, selected: null, tour: false }
const clampZ = (z) => clamp(z, WALLS[view.wall].zMin - 0.2, WALLS[view.wall].zMax + 0.2)
const piecesOn = (wall) => (wall === 'rail' ? garments : boxes)
// every piece in the order you walk past them: the rail left to right, then the light-boxes
function tourList() {
  const r = [...garments].sort((a, b) => b.z - a.z)
  const b = [...boxes].sort((a, b2) => a.z - b2.z)
  return [...r, ...b]
}
function wallDistance() {
  const vf = THREE.MathUtils.degToRad(camera.fov)
  const hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect)
  const visW = camera.aspect >= 1 ? 3.1 : 1.5
  return clamp(visW / 2 / Math.tan(hf / 2), 1.8, 3.8)
}
function worldPerPixel() {
  const vf = THREE.MathUtils.degToRad(camera.fov)
  return (2 * Math.tan(vf / 2) * wallDistance()) / innerHeight
}
function nearestPiece() {
  let best = null, bd = Infinity
  for (const it of piecesOn(view.wall)) { const d = Math.abs(it.z - view.tz); if (d < bd) { bd = d; best = it } }
  return best
}
let snapTimer = 0
function scheduleSnap(ms) {
  clearTimeout(snapTimer)
  snapTimer = setTimeout(() => {
    if (view.mode !== 'wall' || view.selected || downAt) return
    const n = nearestPiece()
    if (n) view.tz = n.z
  }, ms)
}

function goWall(wall, z = null, { tour = false, push = true } = {}) {
  const W = WALLS[wall]
  const first = piecesOn(wall).slice().sort((a, b) => (b.z - a.z) * -W.right)[0]
  view.mode = 'wall'
  view.wall = wall
  view.tour = tour
  view.tz = z ?? (first ? first.z : (W.zMin + W.zMax) / 2)
  if (view.selected) deselect(true)
  stage.classList.add('is-wall')
  setHover(null)
  updateWallUI()
  const col = piecesOn(wall)[0]?.col
  if (push) history.pushState({ wall, tour }, '', '#' + (tour ? 'all' : col ? col.id : wall))
}
function goOverview(push = true) {
  if (view.selected) deselect(true)
  view.mode = 'overview'
  view.wall = null
  stage.classList.remove('is-wall')
  updateWallUI()
  if (push) history.pushState({}, '', location.pathname + location.search)
}
function select(it) {
  if (view.mode !== 'wall' || view.wall !== it.wall) goWall(it.wall, it.z, { tour: view.tour, push: view.mode !== 'wall' })
  if (view.selected && view.selected !== it) view.selected.focusTarget = 0
  view.selected = it
  view.tz = it.z
  it.focusTarget = 1
  if (it.kind === 'garment') { it.spin = 0; it.spinVel = 0.6 }
  stage.classList.add('is-detail')
  renderPanel(it)
  history.replaceState(history.state, '', '#' + it.data.id)
  updateWallUI()
}
function deselect(silent) {
  if (!view.selected) return
  view.selected.focusTarget = 0
  view.selected = null
  stage.classList.remove('is-detail')
  panelEl.hidden = true
  if (!silent) {
    const col = piecesOn(view.wall)[0]?.col
    history.replaceState(history.state, '', '#' + (view.tour ? 'all' : col.id))
  }
  updateWallUI()
}
function step(dir) {
  const list = view.tour ? tourList() : piecesOn(view.wall).slice().sort((a, b) => (b.z - a.z) * -WALLS[view.wall].right)
  if (view.selected) {
    const i = list.indexOf(view.selected)
    const next = list[(i + dir + list.length) % list.length]
    select(next)
    return
  }
  const here = nearestPiece()
  let i = list.indexOf(here)
  if (i < 0) i = 0
  const onIt = here && Math.abs(here.z - view.tz) < 0.1
  const next = list[clamp(onIt ? i + dir : dir > 0 ? i : i, 0, list.length - 1)]
  if (!next) return
  if (next.wall !== view.wall) goWall(next.wall, next.z, { tour: view.tour, push: false })
  view.tz = next.z
  updateWallUI()
}

function enter(z) {
  if (z.id === 'film') { openFilm(); return }
  if (z === 'film') { openFilm(); return }
  if (z.id === 'neon') { goWall('rail', null, { tour: true }); return }
  goWall(z.id === WALLS_ID.rail ? 'rail' : 'bolla')
}
const WALLS_ID = { rail: COLLECTIONS.find((c) => c.type === 'rail').id, bolla: COLLECTIONS.find((c) => c.type === 'wall').id }
document.querySelectorAll('[data-room-enter]').forEach((b) => b.addEventListener('click', (e) => {
  e.preventDefault()
  const id = b.dataset.roomEnter
  if (id === 'film') { openFilm(); return }
  if (id === 'all') goWall('rail', null, { tour: true })
  else goWall(id === WALLS_ID.rail ? 'rail' : 'bolla')
}))

// back / forward buttons and shared links (#street-tailoring, #bolla, #all, #look-03)
function routeFromHash(push = false) {
  const h = decodeURIComponent(location.hash.slice(1))
  if (!h) { if (view.mode !== 'overview') goOverview(push); return }
  const piece = [...garments, ...boxes].find((it) => it.data.id === h)
  if (piece) { if (view.mode !== 'wall' || view.wall !== piece.wall) goWall(piece.wall, piece.z, { push }); select(piece); return }
  if (h === 'all') { goWall('rail', null, { tour: true, push }); return }
  if (h === WALLS_ID.rail) { goWall('rail', null, { push }); return }
  if (h === WALLS_ID.bolla) { goWall('bolla', null, { push }); return }
}
addEventListener('popstate', () => routeFromHash(false))

/* ---------- wall UI: bar + detail panel (built here, styled in wehea.css) ---------- */
const wallBar = document.createElement('div')
wallBar.className = 'room-wallbar'
wallBar.innerHTML = `
  <button type="button" class="w-button" data-act="back">&larr; Atelier</button>
  <div class="room-wallbar-mid">
    <button type="button" class="room-arrow" data-act="prev" aria-label="Previous piece">&larr;</button>
    <div class="room-wallbar-text"><span class="w-label room-wallbar-col"></span><b class="room-wallbar-now"></b></div>
    <button type="button" class="room-arrow" data-act="next" aria-label="Next piece">&rarr;</button>
  </div>
  <span class="w-label room-wallbar-hint"></span>`
const panelEl = document.createElement('aside')
panelEl.className = 'room-panel'
panelEl.hidden = true
panelEl.setAttribute('aria-live', 'polite')
panelEl.innerHTML = `
  <button type="button" class="room-panel-close" data-act="close" aria-label="Close">&times;</button>
  <div class="w-label room-panel-kicker"></div>
  <h2 class="room-panel-title"></h2>
  <ul class="w-pieces room-panel-pieces"></ul>
  <div class="room-panel-nav">
    <button type="button" class="room-panel-step" data-act="prev">&larr; Prev</button>
    <span class="w-label">On request · handcrafted in Apulia</span>
    <button type="button" class="room-panel-step" data-act="next">Next &rarr;</button>
  </div>`
function onAct(e) {
  const a = e.target.closest('[data-act]')?.dataset.act
  if (a === 'back') history.state && history.length > 1 && location.hash ? history.back() : goOverview()
  if (a === 'prev') step(-1)
  if (a === 'next') step(1)
  if (a === 'close') deselect()
}
wallBar.addEventListener('click', onAct)
panelEl.addEventListener('click', onAct)

function updateWallUI() {
  if (view.mode !== 'wall') return
  const n = view.selected || nearestPiece()
  const col = piecesOn(view.wall)[0]?.col
  wallBar.querySelector('.room-wallbar-col').textContent = view.tour ? 'All pieces' : col.title.split('/')[0].trim() + ' / ' + col.label
  wallBar.querySelector('.room-wallbar-now').textContent = n ? pieceLabel(n) : ''
  wallBar.querySelector('.room-wallbar-hint').textContent = view.selected
    ? (isTouch ? 'Swipe for the next piece' : 'Drag to turn it · ← → next')
    : (isTouch ? 'Swipe along the wall · tap a piece' : 'Scroll or drag along the wall · click a piece')
}
function renderPanel(it) {
  const col = it.col
  panelEl.querySelector('.room-panel-kicker').textContent =
    `${col.title.split('/')[0].trim()} / ${it.kind === 'garment' ? 'Look' : 'Piece'} ${pad2(it.index + 1)} of ${pad2(col.items.length)}`
  panelEl.querySelector('.room-panel-title').textContent = col.label
  const ul = panelEl.querySelector('.room-panel-pieces')
  ul.replaceChildren()
  for (const p of it.data.pieces) {
    const li = document.createElement('li')
    li.className = 'w-piece'
    const name = document.createElement('span'); name.className = 'w-piece-name'; name.textContent = p.name
    const price = document.createElement('span'); price.className = 'w-piece-price'; price.textContent = p.price
    li.append(name, price)
    if (p.desc) { const d = document.createElement('span'); d.className = 'w-piece-desc'; d.textContent = p.desc; li.append(d) }
    const b = document.createElement('button')
    b.type = 'button'; b.className = 'w-button w-button--accent'; b.textContent = 'Order now'
    b.dataset.order = p.name; b.dataset.price = p.price // wehea.js opens WhatsApp
    li.append(b)
    ul.append(li)
  }
  panelEl.hidden = false
}

/* =========================================================
   Sfilata Bolla: the film, full screen, with sound
   ========================================================= */
const filmEl = $('room-film')
if (filmEl) document.body.append(filmEl) // above the header, not inside the room's stacking context
const filmVideo = $('room-film-video')
let paused = false
function openFilm() {
  if (!filmEl) return
  filmEl.hidden = false
  paused = true // the room stops rendering while the film plays
  if (video) video.pause()
  filmVideo.muted = false
  filmVideo.currentTime = 0
  filmVideo.play().catch(() => {})
  $('room-film-close').focus({ preventScroll: true })
}
function closeFilm() {
  if (!filmEl || filmEl.hidden) return
  filmVideo.pause()
  filmEl.hidden = true
  paused = false
  clock.getDelta()
  if (video) video.play().catch(() => {})
  canvas.focus({ preventScroll: true })
}
$('room-film-close')?.addEventListener('click', closeFilm)
filmEl?.addEventListener('click', (e) => { if (e.target === filmEl) closeFilm() })
addEventListener('keydown', (e) => { if (e.key === 'Escape' && filmEl && !filmEl.hidden) { e.stopImmediatePropagation(); closeFilm() } }, true)

/* =========================================================
   Hotspots: real buttons pinned to points in the room
   ========================================================= */
const spots = []
function buildSpots() {
  const layer = document.createElement('div')
  layer.className = 'room-spots'
  stage.querySelector('.room-sticky').append(layer, wallBar, panelEl)
  const defs = [
    { id: COLLECTIONS.find((c) => c.type === 'rail').id, at: new THREE.Vector3(RAIL_X + 0.1, RAIL_Y + 0.32, -0.85) },
    { id: COLLECTIONS.find((c) => c.type === 'wall').id, at: new THREE.Vector3(HALF_W - 0.05, 2.18, -1.75) },
    { id: 'neon', at: new THREE.Vector3(0, 2.52, BACK_Z + 0.35) },
    { id: 'film', at: new THREE.Vector3(HALF_W - 0.05, 1.02, 1.0) },
  ]
  defs.forEach((d, i) => {
    const zone = zones.find((z) => z.id === d.id)
    if (!zone) return
    const col = COLLECTIONS.find((c) => c.id === d.id)
    const count = col ? `${col.items.length} ${col.type === 'rail' ? 'looks' : 'pieces'}` : d.id === 'film' ? '▶ Play with sound' : 'Walk the rail'
    const el = document.createElement('button')
    el.type = 'button'
    el.className = 'room-spot'
    el.innerHTML = `<span class="room-spot-dot"></span><span class="room-spot-text"><b>${String(i + 1).padStart(2, '0')} · ${zone.label}</b><small>${count}</small></span>`
    if (d.id === 'film') el.setAttribute('aria-label', 'Play Sfilata Bolla with sound')
    el.setAttribute('aria-label', `Enter ${zone.label}`)
    el.addEventListener('click', () => enter(zone))
    el.addEventListener('pointerenter', () => { hoverZone = zone; el.classList.add('is-hot') })
    el.addEventListener('pointerleave', () => { hoverZone = null; el.classList.remove('is-hot') })
    el.addEventListener('focus', () => { hoverZone = zone })
    el.addEventListener('blur', () => { hoverZone = null })
    layer.append(el)
    spots.push({ el, at: d.at, zone })
  })
}
const _proj = new THREE.Vector3()
function placeSpots(ui) {
  const w = canvas.clientWidth, h = canvas.clientHeight
  for (const s of spots) {
    _proj.copy(s.at).project(camera)
    const off = _proj.z > 1 || Math.abs(_proj.x) > 1.05 || Math.abs(_proj.y) > 1.05
    const x = clamp((_proj.x * 0.5 + 0.5) * w, 14, w - s.el.offsetWidth + 6), y = (-_proj.y * 0.5 + 0.5) * h // keep the label on screen
    s.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
    s.el.style.opacity = off || view.mode !== 'overview' ? 0 : (ui * intro).toFixed(3)
    s.el.style.pointerEvents = off || ui < 0.4 || view.mode !== 'overview' ? 'none' : 'auto'
  }
}

/* =========================================================
   Loop
   ========================================================= */
const clock = new THREE.Clock()
const _fp = new THREE.Vector3(), _fq = new THREE.Quaternion(), _sq = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _v3 = new THREE.Vector3()
const focusLight = new THREE.SpotLight(0xfff3e6, 0, 6, 0.55, 1, 2)
scene.add(focusLight, focusLight.target)
// where a selected garment floats: in front of the camera, left of the panel (desktop) or above it (phone)
function focusPose(it, outPos, outQuat) {
  const small = camera.aspect < 1
  const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)
  let d = it.height / (small ? 0.4 : 0.62) / (2 * tanH)
  d = Math.min(d, wallDistance() - 0.45)
  _v3.set(small ? 0 : -0.32, small ? 0.32 : 0.02, 0.5).unproject(camera).sub(camera.position).normalize()
  outPos.copy(camera.position).addScaledVector(_v3, d)
  outQuat.copy(camera.quaternion)
  outPos.add(_v3.set(0, -it.centerLocalY, 0).applyQuaternion(outQuat))
}
let frame = 0
// on slow machines: lower resolution first, then drop the bloom pass
const govern = makeGovernor(composer, LOW ? 1 : 1.25, () => { composer = null })
let time = 0, visible = true
new IntersectionObserver(([en]) => { visible = en.isIntersecting }, { threshold: 0 }).observe(stage)

function flicker(t) {
  // neon starts like a real tube: a few stutters, then steady
  if (t > 1.6) return 1
  const k = Math.floor(t * 14)
  return [0, 0.15, 0, 0.9, 0.1, 0, 1, 0.3, 1, 1, 0.6, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1][k] ?? 1
}

function tick() {
  requestAnimationFrame(tick)
  const rawDt = clock.getDelta()
  const dt = Math.min(rawDt, 1 / 20)
  if (!visible || document.hidden || paused) return
  govern(rawDt)
  const tdt = Math.min(rawDt, 0.12)
  time += tdt
  intro = Math.min(1, intro + tdt / 1.6)
  const ei = easeInOut(intro)

  // lights come on
  const on = flicker(time - 0.1)
  neonMats.forEach((m, i) => m.opacity = 1)
  neonMats[0].color.setRGB(2.2 * on, 1.6 * on, 1.6 * on)
  neonMats[1].color.setRGB(2.6 * on, 0.1 * on, 0.08 * on)
  if (lights.neon) lights.neon.intensity = 3.2 * on
  const lightsOn = clamp((time - 0.35) / 0.8, 0, 1)
  for (const z of zones) {
    const boost = z === hoverZone ? 1.5 : 1 - (view.selected ? 0.45 : 0)
    z.lights.forEach((l, i) => { if (l !== lights.neon) l.intensity = damp(l.intensity, z.base[i] * lightsOn * boost, 6, dt) })
  }

  // camera: intro dolly, then scroll pushes us into the room
  cam.scroll = damp(cam.scroll, scrollProgress(), 8, dt)
  const sp = cam.scroll
  const base = new THREE.Vector3(0, 1.7, 9).lerp(cam.basePos, ei)
  base.z -= sp * 3.2
  base.y -= sp * 0.25
  const lookTgt = cam.baseLook.clone()
  lookTgt.y -= sp * 0.2
  // phones: a slow look-around until the visitor drags themselves
  if (isTouch && !reduceMotion && !look.touched) { cam.px = Math.sin(time * 0.22) * 0.55; cam.py = 0 }
  // drag inertia, then a soft spring back to the centre of the room
  if (!downAt || !downAt.moved) {
    look.yaw = clamp(look.yaw + look.vyaw * dt, -0.7, 0.7)
    look.vyaw *= Math.exp(-dt * 7)
    look.yaw = damp(look.yaw, 0, 0.5, dt)
    look.pitch = damp(look.pitch, 0, 0.8, dt)
  }
  const dist = Math.abs(lookTgt.z - base.z)
  const target = base.add(new THREE.Vector3(cam.px * 0.35, -cam.py * 0.12, 0))
  const lookT = lookTgt.add(new THREE.Vector3(cam.px * 0.9 + Math.tan(-look.yaw) * dist, -cam.py * 0.35 - Math.tan(look.pitch) * dist, 0))
  // slow handheld drift
  if (!reduceMotion) { target.x += Math.sin(time * 0.31) * 0.05; target.y += Math.sin(time * 0.43) * 0.02 }

  let speed = 4.2
  if (view.mode === 'wall') {
    // stand in front of the wall, slide along it
    const W = WALLS[view.wall]
    view.z = damp(view.z, view.tz, 6.5, dt)
    const d = wallDistance()
    const small = camera.aspect < 1
    // keep the frame on the wall: the camera stops before the ends, the pieces at the ends sit off-centre
    // how far the camera may travel: until the first / last piece sits fully in frame
    const visHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect * d
    const m = Math.min(Math.max(visHalf - 0.5, 0), (W.zMax - W.zMin) / 2)
    let zc = clamp(view.z, W.zMin + m, W.zMax - m), lookY = 1.38
    // a light-box in focus sits to the left of the panel (desktop) or above it (phone)
    if (view.selected && view.selected.kind === 'box') {
      if (small) lookY = 0.95
      else zc += W.right * d * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect * 0.32
    }
    target.set(W.x - W.side * d + cam.px * 0.08, 1.5 - cam.py * 0.04, zc)
    lookT.set(W.x, lookY, zc + cam.px * 0.1 * W.right)
    speed = 4
  } else {
    view.z = view.tz
  }
  cam.pos.x = damp(cam.pos.x, target.x, speed, dt); cam.pos.y = damp(cam.pos.y, target.y, speed, dt); cam.pos.z = damp(cam.pos.z, target.z, speed + 1, dt)
  cam.look.x = damp(cam.look.x, lookT.x, speed, dt); cam.look.y = damp(cam.look.y, lookT.y, speed, dt); cam.look.z = damp(cam.look.z, lookT.z, speed, dt)
  camera.position.copy(cam.pos)
  camera.lookAt(cam.look)
  camera.updateMatrixWorld()

  // a garment pulled off the rail floats in front of the camera
  let anyFocus = 0
  for (const g of garments) {
    stepSwing(g, dt, time, g.focus)
    g.focus = clamp(g.focus + Math.sign(g.focusTarget - g.focus) * dt * (g.focusTarget > g.focus ? 1.3 : 1.7), 0, 1)
    anyFocus = Math.max(anyFocus, g.focus)
    if (g.focus > 0) {
      const t = easeInOut(g.focus)
      focusPose(g, _fp, _fq)
      g.root.position.lerpVectors(g.homePos, _fp, t)
      g.root.position.y += Math.sin(Math.min(1, g.focus * 1.6) * Math.PI) * 0.12 * (1 - t)
      g.spinVel += (-6 * g.spin - 2.2 * g.spinVel) * dt
      g.spin = clamp(g.spin + g.spinVel * dt, -0.75, 0.75)
      _sq.setFromAxisAngle(_up, g.spin * t)
      g.root.quaternion.copy(g.homeQuat).slerp(_fq, t).multiply(_sq)
    } else {
      g.root.position.copy(g.homePos)
      g.root.quaternion.copy(g.homeQuat)
    }
  }
  for (const b of boxes) { b.focus = damp(b.focus, b.focusTarget, 4, dt); anyFocus = Math.max(anyFocus, b.focus * 0.6) }
  focusLight.intensity = anyFocus * 6
  focusLight.position.copy(camera.position).add(_v3.set(0, 0.6, 0))
  focusLight.target.position.copy(cam.look)
  hemi.intensity = 0.22 * (1 - anyFocus * 0.4)
  if ((frame++ % 3) === 0) renderer.shadowMap.needsUpdate = true
  for (const b of beams) b.mesh.material.uniforms.uStrength.value = 0.0042 * b.light.intensity
  filmT += dt
  if (video && filmT > 1 / 24 && video.readyState >= 2) {
    filmT = 0
    filmCanvas.getContext('2d').drawImage(video, 0, 0, 640, 360)
    filmTex.needsUpdate = true
  }

  const ui = 1
  stage.style.setProperty('--room-ui', ui.toFixed(3))
  placeSpots(ui)
  if (view.mode === 'wall' && !view.selected && (frame & 7) === 0) updateWallUI()

  if (composer) composer.render()
  else renderer.render(scene, camera)
}

// back from a page via the browser's back button: reset the flight
addEventListener('pageshow', (e) => {
  if (e.persisted) stage.classList.remove('is-entering')
})

/* =========================================================
   Boot
   ========================================================= */
async function boot() {
  const fill = $('room-progress')
  const need = new Set(COLLECTIONS.flatMap((c) => c.items.map((it) => it.img)))
  if (LOW) need.add('og-image.jpg')
  const list = [...need]
  let done = 0
  const imgs = {}
  const fontReady = document.fonts ? document.fonts.load('220px ConegaSite').catch(() => {}) : Promise.resolve()
  const concrete = prepareConcrete()
  const logoReady = loadRaw('tex-logo.png').then((im) => { logoImg = im })
  await Promise.all(list.map((src) => loadImage(src).then((im) => {
    imgs[src] = im
    done++
    if (fill) fill.style.width = `${Math.round((done / list.length) * 100)}%`
  })))
  await fontReady
  await concrete
  await logoReady

  buildShell()
  buildTracks()
  buildPit()
  buildNeon()
  buildRail(imgs)
  buildRight(imgs)
  buildPitLights()
  buildShade()
  buildSpots()
  // everything starts dark: the lights switch on in tick()
  for (const z of zones) z.lights.forEach((l) => { if (l !== lights.neon) l.intensity = 0 })

  renderer.compile(scene, camera)
  stage.classList.add('is-ready')
  if (location.hash) setTimeout(() => routeFromHash(false), 900)
  requestAnimationFrame(tick)
  if (video) setTimeout(() => { video.preload = 'auto'; video.play().catch(() => {}) }, 1800)
}

boot().catch((err) => {
  console.error(err)
  stage.classList.add('is-fallback')
})
