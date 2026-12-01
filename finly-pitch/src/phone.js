import { gsap } from 'gsap'

// The Finly phone is a single element that lives beside the slides,
// gliding smoothly across the stage between scenes while its screen keeps playing.

const money = (value, { mask = '••••', next } = {}) => `
  <span class="money"><span class="real">${next ? `<span class="v1">${value}</span><span class="v2">${next}</span>` : value}</span><span class="mask">${mask}</span></span>`

const tx = (icon, tint, title, sub, amount, positive) => `
  <div class="tx">
    <span class="tx__ico" style="background:${tint}">${icon}</span>
    <span class="tx__text"><b>${title}</b><small>${sub}</small></span>
    <span class="tx__amt${positive ? ' is-positive' : ''}">${money(amount)}</span>
  </div>`

const CATEGORIES = [
  ['food', '🛒', 'Groceries'],
  ['cafe', '☕', 'Coffee shops'],
  ['home', '⚡', 'Utilities'],
  ['ride', '🚕', 'Transport'],
]

const DONUT = [
  { pct: 42, offset: 0, color: '#5d39ae' },
  { pct: 24, offset: 42, color: '#bef532' },
  { pct: 18, offset: 66, color: '#7653c8' },
  { pct: 16, offset: 84, color: '#ff5a79' },
]

const BARS = [['AUG', 78, 52], ['SEP', 86, 48], ['OCT', 92, 58], ['NOV', 100, 42]]

