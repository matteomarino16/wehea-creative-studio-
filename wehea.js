/* =========================================================
   Wehea — shared page behaviour (menu, search, orders, 3D motion)
   Loaded as a module on every page.
   ========================================================= */
import { COLLECTIONS, WHATSAPP_NUMBER } from './showroom-data.js'

const root = document.documentElement
const body = document.body
const finePointer = matchMedia('(pointer: fine)').matches
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

/* ---------- film overlays ---------- */
if (!body.hasAttribute('data-no-film')) {
  for (const cls of ['w-spot', 'w-vignette', 'w-grain']) {
    if (!document.querySelector('.' + cls)) {
      const d = document.createElement('div')
      d.className = cls
      d.setAttribute('aria-hidden', 'true')
      body.append(d)
    }
  }
}

/* ---------- cursor spotlight ---------- */
let mx = innerWidth / 2, my = innerHeight / 3, spotQueued = false
addEventListener('pointermove', (e) => {
  mx = e.clientX; my = e.clientY
  if (spotQueued) return
  spotQueued = true
  requestAnimationFrame(() => {
    spotQueued = false
    root.style.setProperty('--mx', mx + 'px')
    root.style.setProperty('--my', my + 'px')
    root.style.setProperty('--fx', (mx / innerWidth) * 100 + '%')
  })
}, { passive: true })

/* ---------- menu ---------- */
const menu = document.getElementById('w-menu')
const menuBtns = document.querySelectorAll('[data-menu-open]')
const menuClose = document.querySelectorAll('[data-menu-close]')
function setMenu(open) {
  if (!menu) return
  menu.hidden = !open
  body.classList.toggle('w-menu-open', open)
  menuBtns.forEach((b) => b.setAttribute('aria-expanded', String(open)))
  if (open) menu.querySelector('a, button')?.focus({ preventScroll: true })
}
menuBtns.forEach((b) => b.addEventListener('click', () => setMenu(true)))
menuClose.forEach((b) => b.addEventListener('click', () => setMenu(false)))

/* ---------- search ---------- */
const searchPanel = document.getElementById('w-search')
const searchInput = searchPanel?.querySelector('input')
const suggest = searchPanel?.querySelector('.w-suggest')
const searchBtns = document.querySelectorAll('[data-search-open]')
const allNames = [...new Set(COLLECTIONS.flatMap((c) => c.items.flatMap((it) => it.pieces.map((p) => p.name))))]
let active = -1

function setSearch(open) {
  if (!searchPanel) return
  searchPanel.hidden = !open
  searchBtns.forEach((b) => b.setAttribute('aria-expanded', String(open)))
  if (open) { searchInput.value = ''; renderSuggest(); searchInput.focus() }
}
function renderSuggest() {
  const q = searchInput.value.trim().toLowerCase()
  suggest.replaceChildren()
  active = -1
  if (!q) return
  for (const name of allNames.filter((n) => n.toLowerCase().includes(q)).slice(0, 6)) {
    const li = document.createElement('li')
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = name
    b.addEventListener('click', () => go(name))
    li.append(b)
    suggest.append(li)
  }
}
function go(q) { location.href = 'collezioni.html?q=' + encodeURIComponent(q) }
searchBtns.forEach((b) => b.addEventListener('click', () => setSearch(searchPanel.hidden)))
searchInput?.addEventListener('input', renderSuggest)
searchInput?.addEventListener('keydown', (e) => {
  const btns = [...suggest.querySelectorAll('button')]
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    active = (active + (e.key === 'ArrowDown' ? 1 : -1) + btns.length + 1) % (btns.length + 1) - (btns.length ? 0 : 1)
    if (active >= btns.length) active = -1
    btns.forEach((b, i) => b.classList.toggle('is-active', i === active))
  }
  if (e.key === 'Enter' && active >= 0 && btns[active]) { e.preventDefault(); go(btns[active].textContent) }
})

addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return
  if (menu && !menu.hidden) setMenu(false)
  if (searchPanel && !searchPanel.hidden) setSearch(false)
})

/* ---------- WhatsApp orders: <button data-order="Name" data-price="€…"> ---------- */
export function order(name, price) {
  let message = `Ciao! Vorrei ordinare questo prodotto:\n\n*Prodotto:* ${name}`
  if (price) message += `\n*Prezzo:* ${price}`
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer')
  toast('Reindirizzamento a WhatsApp...')
}
export function toast(text) {
  const t = document.createElement('div')
  t.className = 'w-toast'
  t.textContent = text
  body.append(t)
  setTimeout(() => t.remove(), 3500)
}
document.addEventListener('click', (e) => {
  const b = e.target instanceof Element ? e.target.closest('[data-order]') : null
  if (!b) return
  e.preventDefault()
  order(b.dataset.order, b.dataset.price || '')
})

/* ---------- scroll reveal in perspective ---------- */
export function observeReveals(scope = document) {
  const els = scope.querySelectorAll('[data-reveal]:not(.is-in)')
  if (reduceMotion || !('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('is-in')); return }
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target) }
    }
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0 })
  els.forEach((el) => io.observe(el))
}
observeReveals()

/* ---------- 3D tilt on cards ---------- */
export function bindTilt(scope = document) {
  if (!finePointer || reduceMotion) return
  scope.querySelectorAll('[data-tilt]').forEach((el) => {
    if (el.dataset.tiltBound) return
    el.dataset.tiltBound = '1'
    const max = parseFloat(el.dataset.tilt) || 7
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
      el.classList.add('is-tilting')
      el.style.setProperty('--ry', ((x - 0.5) * max * 2).toFixed(2) + 'deg')
      el.style.setProperty('--rx', ((0.5 - y) * max * 2).toFixed(2) + 'deg')
      el.style.setProperty('--gx', x * 100 + '%')
      el.style.setProperty('--gy', y * 100 + '%')
    })
    el.addEventListener('pointerleave', () => {
      el.classList.remove('is-tilting')
      el.style.setProperty('--rx', '0deg')
      el.style.setProperty('--ry', '0deg')
    })
  })
}
bindTilt()

/* ---------- promo marquee: drifts, and speeds up with scroll velocity ---------- */
const track = document.querySelector('.w-promo-track')
if (track && !reduceMotion) {
  let x = 0, lastY = scrollY, lastT = performance.now(), speed = 1
  const tick = (t) => {
    const dt = Math.min(0.05, (t - lastT) / 1000)
    const v = Math.abs(scrollY - lastY) / Math.max(0.001, dt)
    lastY = scrollY; lastT = t
    speed += (1 + Math.min(6, v / 250) - speed) * 0.08
    x -= 40 * speed * dt
    const half = track.scrollWidth / 2
    if (half && -x >= half) x += half
    track.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
