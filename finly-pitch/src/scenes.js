import { gsap } from 'gsap'

// The four scenes of the Finly investor pitch. Each scene supplies its copy, where the phone
// stands on the stage, and a `loop`: the app demo that repeats on the phone until the
// presenter moves on. `checks` light up the first time their tap happens in the loop.

const check = (label, i) => `
  <li class="check">
    <i class="check__on"></i>
    <span class="check__dot"><span class="check__num">${i + 1}</span><span class="check__tick">✓</span></span>
    <span class="check__label">${label}</span>
  </li>`

const stepCopy = scene => `
  <div class="copy copy--${scene.side}">
    <p class="kicker">${scene.kicker}</p>
    <h1>${scene.title}</h1>
    <p class="lede">${scene.lede}</p>
    <ul class="checks">${scene.checks.map((c, i) => check(c.label, i)).join('')}</ul>
    ${scene.outro ? `<p class="outro">${scene.outro}</p>` : ''}
  </div>`

/* ----------------------------------- loops ----------------------------------- */

// Scene 01: the phone breathes peacefully on the right while value cards float on the left.
function heroLoop(phone, section) {
  const breathe = { repeat: -1, yoyo: true, ease: 'sine.inOut' }
  const timeline = gsap.timeline()
  timeline
    .fromTo(phone.el, { y: 0 }, { y: -10, duration: 3, ...breathe }, 0)
    .fromTo(phone.q('.hero__glow'), { x: 0, y: 0, scale: 1 }, { x: -45, y: 35, scale: 1.3, duration: 3.5, ...breathe }, 0)
  section.querySelectorAll('.value-card').forEach((card, i) => {
    timeline.fromTo(card, { y: 3 }, { y: -4, duration: 2.2, ...breathe }, i * 0.5)
  })
  return timeline
}

// Scene 02: tap the USD ⇄ VES pill, then the eye to hide every number, then show them again.
function privacyLoop(phone) {
  const q = phone.q
  const timeline = gsap.timeline({ repeat: -1, repeatDelay: 0.5 })
  phone.showCursorAt(timeline, '.list-head', 0)
  phone.moveTo(timeline, '.fx', 0.6, 0.8)
  phone.tap(timeline, '.fx', 1.5, '.fx')
  timeline
    .to(q('.fx__on'), { autoAlpha: 1, duration: 0.3 }, 1.5)
    .to(q('.fx__on'), { autoAlpha: 0, duration: 0.5 }, 3.1)
  phone.moveTo(timeline, '.eye', 3.3, 0.8)
  phone.tap(timeline, '.eye', 4.2, '.eye')
  const hide = [phone.qa('.real'), q('.eye__open')]
  const show = [phone.qa('.mask'), q('.eye__closed'), q('.eye__on')]
  timeline
    .to(hide, { autoAlpha: 0, duration: 0.3 }, 4.25)
    .to(show, { autoAlpha: 1, duration: 0.3 }, 4.25)
  phone.tap(timeline, '.eye', 6.5, '.eye')
  timeline
    .to(show, { autoAlpha: 0, duration: 0.3 }, 6.55)
    .to(hide, { autoAlpha: 1, duration: 0.3 }, 6.55)
  phone.hideCursor(timeline, 7.4)
  timeline.to({}, { duration: 0.6 }, 7.8)
  return timeline
}