const buildMarkup = ({ userName = 'Ana', avatar = 'A' } = {}) => `
  <div class="phone__notch"></div>
  <div class="screen">
    <div class="status-bar"><span>9:41</span><span class="status-bar__right">5G <i class="battery"><i></i></i></span></div>

    <section class="scr scr--home">
      <header class="greet">
        <span class="avatar">${avatar}</span>
        <span class="greet__text"><small>Welcome back</small><b>Hi, ${userName}</b></span>
        <span class="chip-local">LOCAL MODE</span>
      </header>

      <div class="hero">
        <i class="hero__glow"></i>
        <div class="hero__top">
          <span>Total balance</span>
          <span class="eye"><i class="eye__on"></i><span class="eye__open">👁</span><span class="eye__closed">🙈</span></span>
        </div>
        <div class="hero__balance">${money('$1,910.50', { mask: '••••••', next: '$1,892.00' })}</div>
        <div class="fx"><i class="fx__on"></i><span class="fx__label">USD ⇄ VES ·</span>${money('≈ Bs. 69,733.25', { mask: '••••••', next: '≈ Bs. 69,058.00' })}</div>
        <div class="hero__pills">
          <span class="pill"><small>INCOME</small><b class="is-lime">${money('+$850.00')}</b></span>
          <span class="pill"><small>EXPENSES</small><b class="is-pink">${money('-$189.50', { next: '-$208.00' })}</b></span>
        </div>
      </div>

      <div class="list-head"><b>Recent activity</b><span>See all</span></div>
      <div class="txs">
        <div class="tx-new"><div class="tx tx--fresh">
          <span class="tx__ico" style="background:#fff0eb">☕</span>
          <span class="tx__text"><b>Specialty coffee</b><small class="is-saved">Just saved · USD</small></span>
          <span class="tx__amt is-negative">${money('-$18.50')}</span>
        </div></div>
        ${tx('💼', '#e9ddff', 'Bi-weekly salary', 'Salary · USD', '+$850.00', true)}
        ${tx('🛒', '#eef4ff', 'Weekly groceries', 'Groceries · USD', '-$142.50')}
        ${tx('⚡', '#eef4ff', 'Fiber internet', 'Utilities · USD', '-$35.00')}
      </div>
    </section>

    <section class="scr scr--goals">
      <p class="scr__kicker">GOALS &amp; DEBTS</p>
      <h3 class="scr__title">Plan your future</h3>

      <div class="goal goal--main">
        <i class="goal__on"></i>
        <div class="goal__row">
          <span class="goal__ico goal__ico--img"><img src="./cashea.png" alt="Cashea" class="goal__img" /></span>
          <span class="goal__text"><b>Cashea installments</b><small>3 bi-weekly quotas · 0% APR</small></span>
          <span class="goal__pct"><span class="goal-pct">60</span>%</span>
        </div>
        <div class="bar"><i class="bar__fill goal-fill"></i></div>
        <div class="goal__row goal__row--foot">
          <b>$<span class="goal-saved">180</span> / $300</b>
          <span class="contrib"><span class="contrib__a">Pay $60</span><span class="contrib__b">✓ $60 paid</span></span>
        </div>
      </div>

      <div class="goal">
        <div class="goal__row">
          <span class="goal__ico" style="background:#eef4ff">🛡️</span>
          <span class="goal__text"><b>Emergency fund (USDT)</b><small>Inflation-proof · $900 / $1,500</small></span>
          <span class="goal__pct is-green">60%</span>
        </div>
        <div class="bar"><i class="bar__fill" style="transform:scaleX(.6);background:#5d39ae"></i></div>
      </div>

      <div class="debt">
        <span><small>SAVINGS GOAL</small><b>Home power backup · 75%</b></span>
        <b class="is-lime">$120 left</b>
      </div>
    </section>

    <section class="scr scr--analytics">
      <div class="an-head">
        <span><p class="scr__kicker">INSIGHTS</p><h3 class="scr__title">This month</h3></span>
        <span class="chip-lime">+34% saved</span>
      </div>

      <div class="card donut-card">
        <svg class="donut" viewBox="0 0 150 150" aria-hidden="true">
          <circle cx="75" cy="75" r="54" fill="none" stroke="#eef4ff" stroke-width="20"/>
          ${DONUT.map(s => `<circle class="donut__seg" data-pct="${s.pct}" cx="75" cy="75" r="54" fill="none" stroke="${s.color}" stroke-width="20" pathLength="100" stroke-dasharray="0 100" stroke-dashoffset="${-s.offset}" transform="rotate(-90 75 75)"/>`).join('')}
          <text x="75" y="70" text-anchor="middle" class="donut__label">SPENT</text>
          <text x="75" y="91" text-anchor="middle" class="donut__value">$208</text>
        </svg>
        <ul class="legend">
          ${[['Groceries', '42%', '#5d39ae'], ['Utilities', '24%', '#a3d700'], ['Coffee shops', '18%', '#7653c8'], ['Transport', '16%', '#ff5a79']]
            .map(([name, pct, color]) => `<li><i style="background:${color}"></i>${name}<span>${pct}</span></li>`).join('')}
        </ul>
      </div>

      <div class="card">
        <b class="card__title">Income vs. expenses</b>
        <div class="bars">
          ${BARS.map(([month, income, spend]) => `
            <div class="bars__col">
              <div class="bars__pair"><i class="bars__bar" style="height:${income * 0.62}px"></i><i class="bars__bar is-lime" style="height:${spend * 0.62}px"></i></div>
              <small>${month}</small>
            </div>`).join('')}
        </div>
      </div>

      <div class="card tips-card">
        <div class="tips__head">
          <span class="tips__ico">✨</span>
          <b class="card__title">Smart strategies &amp; tips</b>
        </div>
        <div class="tips__list">
          <div class="tip tip--usdt">
            <span class="tip__ico">🪙</span>
            <div class="tip__body">
              <b>Protect surplus in USDT</b>
              <small>Move extra VES to USDT Earn (5–10% APY) to beat devaluation.</small>
            </div>
          </div>
          <div class="tip tip--micro">
            <span class="tip__ico">☕</span>
            <div class="tip__body">
              <b>Micro-expense alert · 18%</b>
              <small>Cut small daily treats by 40% to save $180/yr for goals.</small>
            </div>
          </div>
        </div>
      </div>
    </section>

    <div class="sheet-backdrop"></div>
    <section class="sheet">
      <i class="sheet__grip"></i>
      <h3>New expense</h3>
      <div class="amount">
        <div class="amount__value"><span class="amount__ph">$0.00</span><span class="amount__typed">${[...'$18.50'].map(c => `<i class="ch">${c}</i>`).join('')}</span></div>
        <div class="amount__cur"><span class="is-on">USD ($)</span><span>VES (Bs.)</span></div>
      </div>
      <b class="sheet__label">Category</b>
      <div class="cats">
        ${CATEGORIES.map(([id, emoji, label]) => `<span class="cat cat--${id}"><i class="cat__sel"></i><span>${emoji}</span>${label}</span>`).join('')}
      </div>
      <span class="save">Save transaction ✓</span>
    </section>

    <nav class="nav">
      <span class="tab tab--home">Home</span>
      <span class="tab">Activity</span>
      <span class="fab">+</span>
      <span class="tab tab--goals">Goals</span>
      <span class="tab tab--analytics">Insights</span>
    </nav>

    <i class="ripple"></i>
    <i class="cursor"><i></i></i>
  </div>`

