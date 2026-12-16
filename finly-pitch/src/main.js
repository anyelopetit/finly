import 'reveal.js/dist/reveal.css'
import './style.css'
import { gsap } from 'gsap'
import Reveal from 'reveal.js'
import { getSpeaker, SPEAKERS, getScenes } from './scenes.js'
import { createPhone } from './phone.js'

const pad = n => String(n).padStart(2, '0')
const speaker = getSpeaker()
const speakerMeta = SPEAKERS[speaker]
const scenes = getScenes(speaker)

document.title = `Finly — ${speakerMeta.label} Investor Pitch`

const guidesMarkup = guides => `
  <ul class="slide-guides" aria-label="Key points" role="list">
    ${guides.map(label => `<li class="slide-guides__badge">${label}</li>`).join('')}
  </ul>`

const sectionMarkup = scene => `
  <section data-scene="${scene.id}">
    <div class="slide-content">
      ${scene.markup()}
      ${guidesMarkup(scene.guides)}
    </div>
  </section>`

const railMarkup = scenes
  .map(
    (scene, i) => `
  <button class="rail-btn ${i === 0 ? 'is-active' : ''}" data-index="${i}" type="button">
    ${scene.rail}
  </button>`
  )
  .join('')

document.querySelector('#app').innerHTML = `
  <header class="chrome">
    <div class="chrome__left">
      <div class="brand">
        <span class="brand__dot"></span>
        <span>Finly</span>
      </div>
      <span class="brand__badge">${speakerMeta.badge}</span>
    </div>

    <nav class="chrome__rail" aria-label="Pitch Navigation">
      ${railMarkup}
    </nav>

    <div class="chrome__right">
      <span class="counter" id="counter"><b>01</b> / ${pad(scenes.length)}</span>
      <button class="notes-toggle" id="notesToggle" type="button" aria-expanded="false" aria-controls="notesPanel">
        Notes
      </button>
    </div>
  </header>

  <div class="reveal">
    <div class="slides">
      ${scenes.map(sectionMarkup).join('')}
      <div class="phone-stage">
        <div class="phone-wrapper" id="phoneWrapper"></div>
      </div>
    </div>
  </div>

  <div class="progress-line" id="progressLine" style="width: ${100 / scenes.length}%"></div>

  <div class="nav-hint">
    <kbd>SPACE</kbd> / <kbd>→</kbd> advance · <kbd>←</kbd> back · <kbd>N</kbd> notes
  </div>

  <aside class="notes-panel" id="notesPanel" aria-hidden="true">
    <span class="notes-label">Investor Pitch Script</span>
    <p id="notesContent" aria-live="polite"></p>
  </aside>`

const revealEl = document.querySelector('.reveal')
const counterEl = document.querySelector('#counter')
const notesToggle = document.querySelector('#notesToggle')
const notesPanel = document.querySelector('#notesPanel')
const notesContent = document.querySelector('#notesContent')
const progressLine = document.querySelector('#progressLine')
const railBtns = document.querySelectorAll('.rail-btn')
const phoneWrapper = document.querySelector('#phoneWrapper')

// Mount the persistent phone mockup inside the scalable 1920x1080 stage
const phone = createPhone(phoneWrapper, speakerMeta.phoneUser)

// Allow interactive clicks on the phone if presenter interacts directly
phone.el.style.pointerEvents = 'auto'

phone.q('.fab')?.addEventListener('click', e => {
  e.stopPropagation()
  gsap.to(phone.q('.sheet-backdrop'), { autoAlpha: 1, duration: 0.35 })
  gsap.to(phone.q('.sheet'), { autoAlpha: 1, yPercent: 0, y: 0, duration: 0.5, ease: 'power3.out' })
})

phone.q('.sheet-backdrop')?.addEventListener('click', e => {
  e.stopPropagation()
  gsap.to(phone.q('.sheet'), { autoAlpha: 0, yPercent: 100, duration: 0.45, ease: 'power3.in' })
  gsap.to(phone.q('.sheet-backdrop'), { autoAlpha: 0, duration: 0.35 })
})

phone.q('.save')?.addEventListener('click', e => {
  e.stopPropagation()
  gsap.to(phone.q('.sheet'), { autoAlpha: 0, yPercent: 100, duration: 0.45, ease: 'power3.in' })
  gsap.to(phone.q('.sheet-backdrop'), { autoAlpha: 0, duration: 0.35 })
})

const deck = new Reveal(revealEl, {
  width: 1920,
  height: 1080,
  margin: 0,
  minScale: 0.1,
  maxScale: 3.0,
  center: false,
  controls: false,
  progress: false,
  slideNumber: false,
  hash: false,
  overview: false,
  keyboard: false,
  touch: false,
  help: false,
  transition: 'none',
  backgroundTransition: 'none',
})

let currentIndex = 0
let isTransitioning = false
let activeLoopTimeline = null

function updateChrome(index) {
  counterEl.innerHTML = `<b>${pad(index + 1)}</b> / ${pad(scenes.length)}`
  notesContent.textContent = scenes[index].notes
  progressLine.style.width = `${((index + 1) / scenes.length) * 100}%`

  railBtns.forEach((btn, i) => {
    btn.classList.toggle('is-active', i === index)
  })
}

