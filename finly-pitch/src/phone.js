import { gsap } from 'gsap'

// The Finly phone is a single persistent element beside the slides,
// gliding smoothly across the stage between scenes while its screen plays.

const money = (value, { next } = {}) => `
  <span class="money"><span class="real">${next ? `<span class="v1">${value}</span><span class="v2">${next}</span>` : value}</span></span>`

const tx = (icon, tint, title, sub, amount, bs, positive, extraClass = '') => `
  <div class="tx ${extraClass}">
    <span class="tx__ico" style="background:${tint}">${icon}</span>
    <span class="tx__text"><b>${title}</b><small>${sub}</small></span>
    <span class="tx__right">
      <span class="tx__amt${positive ? ' is-positive' : ''}">${money(amount)}</span>
      <small class="tx__bs">${bs}</small>
    </span>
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
        <span class="chip-local">BCV · 930 Bs/$</span>
      </header>

      <div class="hero">
        <i class="hero__glow"></i>
        <div class="hero__top">
          <span>Total balance</span>
          <span class="hero__rate">Auto-synced</span>
        </div>
        <div class="hero__balance">${money('$1,910.50', { next: '$1,892.00' })}</div>
        <div class="fx"><span class="fx__label">USD ⇄ VES ·</span>${money('≈ Bs. 1,776,765', { next: '≈ Bs. 1,759,560' })}</div>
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
          <span class="tx__right">
            <span class="tx__amt">-${'$'}18.50</span>
            <small class="tx__bs">≈ Bs. 17,205.00</small>
          </span>
        </div></div>
        ${tx('💼', '#e9ddff', 'Bi-weekly salary', 'Salary · USD', '+$850.00', '≈ Bs. 790,500.00', true)}
        ${tx('🛒', '#eef4ff', 'Weekly groceries', 'Groceries · USD', '-$142.50', '≈ Bs. 132,525.00')}
        ${tx('⚡', '#eef4ff', 'Fiber internet', 'Utilities · USD', '-$35.00', '≈ Bs. 32,550.00')}
      </div>
    </section>

    <section class="scr scr--activity">
      <div class="act-head">
        <h3 class="scr__title">Activity</h3>
        <span class="act-new">+ New</span>
      </div>

      <div class="act-search-row">
        <div class="search-box">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <span>Search transactions...</span>
        </div>
        <button class="filter-btn" type="button" aria-label="Filters">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="2" y1="14" x2="6" y2="14"/><line x1="10" y1="8" x2="14" y2="8"/><line x1="18" y1="16" x2="22" y2="16"/></svg>
          <i class="filter-badge">1</i>
        </button>
      </div>

      <div class="type-pills">
        <span class="tpill is-on">All</span>
        <span class="tpill">Expenses</span>
        <span class="tpill">Income</span>
        <span class="tpill">Transfers</span>
      </div>

      <div class="act-groups">
        <div class="act-day">TODAY</div>
        ${tx('☕', '#fff0eb', 'Specialty coffee', 'Coffee shops · 09:41', '-$18.50', '≈ Bs. 17,205.00', false, 'act-cafe')}
        ${tx('💼', '#e9ddff', 'Bi-weekly salary', 'Salary · Banesco', '+$850.00', '≈ Bs. 790,500.00', true, 'act-non-cafe')}

        <div class="act-day act-non-cafe">YESTERDAY</div>
        ${tx('🛒', '#eef4ff', 'Weekly groceries', 'Groceries · Cash', '-$142.50', '≈ Bs. 132,525.00', false, 'act-non-cafe')}
        ${tx('⚡', '#eef4ff', 'Fiber internet', 'Utilities · Banesco', '-$35.00', '≈ Bs. 32,550.00', false, 'act-non-cafe')}
        ${tx('🚕', '#eef4ff', 'City ride', 'Transport · Cash', '-$12.00', '≈ Bs. 11,160.00', false, 'act-non-cafe')}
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
          <span class="contrib"><span class="contrib__a">Add payment</span><span class="contrib__b">✓ $60 paid</span></span>
        </div>
      </div>

      <div class="goal">
        <div class="goal__row">
          <span class="goal__ico goal__ico--usdt"><img src="./usdt.png" alt="USDT" class="goal__img" /></span>
          <span class="goal__text"><b>USDT Savings</b><small>Savings goal · $900 / $1,500</small></span>
          <span class="goal__pct is-green">60%</span>
        </div>
        <div class="bar"><i class="bar__fill" style="transform:scaleX(.6);background:#26a17b"></i></div>
      </div>

      <div class="debt">
        <span><small>EMERGENCY FUND · 67%</small><b>3-month cushion · $700 / $1,050</b></span>
        <b class="is-lime">$350 left</b>
      </div>
    </section>

    <section class="scr scr--analytics">
      <div class="an-head">
        <span><p class="scr__kicker">INSIGHTS</p><h3 class="scr__title">Financial health</h3></span>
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
            <span class="tip__ico">🛡️</span>
            <div class="tip__body">
              <b>Emergency Fund · $1,050 target</b>
              <small>Calibrated to your $350/mo fixed costs (3-month cushion).</small>
            </div>
          </div>
          <div class="tip tip--micro">
            <span class="tip__ico">💡</span>
            <div class="tip__body">
              <b>50 / 30 / 20 Rule · +$500 surplus</b>
              <small>$250 needs · $150 goals &amp; savings · $100 personal.</small>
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

    <div class="filter-backdrop"></div>
    <section class="filter-sheet">
      <i class="sheet__grip"></i>
      <div class="fs-head">
        <h3>Filter activity</h3>
        <span class="fs-reset">Reset</span>
      </div>
      <div class="fs-sec">
        <small>CURRENCY</small>
        <div class="fs-chips">
          <span class="fchip is-on">All</span><span class="fchip">USD ($)</span><span class="fchip">VES (Bs.)</span><span class="fchip">USDT (₮)</span>
        </div>
      </div>
      <div class="fs-sec">
        <small>PERIOD</small>
        <div class="fs-chips">
          <span class="fchip is-on">This month</span><span class="fchip">Last 7 days</span><span class="fchip">Last month</span>
        </div>
      </div>
      <div class="fs-sec">
        <small>ACCOUNT</small>
        <div class="fs-chips">
          <span class="fchip is-on">All</span><span class="fchip">Banesco</span><span class="fchip">Binance</span><span class="fchip">Cash</span>
        </div>
      </div>
      <div class="fs-sec">
        <small>CATEGORY</small>
        <div class="fs-chips">
          <span class="fchip">🛒 Groceries</span><span class="fchip fchip--cafe">☕ Coffee<i class="fchip__sel"></i></span><span class="fchip">⚡ Utilities</span>
        </div>
      </div>
      <div class="fs-sec">
        <small>SORT BY</small>
        <div class="fs-chips">
          <span class="fchip is-on">Newest</span><span class="fchip">Highest</span><span class="fchip">Lowest</span>
        </div>
      </div>
      <span class="filter-apply">Apply filters ✓</span>
    </section>

    <div class="pay-backdrop"></div>
    <section class="pay-sheet">
      <i class="sheet__grip"></i>
      <h3>Pay Cashea debt</h3>
      <div class="amount pay-amount">
        <div class="amount__value"><span class="pay-ph">$0.00</span><span class="amount__typed">${[...'$60.00'].map(c => `<i class="pay-ch">${c}</i>`).join('')}</span></div>
        <div class="amount__cur"><span class="is-on">USD ($)</span></div>
      </div>
      <p class="pay-meta">Remaining balance: <b>$120.00 → $60.00</b></p>
      <span class="pay-confirm">Confirm payment ✓</span>
    </section>

    <nav class="nav">
      <span class="tab tab--home">Home</span>
      <span class="tab tab--activity">Activity</span>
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

  // Initialize sheets cleanly with GSAP
  gsap.set([q('.sheet'), q('.filter-sheet'), q('.pay-sheet')], { autoAlpha: 0, yPercent: 100, y: 0 })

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
    ['.v2, .scr--activity, .scr--goals, .scr--analytics, .sheet-backdrop, .filter-backdrop, .pay-backdrop, .ch, .pay-ch, .cat__sel, .fchip__sel, .filter-badge, .contrib__b, .goal__on, .cursor, .ripple', { autoAlpha: 0 }],
    ['.tips-card, .tip', { autoAlpha: 0, y: 10 }],
    ['.v1, .scr--home, .amount__ph, .pay-ph, .contrib__a, .act-non-cafe', { autoAlpha: 1 }],
    ['.sheet, .filter-sheet, .pay-sheet', { autoAlpha: 0, yPercent: 100, y: 0 }],
    ['.tx-new', { height: 0, autoAlpha: 0 }],
    ['.tab--home', { color: '#5d39ae' }],
    ['.tab--activity, .tab--goals, .tab--analytics', { color: '#8e8b9e' }],
    ['.goal-pct', { innerText: 60 }],
    ['.goal-saved', { innerText: 180 }],
    ['.goal-fill', { scaleX: 0.60 }],
    ['.donut__seg', { attr: { 'stroke-dasharray': '0 100' } }],
    ['.bars__bar', { scaleY: 0 }],
    ['.fab, .save, .contrib, .filter-btn, .filter-apply, .pay-confirm', { scale: 1 }],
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
