import { gsap } from 'gsap'

// The four scenes of the Finly investor pitch:
// 01 Problem -> 02 Transactions (Add + Activity & Filters at 930 Bs/$) -> 03 Growth (Insights -> Goals & Debt Payment) -> 04 Finly (Promo Finale).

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

// Scene 01: calm ambient float on the problem diagram and cards.
function problemLoop(_phone, section) {
  const breathe = { repeat: -1, yoyo: true, ease: 'sine.inOut' }
  const timeline = gsap.timeline()
  const visual = section.querySelector('.problem-img')
  const cards = section.querySelectorAll('.problem-card')
  if (visual) timeline.fromTo(visual, { y: 0 }, { y: -8, duration: 3.2, ...breathe }, 0.7)
  if (cards.length) timeline.fromTo(cards, { y: 0 }, { y: -5, duration: 2.8, ...breathe }, 0.7)
  return timeline
}

// Scene 02: add $18.50 coffee on Home (930 Bs/$), then open Activity and filter by Coffee.
function createLoop(phone) {
  const q = phone.q
  const timeline = gsap.timeline({ repeat: -1, repeatDelay: 0.5 })
  const updated = [phone.qa('.v2')]
  const previous = [phone.qa('.v1')]
  const goTo = (from, to, tab, at) => {
    timeline
      .to(q(from), { autoAlpha: 0, duration: 0.35 }, at)
      .fromTo(q(to), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' }, at + 0.05)
      .to(phone.qa('.tab--home, .tab--activity, .tab--goals, .tab--analytics'), { color: '#8e8b9e', duration: 0.25 }, at)
      .to(q(tab), { color: '#5d39ae', duration: 0.25 }, at)
  }

  // 1. Add transaction on Home
  phone.showCursorAt(timeline, '.txs', 0)
  phone.moveTo(timeline, '.fab', 0.45, 0.7)
  phone.tap(timeline, '.fab', 1.2, '.fab')
  timeline
    .to(q('.sheet-backdrop'), { autoAlpha: 1, duration: 0.35 }, 1.25)
    .to(q('.sheet'), { autoAlpha: 1, yPercent: 0, y: 0, duration: 0.55, ease: 'power3.out' }, 1.25)

  phone.moveTo(timeline, '.amount', 1.85, 0.45)
  timeline
    .to(q('.amount__ph'), { autoAlpha: 0, duration: 0.12 }, 2.2)
    .to(phone.qa('.ch'), { autoAlpha: 1, duration: 0.07, stagger: 0.1 }, 2.25)

  phone.moveTo(timeline, '.cat--cafe', 3.0, 0.55)
  phone.tap(timeline, '.cat--cafe', 3.6)
  timeline.to(q('.cat--cafe .cat__sel'), { autoAlpha: 1, duration: 0.18 }, 3.65)

  phone.moveTo(timeline, '.save', 3.95, 0.55)
  phone.tap(timeline, '.save', 4.55, '.save')
  timeline
    .to(q('.sheet'), { autoAlpha: 0, yPercent: 100, y: 0, duration: 0.45, ease: 'power3.in' }, 4.7)
    .to(q('.sheet-backdrop'), { autoAlpha: 0, duration: 0.35 }, 4.75)
    .to(q('.tx-new'), { height: 74, autoAlpha: 1, duration: 0.55, ease: 'power3.out' }, 5.1)
    .to(previous, { autoAlpha: 0, duration: 0.3 }, 5.15)
    .to(updated, { autoAlpha: 1, duration: 0.3 }, 5.15)
    .set([phone.qa('.ch'), q('.cat--cafe .cat__sel')], { autoAlpha: 0 }, 5.3)
    .set(q('.amount__ph'), { autoAlpha: 1 }, 5.3)

  // 2. Switch to Activity tab & open Filter drawer
  phone.moveTo(timeline, '.tab--activity', 6.3, 0.7)
  phone.tap(timeline, '.tab--activity', 7.05)
  goTo('.scr--home', '.scr--activity', '.tab--activity', 7.1)

  phone.moveTo(timeline, '.filter-btn', 7.75, 0.6)
  phone.tap(timeline, '.filter-btn', 8.4, '.filter-btn')
  timeline
    .to(q('.filter-backdrop'), { autoAlpha: 1, duration: 0.35 }, 8.45)
    .to(q('.filter-sheet'), { autoAlpha: 1, yPercent: 0, y: 0, duration: 0.55, ease: 'power3.out' }, 8.45)

  phone.moveTo(timeline, '.fchip--cafe', 9.05, 0.55)
  phone.tap(timeline, '.fchip--cafe', 9.65)
  timeline.to(q('.fchip--cafe .fchip__sel'), { autoAlpha: 1, duration: 0.18 }, 9.7)

  phone.moveTo(timeline, '.filter-apply', 10.0, 0.55)
  phone.tap(timeline, '.filter-apply', 10.6, '.filter-apply')
  timeline
    .to(q('.filter-sheet'), { autoAlpha: 0, yPercent: 100, y: 0, duration: 0.45, ease: 'power3.in' }, 10.75)
    .to(q('.filter-backdrop'), { autoAlpha: 0, duration: 0.35 }, 10.8)
    .to(q('.filter-badge'), { autoAlpha: 1, duration: 0.25 }, 10.9)
    .to(phone.qa('.act-non-cafe'), { autoAlpha: 0, height: 0, margin: 0, paddingTop: 0, paddingBottom: 0, duration: 0.4, ease: 'power2.inOut' }, 10.95)

  phone.hideCursor(timeline, 11.4)

  // 3. Return cleanly to Home for next loop
  goTo('.scr--activity', '.scr--home', '.tab--home', 13.4)
  timeline
    .set(q('.tx-new'), { height: 0, autoAlpha: 0 }, 13.95)
    .set(updated, { autoAlpha: 0 }, 13.95)
    .set(previous, { autoAlpha: 1 }, 13.95)
    .set([q('.filter-badge'), q('.fchip--cafe .fchip__sel')], { autoAlpha: 0 }, 13.95)
    .set(phone.qa('.act-non-cafe'), { clearProps: 'height,margin,paddingTop,paddingBottom', autoAlpha: 1 }, 13.95)
    .to({}, { duration: 0.2 }, 14.0)

  return timeline
}

// Scene 03: open Insights first (donut, bars, calibrated tips), then Goals & Debts and pay a Cashea quota.
function growLoop(phone) {
  const q = phone.q
  const timeline = gsap.timeline({ repeat: -1, repeatDelay: 0.5 })
  const goTo = (from, to, tab, at) => {
    timeline
      .to(q(from), { autoAlpha: 0, duration: 0.35 }, at)
      .fromTo(q(to), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' }, at + 0.05)
      .to(phone.qa('.tab--home, .tab--activity, .tab--goals, .tab--analytics'), { color: '#8e8b9e', duration: 0.25 }, at)
      .to(q(tab), { color: '#5d39ae', duration: 0.25 }, at)
  }

  // 1. Open Insights first
  phone.showCursorAt(timeline, '.hero', 0)
  phone.moveTo(timeline, '.tab--analytics', 0.45, 0.75)
  phone.tap(timeline, '.tab--analytics', 1.25)
  goTo('.scr--home', '.scr--analytics', '.tab--analytics', 1.3)

  phone.qa('.donut__seg').forEach((seg, i) => {
    timeline.to(seg, { attr: { 'stroke-dasharray': `${seg.dataset.pct} 100` }, duration: 0.8, ease: 'power2.inOut' }, 1.45 + i * 0.12)
  })
  timeline
    .to(phone.qa('.bars__bar'), { scaleY: 1, duration: 0.7, stagger: 0.05, ease: 'power3.out' }, 1.85)
    .fromTo(q('.tips-card'), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' }, 2.35)
    .fromTo(phone.qa('.tip'), { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.14, ease: 'power3.out' }, 2.5)

  // 2. Switch to Goals & Debts and open Pay Debt modal
  phone.moveTo(timeline, '.tab--goals', 4.6, 0.75)
  phone.tap(timeline, '.tab--goals', 5.4)
  goTo('.scr--analytics', '.scr--goals', '.tab--goals', 5.45)

  phone.moveTo(timeline, '.contrib', 6.1, 0.65)
  phone.tap(timeline, '.contrib', 6.8, '.contrib')
  timeline
    .to(q('.pay-backdrop'), { autoAlpha: 1, duration: 0.35 }, 6.85)
    .to(q('.pay-sheet'), { autoAlpha: 1, yPercent: 0, y: 0, duration: 0.55, ease: 'power3.out' }, 6.85)

  phone.moveTo(timeline, '.pay-amount', 7.4, 0.45)
  timeline
    .to(q('.pay-ph'), { autoAlpha: 0, duration: 0.12 }, 7.75)
    .to(phone.qa('.pay-ch'), { autoAlpha: 1, duration: 0.07, stagger: 0.1 }, 7.8)

  phone.moveTo(timeline, '.pay-confirm', 8.4, 0.55)
  phone.tap(timeline, '.pay-confirm', 9.0, '.pay-confirm')
  timeline
    .to(q('.pay-sheet'), { autoAlpha: 0, yPercent: 100, y: 0, duration: 0.45, ease: 'power3.in' }, 9.15)
    .to(q('.pay-backdrop'), { autoAlpha: 0, duration: 0.35 }, 9.2)
    .to(q('.goal-pct'), { innerText: 80, snap: { innerText: 1 }, duration: 0.9, ease: 'power2.out' }, 9.35)
    .to(q('.goal-saved'), { innerText: 240, snap: { innerText: 1 }, duration: 0.9, ease: 'power2.out' }, 9.35)
    .to(q('.goal-fill'), { scaleX: 0.80, duration: 0.9, ease: 'power3.out' }, 9.35)
    .to(q('.contrib__a'), { autoAlpha: 0, duration: 0.2 }, 9.35)
    .to(q('.contrib__b'), { autoAlpha: 1, duration: 0.2 }, 9.35)
    .to(q('.goal__on'), { autoAlpha: 1, duration: 0.25 }, 9.35)
    .set(phone.qa('.pay-ch'), { autoAlpha: 0 }, 9.5)
    .set(q('.pay-ph'), { autoAlpha: 1 }, 9.5)

  phone.hideCursor(timeline, 10.2)

  // 3. Reset cleanly for next loop
  goTo('.scr--goals', '.scr--home', '.tab--home', 12.2)
  timeline
    .set(phone.qa('.donut__seg'), { attr: { 'stroke-dasharray': '0 100' } }, 12.8)
    .set(phone.qa('.bars__bar'), { scaleY: 0 }, 12.8)
    .set([q('.tips-card'), phone.qa('.tip')], { autoAlpha: 0, y: 10 }, 12.8)
    .set(q('.goal-pct'), { innerText: 60 }, 12.8)
    .set(q('.goal-saved'), { innerText: 180 }, 12.8)
    .set(q('.goal-fill'), { scaleX: 0.60 }, 12.8)
    .set([q('.contrib__b'), q('.goal__on')], { autoAlpha: 0 }, 12.8)
    .set(q('.contrib__a'), { autoAlpha: 1 }, 12.8)
    .to({}, { duration: 0.2 }, 12.8)

  return timeline
}

// Scene 04: gentle ambient glow on the promotional Finly brand lockup.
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
    problem:
      'Let me ask you a simple question: Do you know exactly where your money went last month?\n\nFor many people in Venezuela, answering that question is not easy. We receive money in dollars, pay for groceries in bolívares, save in USDT, and deal with exchange rates that change every single day. We have money in different bank accounts, digital wallets, and sometimes even under our mattresses.\n\nBut the problem is not just managing different currencies. It\'s managing our daily financial decisions. A coffee here, a delivery there, a forgotten subscription, a payment through Cashea. Small expenses become big problems when we don\'t keep track of them. And at the end of the month, we ask ourselves the same question: Where did all my money go?\n\nSome people use complicated Excel spreadsheets. Others use their phone\'s notes. And many simply try to remember everything. Managing your money shouldn\'t be another full-time job.',
    transactions:
      'That\'s why I created Finly, a personal finance app designed to make managing your money simple, fast, and accessible.\n\nImagine you\'re at a supermarket. You pay in bolívares, open Finly, enter the amount, select a category, and you\'re done. In just a few seconds, your expense is recorded, your balance is updated, and the amount is converted using the corresponding exchange rate. You can manage your dollars, bolívares, USDT, cash, and bank accounts — all in one place.\n\nBut recording expenses is only the beginning. With Finly, you can explore your financial activity using dynamic filters. Want to know how much you spent on food this month? Just select the category. Want to see how much money you spent from a specific bank account? Select the account.\n\nNo complicated spreadsheets. No manual calculations. No wasted time. Less time managing your money. More time enjoying it.',
    growth:
      'However, knowing where your money goes is not enough. What really matters is knowing what to do with it.\n\nFinly helps you understand your financial health through simple statistics, visual reports, and practical financial tips. You can discover your spending habits, compare your income and expenses, and identify opportunities to save more money.\n\nHave you ever wanted to build an emergency fund, buy a car, travel, or start your own business? With Finly, you can create savings goals, track your progress, and see how close you are to achieving them. You can also register your debts, track how much you have already paid, and know how much you still owe.\n\nAnd the best part is that you don\'t need to be a financial expert. Finly guides you step by step, helping you develop better financial habits at your own pace. As your financial knowledge grows, Finly grows with you. Because financial education should not be a privilege. It should be accessible to everyone.',
    promo:
      'In Venezuela, we have learned how to adapt to economic uncertainty, changing currencies, and financial challenges. But adapting should not mean living without control over our money.\n\nI believe that everyone deserves to understand their finances, regardless of how much they earn, where they live, or how much they know about money.\n\nFinly is more than an expense tracker. It\'s a financial companion designed for our reality, our challenges, and our ambitions. Because earning money is important. Knowing how to manage it is even more important.\n\nYour money. Your control. Your future.',
  },
  daniela: {
    problem:
      'Hello, sharks! Let me start with a question: Have you ever reached the end of the month and wondered where all your money went? This is a common problem. Many people struggle to organize their finances. They receive money, pay their expenses, but they don\'t really know how much they spend, where their money goes, or how much they can actually save. That\'s why I created Finly, a personal finance app designed to help people understand and improve their financial habits. But Finly is more than just an expense tracker. It doesn\'t only record your money movements; it uses that information to help you make better financial decisions.',
    transactions:
      'Here\'s how it works: you log your income and expenses, and organize everything into categories. That way, you get a clear view of your spending and your available balance.',
    growth:
      'Plus, you can visualize all this data through charts to see where and when you spend the most, and easily compare across different categories or timeframes—like, months, quarters, etc. But one of our most important features is savings planning. You can set financial goals, decide how much you want to save, and track your progress. Finly also helps you identify spending habits, create a plan to cut back on expenses, and stay on top of paying off debt. In addition, financial education is built right into the app, with helpful tips and simple explanations to help you understand your financial situation.',
    promo:
      'Now, you might be wondering: how much would it cost to bring this idea to life? We plan to start with an MVP—or Minimum Viable Product—which is the first functional version of the app with just the core features. This lets us launch quickly, test it with real users, and improve it based on their feedback. We estimate an initial investment of $6,000 to $8,000, with about three months of development. To monetize, we\'ll use a freemium business model: the basic version will be free, while a premium subscription at $2.99 a month will unlock deeper analytics, advanced insights, and extra planning tools. To put that into perspective, with just 500 premium subscribers, we\'d generate nearly $1,500 in monthly revenue. We believe Finly is worth investing in because it addresses a real everyday problem. People don\'t just need to know how much money they have; they need to understand how to manage it. Our goal is to make financial organization simple, accessible, and useful for everyone. Finly: Understand your money. Improve your future. Thank you and I’m ready for your questions!',
  },
}

const PROBLEM_ICONS = {
  coffee: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#bef532" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" x2="6" y1="2" y2="4"/><line x1="10" x2="10" y1="2" y2="4"/><line x1="14" x2="14" y1="2" y2="4"/></svg>`,
  card: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#bef532" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/></svg>`,
  leaks: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#bef532" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>`,
}

/* ---------------------------------- scenes ----------------------------------- */

export function getScenes(speaker = getSpeaker()) {
  const isDaniela = speaker === 'daniela'
  const notes = NOTES[isDaniela ? 'daniela' : 'anyelo']

  return [
    {
      id: 'problem',
      guides: [
        'Different currencies',
        'Many accounts',
        'Variable exchange rates',
        'Financial decisions',
        'Complicated spreadsheets',
      ],
      rail: '01 Problem',
      phone: { hidden: true },
      loop: problemLoop,
      markup: () => `
        <div class="problem-slide">
          <div class="copy copy--problem">
            <p class="kicker kicker--pill">THE FINANCIAL REALITY</p>
            <h1 class="problem-title">You earn money.<br><em>But where does it go?</em></h1>
            <p class="lede">For most people, tracking money is a challenge, especially in Latin America, where we handle multiple currencies, accounts and constant exchange-rate changes.</p>
            <div class="problem-cards">
              <div class="problem-card">
                <span class="problem-card__ico">${PROBLEM_ICONS.coffee}</span>
                <p><b>Invisible expenses</b><small>Small purchases and subscriptions add up.</small></p>
              </div>
              <div class="problem-card">
                <span class="problem-card__ico">${PROBLEM_ICONS.card}</span>
                <p><b>Debt blindness</b><small>It’s hard to know how much we owe and when to pay.</small></p>
              </div>
              <div class="problem-card">
                <span class="problem-card__ico">${PROBLEM_ICONS.leaks}</span>
                <p><b>Money leaks</b><small>Fees and exchange rates quietly eat away our money.</small></p>
              </div>
            </div>
          </div>
          <div class="problem-visual">
            <img src="./problems.png" alt="Multiple currencies and invisible expenses leading to unknown real balance" class="problem-img" />
          </div>
        </div>`,
      notes: notes.problem,
    },
    {
      id: 'transactions',
      guides: [
        'Simple, fast and accessible',
        'Track your money',
        'Financial activity',
        'No manual calculations',
      ],
      rail: '02 Transactions',
      side: 'right',
      phone: { x: -410, rotationY: 10, scale: 1 },
      loop: createLoop,
      kicker: 'Step 01 · Effortless tracking',
      title: 'Create Your Transactions',
      lede: 'Log expenses in seconds with auto-synced Bs. equivalents, then search and filter every movement by day or category.',
      checks: [
        { label: 'One tap from the + button', at: 1.25 },
        { label: 'Live exchange rate updates', at: 5.15 },
        { label: 'Search & filter activity by day or category', at: 7.1 },
      ],
      notes: notes.transactions,
    },
    {
      id: 'growth',
      guides: [
        'Decisions',
        'Financial Health',
        'Spending habits',
        'Savings goals',
      ],
      rail: '03 Growth',
      side: 'left',
      phone: { x: 410, rotationY: -10, scale: 1 },
      loop: growLoop,
      kicker: 'Step 02 · Insights &amp; goals',
      title: 'Grow Your Future',
      lede: 'Understand where your money goes, get calibrated budgeting strategies, and track every savings goal or debt.',
      checks: [
        { label: 'Spending breakdown & monthly trend', at: 1.45 },
        { label: 'Insights & tips to improve your financial health', at: 2.5 },
        { label: 'Pay debts & fund your savings goals', at: 9.35 },
      ],
      outro: 'Understand your money. Improve your future.',
      notes: notes.growth,
    },
    {
      id: 'promo',
      guides: [
        'Venezuela',
        'Understand your finances',
        'Your financial companion',
        'Control your money. Understand your future',
      ],
      rail: '04 Finly',
      phone: { hidden: true },
      loop: promoLoop,
      markup: () => `
        <div class="promo">
          <div class="promo__glow" aria-hidden="true"></div>
          <div class="promo__lockup">
            <img src="./finly-logo.svg" alt="Finly logo" class="promo__icon" />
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