export function createPhone(container, options = {}) {
  const el = document.createElement('div')
  el.className = 'phone'
  el.setAttribute('aria-hidden', 'true')
  el.innerHTML = buildMarkup(options)
  container.appendChild(el)

  const screen = el.querySelector('.screen')
  const q = selector => screen.querySelector(selector)
  const qa = selector => screen.querySelectorAll(selector)

  // Initialize sheet position cleanly with GSAP
  gsap.set(q('.sheet'), { autoAlpha: 0, yPercent: 100, y: 0 })

  function point(selector) {
    const target = q(selector)
    if (!target) return { x: 200, y: 400 }
    let x = target.offsetWidth / 2
    let y = target.offsetHeight / 2
    let node = target
    while (node && node !== screen) {
      x += node.offsetLeft
      y += node.offsetTop
      node = node.offsetParent
    }
    return { x, y }
  }

  const DEFAULTS = [
    ['.mask, .v2, .eye__closed, .eye__on, .fx__on, .scr--goals, .scr--analytics, .sheet-backdrop, .ch, .cat__sel, .contrib__b, .goal__on, .cursor, .ripple', { autoAlpha: 0 }],
    ['.tips-card, .tip', { autoAlpha: 0, y: 10 }],
    ['.real, .v1, .eye__open, .scr--home, .amount__ph, .contrib__a', { autoAlpha: 1 }],
    ['.sheet', { autoAlpha: 0, yPercent: 100, y: 0 }],
    ['.tx-new', { height: 0, autoAlpha: 0 }],
    ['.tab--home', { color: '#5d39ae' }],
    ['.tab--goals, .tab--analytics', { color: '#8e8b9e' }],
    ['.goal-pct', { innerText: 60 }],
    ['.goal-saved', { innerText: 180 }],
    ['.goal-fill', { scaleX: 0.60 }],
    ['.donut__seg', { attr: { 'stroke-dasharray': '0 100' } }],
    ['.bars__bar', { scaleY: 0 }],
    ['.fab, .save, .contrib, .eye, .fx', { scale: 1 }],
  ]

  function reset(duration = 0) {
    const timeline = gsap.timeline()
    for (const [selector, vars] of DEFAULTS) {
      timeline.to(qa(selector), { ...vars, duration, ease: 'power2.inOut', snap: 'innerText' in vars ? { innerText: 1 } : undefined }, 0)
    }
    return timeline
  }

  const cursor = q('.cursor')
  const ripple = q('.ripple')

  function showCursorAt(timeline, selector, at) {
    const { x, y } = point(selector)
    timeline.fromTo(cursor, { x, y: y + 50, autoAlpha: 0, scale: 0.8 }, { y, autoAlpha: 1, scale: 1, duration: 0.5, ease: 'power3.out' }, at)
  }

  function moveTo(timeline, selector, at, duration = 0.75) {
    const { x, y } = point(selector)
    timeline.to(cursor, { x, y, duration, ease: 'power2.inOut' }, at)
  }

  function tap(timeline, selector, at, pressed) {
    const { x, y } = point(selector)
    timeline
      .to(cursor, { scale: 0.75, duration: 0.09, ease: 'power2.out' }, at)
      .to(cursor, { scale: 1, duration: 0.22, ease: 'power2.out' }, at + 0.09)
      .fromTo(ripple, { x, y, scale: 0.35, autoAlpha: 1 }, { scale: 2.2, autoAlpha: 0, duration: 0.55, ease: 'power2.out' }, at)
    if (pressed) {
      timeline
        .to(q(pressed), { scale: 0.92, duration: 0.09, ease: 'power2.out' }, at)
        .to(q(pressed), { scale: 1, duration: 0.25, ease: 'power2.out' }, at + 0.09)
    }
  }

  function hideCursor(timeline, at) {
    timeline.to(cursor, { autoAlpha: 0, scale: 0.8, duration: 0.4, ease: 'power2.in' }, at)
  }

  reset()

  return { el, screen, q, qa, point, reset, showCursorAt, moveTo, tap, hideCursor }
}