function enterScene(index, direction = 1) {
  currentIndex = index
  const scene = scenes[index]
  const currentSlide = deck.getSlide(index)
  updateChrome(index)

  // 1. Kill any active infinite loop cleanly and reset checks
  if (activeLoopTimeline) {
    activeLoopTimeline.kill()
    activeLoopTimeline = null
  }

  const checkElements = currentSlide.querySelectorAll('.check')
  checkElements.forEach(el => el.classList.remove('is-active'))

  // 2. Reposition or hide phone in 3D according to scene specifications
  const phoneTarget = scene.phone || { x: 0, rotationY: 0, scale: 1 }
  if (phoneTarget.hidden) {
    phone.el.style.pointerEvents = 'none'
    gsap.to(phone.el, {
      autoAlpha: 0,
      scale: 0.88,
      y: 20,
      duration: 0.55,
      ease: 'power2.inOut',
    })
  } else {
    phone.el.style.pointerEvents = 'auto'
    gsap.to(phone.el, {
      autoAlpha: 1,
      x: phoneTarget.x,
      rotationY: phoneTarget.rotationY,
      scale: phoneTarget.scale,
      y: 0,
      duration: 0.95,
      ease: 'power3.inOut',
    })
  }

  // 3. Animate copy entrance
  const copyElements = currentSlide.querySelectorAll(
    '.kicker, h1, .lede, .check, .outro, .problem-card, .problem-visual, .promo__lockup, .promo__invite, .promo__cta'
  )
  gsap.fromTo(
    copyElements,
    { autoAlpha: 0, y: 28 * direction },
    {
      autoAlpha: 1,
      y: 0,
      duration: 0.65,
      stagger: 0.07,
      ease: 'power3.out',
      onComplete: () => {
        isTransitioning = false
      },
    }
  )

  // 4. Reset phone screen cleanly, then start the scene's infinite loop
  phone.reset(0.35)

  // Start scene loop after short settle
  gsap.delayedCall(0.35, () => {
    if (currentIndex !== index) return

    activeLoopTimeline = scene.loop(phone, currentSlide)

    // Sync checkmarks with loop events
    if (scene.checks && scene.checks.length > 0 && activeLoopTimeline) {
      activeLoopTimeline.eventCallback('onRepeat', () => {
        checkElements.forEach(el => el.classList.remove('is-active'))
      })

      scene.checks.forEach((chk, i) => {
        const checkEl = checkElements[i]
        if (checkEl && chk.at !== undefined) {
          activeLoopTimeline.add(() => {
            if (checkEl) checkEl.classList.add('is-active')
          }, chk.at)
        }
      })
    }
  })
}

function goTo(targetIndex) {
  if (targetIndex < 0 || targetIndex >= scenes.length) return
  if (targetIndex === currentIndex || isTransitioning) return

  isTransitioning = true
  const direction = targetIndex > currentIndex ? 1 : -1
  const currentSlide = deck.getCurrentSlide()
  const copyElements = currentSlide.querySelectorAll(
    '.kicker, h1, .lede, .check, .outro, .problem-card, .problem-visual, .promo__lockup, .promo__invite, .promo__cta'
  )

  // Smooth exit transition
  gsap.to(copyElements, {
    autoAlpha: 0,
    y: -22 * direction,
    duration: 0.35,
    stagger: 0.03,
    ease: 'power2.in',
    onComplete: () => {
      deck.slide(targetIndex)
      enterScene(targetIndex, direction)
    },
  })
}

function toggleNotes() {
  const isOpen = document.body.classList.toggle('show-notes')
  notesToggle.setAttribute('aria-expanded', String(isOpen))
  notesPanel.setAttribute('aria-hidden', String(!isOpen))
}

// Keyboard controls
window.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey) return
  const key = event.key

  if (key === 'ArrowRight' || key === ' ' || key === 'PageDown' || key === 'Enter') {
    event.preventDefault()
    goTo(currentIndex + 1)
  } else if (key === 'ArrowLeft' || key === 'PageUp') {
    event.preventDefault()
    goTo(currentIndex - 1)
  } else if (key === 'n' || key === 'N') {
    event.preventDefault()
    toggleNotes()
  } else if (key >= '1' && key <= String(scenes.length)) {
    event.preventDefault()
    goTo(Number(key) - 1)
  }
})

// Click anywhere on slide to advance (except interactive controls & phone)
revealEl.addEventListener('click', event => {
  if (event.target.closest('.notes-toggle, .notes-panel, .chrome__rail, .phone, button, a')) return
  goTo(currentIndex + 1)
})

// Navigation rail buttons
railBtns.forEach(btn => {
  btn.addEventListener('click', e => {
    e.stopPropagation()
    const idx = Number(btn.dataset.index)
    goTo(idx)
  })
})

// Notes toggle button
notesToggle.addEventListener('click', e => {
  e.stopPropagation()
  toggleNotes()
})

// Initialize presentation deck
deck.initialize().then(() => {
  enterScene(0, 1)
})

if (import.meta.env.DEV) {
  window.finlyPitch = { deck, gsap, goTo, phone, scenes }
}