// Scene 03: the lime button opens the sheet, $18.50 is typed, Coffee shops is picked, saved.
function createLoop(phone) {
  const q = phone.q
  const timeline = gsap.timeline({ repeat: -1, repeatDelay: 0.5 })
  const updated = [phone.qa('.v2')]
  const previous = [phone.qa('.v1')]

  phone.showCursorAt(timeline, '.txs', 0)
  phone.moveTo(timeline, '.fab', 0.5, 0.85)
  phone.tap(timeline, '.fab', 1.4, '.fab')

  // Bottom modal slides up clearly
  timeline
    .to(q('.sheet-backdrop'), { autoAlpha: 1, duration: 0.4 }, 1.45)
    .to(q('.sheet'), { autoAlpha: 1, yPercent: 0, y: 0, duration: 0.65, ease: 'power3.out' }, 1.45)

  // Cursor moves to amount, types $18.50
  phone.moveTo(timeline, '.amount', 2.1, 0.55)
  timeline
    .to(q('.amount__ph'), { autoAlpha: 0, duration: 0.15 }, 2.5)
    .to(phone.qa('.ch'), { autoAlpha: 1, duration: 0.08, stagger: 0.12 }, 2.55)

  // Picks Coffee category
  phone.moveTo(timeline, '.cat--cafe', 3.4, 0.65)
  phone.tap(timeline, '.cat--cafe', 4.1)
  timeline.to(q('.cat--cafe .cat__sel'), { autoAlpha: 1, duration: 0.2 }, 4.15)

  // Clicks Save button
  phone.moveTo(timeline, '.save', 4.5, 0.65)
  phone.tap(timeline, '.save', 5.25, '.save')

  // Modal slides down
  timeline
    .to(q('.sheet'), { autoAlpha: 0, yPercent: 100, y: 0, duration: 0.55, ease: 'power3.in' }, 5.45)
    .to(q('.sheet-backdrop'), { autoAlpha: 0, duration: 0.45 }, 5.55)
    // New transaction item animates into list
    .to(q('.tx-new'), { height: 72, autoAlpha: 1, duration: 0.6, ease: 'power3.out' }, 6.0)
    .to(previous, { autoAlpha: 0, duration: 0.35 }, 6.05)
    .to(updated, { autoAlpha: 1, duration: 0.35 }, 6.05)
    // Quietly reset sheet fields
    .set([phone.qa('.ch'), q('.cat--cafe .cat__sel')], { autoAlpha: 0 }, 6.2)
    .set(q('.amount__ph'), { autoAlpha: 1 }, 6.2)

  phone.hideCursor(timeline, 6.6)
  timeline
    .to(q('.tx-new'), { height: 0, autoAlpha: 0, duration: 0.55, ease: 'power2.inOut' }, 9.2)
    .to(updated, { autoAlpha: 0, duration: 0.35 }, 9.2)
    .to(previous, { autoAlpha: 1, duration: 0.35 }, 9.2)
    .to({}, { duration: 0.4 }, 9.8)
  return timeline
}

// Scene 04: open Goals & Debts, pay a $60 Cashea quota, then open Insights and reveal smart tips.
function growLoop(phone) {
  const q = phone.q
  const timeline = gsap.timeline({ repeat: -1, repeatDelay: 0.5 })
  const goTo = (from, to, tab, at) => {
    timeline
      .to(q(from), { autoAlpha: 0, duration: 0.4 }, at)
      .fromTo(q(to), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power3.out' }, at + 0.05)
      .to(phone.qa('.tab--home, .tab--goals, .tab--analytics'), { color: '#8e8b9e', duration: 0.3 }, at)
      .to(q(tab), { color: '#5d39ae', duration: 0.3 }, at)
  }

  phone.showCursorAt(timeline, '.hero', 0)
  phone.moveTo(timeline, '.tab--goals', 0.5, 0.85)
  phone.tap(timeline, '.tab--goals', 1.4)
  goTo('.scr--home', '.scr--goals', '.tab--goals', 1.45)
  phone.moveTo(timeline, '.contrib', 2.2, 0.8)
  phone.tap(timeline, '.contrib', 3.1, '.contrib')
  timeline
    .to(q('.goal-pct'), { innerText: 80, snap: { innerText: 1 }, duration: 1, ease: 'power2.out' }, 3.15)
    .to(q('.goal-saved'), { innerText: 240, snap: { innerText: 1 }, duration: 1, ease: 'power2.out' }, 3.15)
    .to(q('.goal-fill'), { scaleX: 0.80, duration: 1, ease: 'power3.out' }, 3.15)
    .to(q('.contrib__a'), { autoAlpha: 0, duration: 0.25 }, 3.15)
    .to(q('.contrib__b'), { autoAlpha: 1, duration: 0.25 }, 3.15)
    .to(q('.goal__on'), { autoAlpha: 1, duration: 0.3 }, 3.15)
  phone.moveTo(timeline, '.tab--analytics', 4.8, 0.85)
  phone.tap(timeline, '.tab--analytics', 5.7)
  goTo('.scr--goals', '.scr--analytics', '.tab--analytics', 5.75)
  phone.qa('.donut__seg').forEach((seg, i) => {
    timeline.to(seg, { attr: { 'stroke-dasharray': `${seg.dataset.pct} 100` }, duration: 0.9, ease: 'power2.inOut' }, 5.9 + i * 0.14)
  })
  timeline
    .to(phone.qa('.bars__bar'), { scaleY: 1, duration: 0.8, stagger: 0.06, ease: 'power3.out' }, 6.3)
    .fromTo(q('.tips-card'), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' }, 6.7)
    .fromTo(phone.qa('.tip'), { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.15, ease: 'power3.out' }, 6.85)
  phone.hideCursor(timeline, 7.6)
  goTo('.scr--analytics', '.scr--home', '.tab--home', 11.2)
  // Reset for next pass
  timeline
    .set(phone.qa('.donut__seg'), { attr: { 'stroke-dasharray': '0 100' } }, 11.8)
    .set(phone.qa('.bars__bar'), { scaleY: 0 }, 11.8)
    .set([q('.tips-card'), phone.qa('.tip')], { autoAlpha: 0, y: 10 }, 11.8)
    .set(q('.goal-pct'), { innerText: 60 }, 11.8)
    .set(q('.goal-saved'), { innerText: 180 }, 11.8)
    .set(q('.goal-fill'), { scaleX: 0.60 }, 11.8)
    .set([q('.contrib__b'), q('.goal__on')], { autoAlpha: 0 }, 11.8)
    .set(q('.contrib__a'), { autoAlpha: 1 }, 11.8)
    .to({}, { duration: 0.2 }, 11.8)
  return timeline
}

// Scene 05: gentle ambient glow on the promotional Finly brand lockup.
function promoLoop(_phone, section) {
  const breathe = { repeat: -1, yoyo: true, ease: 'sine.inOut' }
  const timeline = gsap.timeline()
  const icon = section.querySelector('.promo__icon')
  const glow = section.querySelector('.promo__glow')
  if (icon) timeline.fromTo(icon, { y: 0 }, { y: -8, duration: 2.8, ...breathe }, 0)
  if (glow) timeline.fromTo(glow, { scale: 0.96, opacity: 0.7 }, { scale: 1.08, opacity: 1, duration: 3.4, ...breathe }, 0)
  return timeline
}

/* --------------------------------- speakers ---------------------------------- */

export function getSpeaker() {
  if (typeof window === 'undefined') return 'anyelo'
  const params = new URLSearchParams(window.location.search)
  const raw = (params.get('s') || '').trim().toLowerCase()
  if (raw === 'd') return 'daniela'
  if (raw === 'a') return 'anyelo'
  return 'anyelo'
}

export const SPEAKERS = {
  anyelo: {
    id: 'anyelo',
    label: 'Anyelo',
    badge: 'SHARK TANK PITCH',
    phoneUser: { userName: 'Ana', avatar: 'A' },
  },
  daniela: {
    id: 'daniela',
    label: 'Daniela',
    badge: 'DANIELA · SHARK TANK',
    phoneUser: { userName: 'Daniela', avatar: 'D' },
  },
}

const NOTES = {
  anyelo: {
    clarity:
      'Hello, Sharks. My name is Anyelo, and I’m the founder of Finly. Let me start with a question: do you know exactly how much money you have right now? In Venezuela, most people can’t answer that. They earn in dollars, they pay in bolívares, and the exchange rate changes every day. So they keep notes on paper, use complicated spreadsheets, or simply guess. Finly fixes that. It’s a personal finance app that makes your money clear in seconds.',
    currency:
      'Here is the first thing our users see: one balance, in dollars and in bolívares at the same time. When I tap the conversion, the app uses the exchange rate that I choose, so the numbers always make sense. Now imagine you are on the bus or in a café, and you don’t want people to see how much money you have. One tap on the eye, and every number is hidden. Tap again, and it comes back. And because Finly works local-first, your financial data stays on your own phone.',
    transactions:
      'The biggest reason people stop tracking their money is that it takes too long. So we made it fast. I just bought a coffee for eighteen fifty. I tap the lime button, I type the amount, I choose “coffee shops”, and I save it. That’s it: three seconds. The new expense appears in my activity, and my balance updates immediately, in both currencies. If it’s this easy, people actually do it every day.',
    growth:
      'But Finly is not only about the past. It’s about the future. Meet Ana. Like millions of Venezuelans, she buys with Cashea installments and protects her emergency fund in USDT. With one tap, she logs her sixty-dollar Cashea quota and watches her balance drop to one installment left. Then, in Insights, she sees her spending breakdown, monthly income vs. expenses, and smart inflation-proof tips—like moving surplus bolívares into USDT Earn and cutting daily micro-expenses. When people understand their money, they make better decisions.',
    promo:
      'Sharks, millions of people work hard every day, but still feel stressed because they cannot see their money clearly. Finly changes that in seconds. Scan, open the app, and experience it yourselves today. Understand your money, improve your future. Thank you—I’m ready for your questions.',
  },
  daniela: {
    clarity:
      'Hello, Sharks. My name is Daniela, and I’m co-founder of Finly. Imagine getting paid in dollars, paying for lunch in bolívares, and checking an exchange rate that moves every morning. When people ask, “How much money do I actually have left this week?”—most of us just guess. Paper notes get lost and spreadsheets take too much time. That’s why we created Finly: a calm, modern personal finance app that makes your dual-currency money clear in seconds.',
    currency:
      'Let me show you how it feels when you open Finly. Right at the top, you see your real balance in dollars and bolívares side by side, calculated automatically with your preferred rate. And because safety matters in everyday life, if you are in line at the store or riding public transport, one tap on the eye icon hides every single number on your screen. Best of all, Finly is local-first—your financial life stays private on your own phone.',
    transactions:
      'People don’t quit finance apps because they don’t care—they quit because logging expenses feels like homework. In Finly, it takes three seconds. Say I just bought a coffee for eighteen fifty. I tap the lime plus button, type the amount, pick “Coffee shops”, and save. Instantly, the expense is in my history and both my dollar and bolívar totals update live. Simple enough to use every single day.',
    growth:
      'Finly also helps you plan ahead instead of just reacting. Here you can see my Cashea installments right alongside my USDT emergency fund. With one tap, I pay a sixty-dollar Cashea quota and watch my progress jump to eighty percent. Then, in Insights, Finly breaks down where my money goes each month and gives me practical, Venezuela-ready tips—like protecting extra bolívares in USDT and spotting small daily micro-expenses.',
    promo:
      'Sharks, we built Finly so anyone can go from financial stress to total clarity in seconds—without giving up their privacy. I invite you to open Finly, try it on your own phone, and see how effortless managing two currencies can be. Understand your money, improve your future. Thank you!',
  },
}

/* ---------------------------------- scenes ----------------------------------- */

export function getScenes(speaker = getSpeaker()) {
  const isDaniela = speaker === 'daniela'
  const notes = NOTES[isDaniela ? 'daniela' : 'anyelo']

  return [
    {
      id: 'clarity',
      rail: '01 Clarity',
      side: 'left',
      phone: { x: 410, rotationY: -8, scale: 1 },
      loop: heroLoop,
      markup: () => `
        <div class="copy copy--left">
          <p class="kicker kicker--pill">USD ⇄ VES · Money made clear</p>
          <h1 class="hero-title">Your money,<br><em>clear in seconds.</em></h1>
          <p class="lede">${
            isDaniela
              ? 'Built for everyday dual-currency life: instant USD &amp; Bs. clarity, one-tap privacy, and zero spreadsheets.'
              : 'The personal finance app built for dual-currency reality. Instant conversion, offline privacy, and zero spreadsheets.'
          }</p>
          <div class="hero-chips">
            ${[
              ['💵', 'Two currencies, one app', 'Track dollars ($) and bolívares (Bs.) together'],
              ['👁', 'Privacy mode', 'Hide sensitive balances with one quick tap'],
              ['⚡', 'Local-first & fast', 'Your financial data never leaves your device'],
            ].map(([emoji, title, sub]) => `<div class="value-card"><span>${emoji}</span><p><b>${title}</b><small>${sub}</small></p></div>`).join('')}
          </div>
        </div>`,
      notes: notes.clarity,
    },
    {
      id: 'currency',
      rail: '02 Dual currency',
      side: 'left',
      phone: { x: 410, rotationY: -10, scale: 1 },
      loop: privacyLoop,
      kicker: 'Step 01 · Total control',
      title: 'Dual Currency &amp; Privacy',
      lede: 'See your dollars and bolívares side by side, in real time, and hide every number with a single tap.',
      checks: [
        { label: 'Instant USD ⇄ VES conversion', at: 1.5 },
        { label: 'Privacy mode for public places', at: 4.25 },
        { label: 'Your data stays on your device', at: 6.55 },
      ],
      notes: notes.currency,
    },
    {
      id: 'transactions',
      rail: '03 Transactions',
      side: 'right',
      phone: { x: -410, rotationY: 10, scale: 1 },
      loop: createLoop,
      kicker: 'Step 02 · Saved in three seconds',
      title: 'Create Your Transactions',
      lede: 'Tap the lime button, type the amount, pick a category, and your balance updates instantly.',
      checks: [
        { label: 'One tap from the + button', at: 1.45 },
        { label: 'Smart categories with icons', at: 4.15 },
        { label: 'Dual balance updated live', at: 6.05 },
      ],
      notes: notes.transactions,
    },
    {
      id: 'growth',
      rail: '04 Growth',
      side: 'left',
      phone: { x: 410, rotationY: -10, scale: 1 },
      loop: growLoop,
      kicker: 'Step 03 · Goals &amp; insights',
      title: 'Grow Your Future',
      lede: 'Pay off Cashea quotas on time, protect your savings in USDT, and get smart tips tailored to your reality.',
      checks: [
        { label: 'Track Cashea installments & USDT savings', at: 3.15 },
        { label: 'Spending breakdown & monthly trend', at: 5.9 },
        { label: 'Smart inflation-proof tips & alerts', at: 6.75 },
      ],
      outro: 'Understand your money. Improve your future.',
      notes: notes.growth,
    },
    {
      id: 'promo',
      rail: '05 Finly',
      phone: { hidden: true },
      loop: promoLoop,
      markup: () => `
        <div class="promo">
          <div class="promo__glow" aria-hidden="true"></div>
          <div class="promo__lockup">
            <img src="./finly-icon.png" alt="Finly logo" class="promo__icon" />
            <span class="promo__brand">Finly<em>.</em></span>
          </div>
          <p class="kicker kicker--pill">USD ⇄ VES · LOCAL-FIRST PERSONAL FINANCE</p>
          <h1 class="promo__slogan">Understand your money.<br><em>Improve your future.</em></h1>
          <p class="promo__invite">Your money, clear in seconds — open Finly, take control of both currencies, and start building your future today.</p>
          <div class="promo__cta-row">
            <div class="promo__cta">
              <span class="promo__cta-dot"></span>
              <b>Try Finly today</b>
              <small>Free · Private · Instant dual-currency clarity</small>
            </div>
          </div>
        </div>`,
      notes: notes.promo,
    },
  ].map(scene => ({ ...scene, markup: scene.markup || (() => stepCopy(scene)) }))
}

export const scenes = getScenes()
