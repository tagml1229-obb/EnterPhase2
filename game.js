// 용사님, 2페이즈 들어갑니다! — multi-stage prototype
const COLS = 7, ROWS = 6;
const BOSS_POS = { x: 3, y: 0 };
let FAST = false; // test hook: skip animation delays

// ================= DATA =================
const CARD_LIB = {
  probe: { name: '간보기 찌르기', speed: 2, dmg: 2, cd: 0, shape: 'single', area: '1칸' },
  sweep: { name: '가로 베기', speed: 3, dmg: 5, cd: 1, shape: 'row', area: '가로 한 줄' },
  smash: { name: '내려찍기', speed: 4, dmg: 6, cd: 1, shape: 'col', area: '세로 한 줄' },
  wave: { name: '충격파', speed: 3, dmg: 7, cd: 2, shape: 'sq', area: '3×3' },
  quick: { name: '번개 찌르기', speed: 6, dmg: 4, cd: 2, shape: 'single', area: '1칸' },
  pin: { name: '그림자 속박', speed: 7, dmg: 3, cd: 2, shape: 'single', area: '1칸' },
  ring: { name: '고리 폭발', speed: 4, dmg: 6, cd: 2, shape: 'ring', area: '목표 주변 8칸 (가운데 안전)' },
  xdiag: { name: '대각 베기', speed: 5, dmg: 5, cd: 1, shape: 'x', area: 'X자 대각선' },
  row2: { name: '꼬리 휩쓸기', speed: 4, dmg: 5, cd: 2, shape: 'row2', area: '가로 두 줄' },
  ult: { name: '필살: 멸망의 십자', speed: 5, dmg: 12, cd: 4, shape: 'cross', area: '십자(가로+세로)', phase: 2 },
};

// habit types: potion, learn, retreat, heal, guard, meteor
function habitText(h, hero) {
  switch (h.type) {
    case 'potion': return `HP ${h.at} 이하가 되면 포션 사용 (+${h.amount})`;
    case 'learn': return '직전 턴에 본 패턴은 속도와 상관없이 피함';
    case 'retreat': return `HP ${h.at} 이하면 공격하지 않고 보스에게서 멀어짐`;
    case 'heal': return `보스 공격을 피하지 않은 턴엔 HP 비율이 가장 낮은 파티원 회복 (+${h.amount})`;
    case 'guard': return `HP 절반 이하일 때 [철벽]: 다음 보스 턴 받는 피해 절반 (쿨 ${h.cd}턴)`;
    case 'meteor': return `보스가 사거리 안이면 [메테오]: 피해 ${h.dmg} (쿨 ${h.cd}턴)`;
  }
}

const STAGES = [
  {
    name: '숲의 수호자 그라운', boss: '🐲', bossHp: 56, phase2: 28, hand: [2, 3], deaths: 0,
    cards: ['probe', 'sweep', 'smash', 'wave', 'quick', 'ult'],
    party: [
      { name: '빛의검_민수', emoji: '🧝', role: '검사 · 뉴비', hp: 40, atk: 7, range: 1, reaction: 4, reactionPublic: false, potions: 1, x: 3, y: 5,
        habits: [{ type: 'potion', at: 10, amount: 15, public: true }, { type: 'learn', public: false }] },
    ],
    intro: '첫 업무야. 뉴비 한 명이야. 죽이지만 말고, 재밌게 져 줘.',
    stars: [
      { t: '긴장감 60 이상', f: R => R.bars.tension >= 60 },
      { t: '쾌적함 60 이상', f: R => R.bars.comfort >= 60 },
      { t: '자연스러움 60 이상', f: R => R.bars.natural >= 60 },
    ],
  },
  {
    name: '얼음 골렘 프로스', boss: '🗿', bossHp: 63, phase2: 30, hand: [2, 3], deaths: 0,
    cards: ['probe', 'sweep', 'smash', 'ring', 'quick', 'pin', 'xdiag', 'ult'],
    party: [
      { name: '랭커_K', emoji: '🥷', role: '암살자 · 고인물', hp: 45, atk: 9, range: 1, reaction: 6, reactionPublic: false, potions: 2, x: 3, y: 5,
        habits: [{ type: 'potion', at: 12, amount: 15, public: true }, { type: 'retreat', at: 20, public: false }] },
    ],
    intro: '이번엔 랭커야. 웬만한 패턴은 다 피해. 맞히려면 빠른 패턴을 쓰거나 몰아넣어야 할 거야. 근데 몰아넣으면 억까라고 하겠지?',
    stars: [
      { t: '용사 HP 30% 이하로 클리어', f: R => R.avgRatio <= 0.3 },
      { t: '쾌적함 60 이상', f: R => R.bars.comfort >= 60 },
      { t: '숨겨진 정보 모두 발견', f: R => R.allRevealed },
    ],
  },
  {
    name: '사막의 왕 스콜피온', boss: '🦂', bossHp: 80, phase2: 40, hand: [2, 3], deaths: 0,
    cards: ['probe', 'sweep', 'smash', 'wave', 'quick', 'row2', 'ult'],
    party: [
      { name: '탱탱볼', emoji: '🤺', role: '전사', hp: 45, atk: 6, range: 1, reaction: 3, reactionPublic: true, potions: 1, x: 2, y: 5,
        habits: [{ type: 'potion', at: 12, amount: 15, public: true }] },
      { name: '명사수', emoji: '🏹', proj: '➶', role: '궁수 · 사거리 3', hp: 30, atk: 5, range: 3, reaction: 5, reactionPublic: false, potions: 0, x: 4, y: 5,
        habits: [{ type: 'learn', public: false }] },
    ],
    intro: '듀오 파티야. 둘 다 살려서 보내야 해. 한 명만 죽어도 끝이야.',
    stars: [
      { t: '두 명 모두 HP 50% 이하로 클리어', f: R => R.heroes.every(h => h.hp / h.max <= 0.5) },
      { t: '긴장감 70 이상', f: R => R.bars.tension >= 70 },
      { t: '쾌적함 60 이상', f: R => R.bars.comfort >= 60 },
    ],
  },
  {
    name: '망령 기사 듀란', boss: '💀', bossHp: 84, phase2: 42, hand: [2, 3], deaths: 2,
    cards: ['probe', 'sweep', 'smash', 'xdiag', 'quick', 'ring', 'ult'],
    party: [
      { name: '불꽃주먹', emoji: '🥊', role: '격투가', hp: 38, atk: 8, range: 1, reaction: 4, reactionPublic: false, potions: 1, x: 2, y: 5,
        habits: [{ type: 'potion', at: 10, amount: 12, public: false }] },
      { name: '별빛', emoji: '🧙', proj: '✦', role: '마법사 · 사거리 3', hp: 26, atk: 5, range: 3, reaction: 3, reactionPublic: true, potions: 0, x: 4, y: 5,
        habits: [{ type: 'meteor', dmg: 14, cd: 4, public: true }] },
    ],
    intro: '여기부턴 <b>데스카운트</b>가 있어. 유저가 죽어도 몇 번은 부활해. 한 번쯤 죽였다 살리는 게 오히려 명승부가 되기도 하지. 근데 다 쓰고 또 죽이면 끝이야.',
    stars: [
      { t: '데스카운트를 정확히 1회 사용 (극적인 부활)', f: R => R.deathsUsed === 1 },
      { t: '긴장감 70 이상', f: R => R.bars.tension >= 70 },
      { t: '자연스러움 65 이상', f: R => R.bars.natural >= 65 },
    ],
  },
  {
    name: '화산의 군주 이그니스', boss: '👹', bossHp: 110, phase2: 55, hand: [3, 4], deaths: 1,
    cards: ['probe', 'sweep', 'smash', 'wave', 'quick', 'row2', 'xdiag', 'ult'],
    party: [
      { name: '철벽', emoji: '🛡️', role: '탱커', hp: 55, atk: 4, range: 1, reaction: 2, reactionPublic: true, potions: 0, x: 3, y: 4,
        habits: [{ type: 'guard', cd: 3, public: false }] },
      { name: '폭딜', emoji: '🧙', proj: '✦', role: '딜러 · 사거리 3', hp: 28, atk: 7, range: 3, reaction: 5, reactionPublic: false, potions: 0, x: 2, y: 5,
        habits: [{ type: 'meteor', dmg: 14, cd: 4, public: true }] },
      { name: '천사', emoji: '😇', proj: '✧', role: '힐러 · 사거리 2', hp: 30, atk: 3, range: 2, reaction: 4, reactionPublic: true, potions: 0, x: 4, y: 5,
        habits: [{ type: 'heal', amount: 8, public: true }] },
    ],
    intro: '3인 파티야. 각자 스킬이 있고 정해진 방식대로 써. 힐러는 공격을 피하지 않은 턴에만 힐을 하니까, 힐러를 어떻게 다루느냐가 핵심이야.',
    stars: [
      { t: '힐러가 5회 이상 회복', f: R => R.heals >= 5 },
      { t: '데스카운트 사용 없이 클리어', f: R => R.deathsUsed === 0 },
      { t: '긴장감 65 이상', f: R => R.bars.tension >= 65 },
    ],
  },
  {
    name: '심연의 마왕 녹스', boss: '😈', bossHp: 120, phase2: 60, hand: [3, 4], deaths: 1, turnLimit: 18,
    cards: ['probe', 'sweep', 'smash', 'wave', 'pin', 'ring', 'row2', 'xdiag', 'ult'],
    party: [
      { name: '고인물탱', emoji: '🛡️', role: '탱커', hp: 50, atk: 5, range: 1, reaction: 3, reactionPublic: false, potions: 1, x: 3, y: 4,
        habits: [{ type: 'guard', cd: 3, public: false }, { type: 'potion', at: 12, amount: 15, public: true }] },
      { name: '저격장인', emoji: '🏹', proj: '➶', role: '궁수 · 사거리 3', hp: 30, atk: 6, range: 3, reaction: 6, reactionPublic: false, potions: 0, x: 1, y: 5,
        habits: [{ type: 'learn', public: false }] },
      { name: '힐무새', emoji: '😇', proj: '✧', role: '힐러 · 사거리 2', hp: 32, atk: 3, range: 2, reaction: 4, reactionPublic: false, potions: 0, x: 5, y: 5,
        habits: [{ type: 'heal', amount: 10, public: true }] },
    ],
    intro: '마지막은 고인물 파티야. 정보는 거의 숨겨져 있고, <b>인내심</b>도 짧아. 18턴 안에 못 깨면 지루하다고 나가버려.',
    stars: [
      { t: '세 지표 모두 60 이상', f: R => R.bars.tension >= 60 && R.bars.comfort >= 60 && R.bars.natural >= 60 },
      { t: '데스카운트 사용 없이 클리어', f: R => R.deathsUsed === 0 },
      { t: '15턴 이내 클리어', f: R => R.turns <= 15 },
    ],
  },
];

// ================= STATE =================
let S;
let stageIdx = 0;

function loadStars() { try { return JSON.parse(localStorage.getItem('ep2_stars') || '{}'); } catch { return {}; } }
function saveStars(i, n) { const s = loadStars(); s[i] = Math.max(s[i] || 0, n); localStorage.setItem('ep2_stars', JSON.stringify(s)); }

function startStage(i) {
  stageIdx = i;
  const st = STAGES[i];
  S = {
    st,
    turn: 1, phase: 1,
    bossHp: st.bossHp, bossMax: st.bossHp,
    heroes: st.party.map((p, idx) => ({
      ...p, idx, max: p.hp, alive: true, sx: p.x, sy: p.y,
      habits: p.habits.map(h => ({ ...h, revealed: h.public })),
      lo: p.reactionPublic ? p.reaction : 1, hi: p.reactionPublic ? p.reaction : 9,
      skillCd: 0, guardActive: false, dodged: false, newNote: false,
    })),
    bars: { tension: 30, comfort: 70, natural: 70 },
    cards: st.cards.map(id => ({ id, ...CARD_LIB[id], cdLeft: 0 })),
    queue: [], selected: null,
    lastTurnCards: new Set(),
    deathsLeft: st.deaths, deathsUsed: 0, heals: 0,
    busy: false, over: false,
  };
  document.getElementById('log').innerHTML = '';
  resetUnits();
  document.getElementById('stageTitle').textContent = `STAGE ${i + 1} · ${st.name}`;
  document.getElementById('bossName').textContent = st.boss + ' 보스';
  document.getElementById('p2mark').style.left = (st.phase2 / st.bossHp * 100) + '%';
  document.getElementById('starList').innerHTML = st.stars.map(s => `<li>${s.t}</li>`).join('');
  setPhaseTag();
  log(`전투 시작! 파티: ${S.heroes.map(h => h.emoji + ' <b>' + h.name + '</b>').join(', ')}`, 's');
  render();
}

// ================= HELPERS =================
const key = (x, y) => x + ',' + y;
const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const isBoss = (x, y) => x === BOSS_POS.x && y === BOSS_POS.y;
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const manh = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const clamp = v => Math.max(0, Math.min(100, v));
const sleep = ms => FAST ? Promise.resolve() : new Promise(r => setTimeout(r, ms));
const handSize = () => S.st.hand[S.phase - 1];
const alive = () => S.heroes.filter(h => h.alive);
const heroAt = (x, y) => S.heroes.find(h => h.alive && h.x === x && h.y === y);
const free = (x, y) => inBounds(x, y) && !isBoss(x, y) && !heroAt(x, y);
const habit = (h, type) => h.habits.find(x => x.type === type);

function areaOf(card, tx, ty) {
  const cells = [];
  const add = (x, y) => { if (inBounds(x, y) && !isBoss(x, y) && !cells.some(c => c.x === x && c.y === y)) cells.push({ x, y }); };
  switch (card.shape) {
    case 'single': add(tx, ty); break;
    case 'row': for (let x = 0; x < COLS; x++) add(x, ty); break;
    case 'row2': for (let x = 0; x < COLS; x++) { add(x, ty); add(x, ty + 1); } break;
    case 'col': for (let y = 0; y < ROWS; y++) add(tx, y); break;
    case 'sq': for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) add(tx + dx, ty + dy); break;
    case 'ring': for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (dx || dy) add(tx + dx, ty + dy); break;
    case 'x': for (let d = -7; d <= 7; d++) { add(tx + d, ty + d); add(tx + d, ty - d); } break;
    case 'cross': for (let x = 0; x < COLS; x++) add(x, ty); for (let y = 0; y < ROWS; y++) add(tx, y); break;
  }
  return cells;
}

function bump(bar, d, why) {
  if (!d) return;
  S.bars[bar] = clamp(S.bars[bar] + d);
  const nm = { tension: '긴장감', comfort: '쾌적함', natural: '자연스러움' }[bar];
  log(`  ${nm} ${d > 0 ? '+' : ''}${d}${why ? ` <span class="m">(${why})</span>` : ''}`, 'm');
}

function log(html, cls = '') {
  const el = document.getElementById('log');
  const p = document.createElement('div');
  if (cls) p.className = cls;
  p.innerHTML = html;
  el.appendChild(p);
  el.scrollTop = el.scrollHeight;
}

function cardAvailable(c) {
  if (c.phase && S.phase < c.phase) return false;
  if (c.cdLeft > 0) return false;
  if (S.queue.some(q => q.card.id === c.id)) return false;
  return true;
}

function reactText(h) {
  if (h.lo === h.hi) return `<b>${h.lo}</b>${h.reactionPublic ? '' : ' (확정!)'}`;
  if (h.lo === 1 && h.hi === 9) return '??? <span class="m">(공격해 보며 알아내기)</span>';
  if (h.hi === 9) return `${h.lo} 이상 <span class="m">(아직 모름)</span>`;
  if (h.lo === 1) return `${h.hi} 이하 <span class="m">(아직 모름)</span>`;
  const c = []; for (let v = h.lo; v <= h.hi; v++) c.push(v);
  return `${c.length === 2 ? c.join(' 또는 ') : c.join(', ') + ' 중 하나'} <span class="m">(아직 하나로 확정 안 됨)</span>`;
}

// ================= UNITS (persistent, slide on move) =================
let unitEls = {};
function resetUnits() {
  document.getElementById('units').innerHTML = '';
  document.getElementById('fx').innerHTML = '';
  unitEls = {};
}
function cellBox(x, y) {
  const c = document.querySelector(`.cell[data-x="${x}"][data-y="${y}"]`);
  return { l: c.offsetLeft, t: c.offsetTop, w: c.offsetWidth, h: c.offsetHeight };
}
function placeEl(el, x, y, instant) {
  const b = cellBox(x, y);
  if (instant) el.style.transition = 'none';
  el.style.left = b.l + 'px'; el.style.top = b.t + 'px';
  el.style.width = b.w + 'px'; el.style.height = b.h + 'px';
  if (instant) { el.offsetWidth; el.style.transition = ''; }
}
function syncUnits() {
  const layer = document.getElementById('units');
  if (!unitEls.boss) {
    const e = document.createElement('div');
    e.className = 'u boss';
    e.innerHTML = `<span class="body">${S.st.boss}</span>`;
    layer.appendChild(e); unitEls.boss = e;
    placeEl(e, BOSS_POS.x, BOSS_POS.y, true);
  } else placeEl(unitEls.boss, BOSS_POS.x, BOSS_POS.y, true);
  for (const h of S.heroes) {
    let e = unitEls['h' + h.idx];
    const fresh = !e;
    if (fresh) {
      e = document.createElement('div');
      e.className = 'u hero';
      e.title = h.name;
      e.innerHTML = `<span class="body">${h.emoji}</span><div class="mini"><div></div></div><span class="guard">🛡</span>`;
      layer.appendChild(e); unitEls['h' + h.idx] = e;
    }
    const wasDead = e.classList.contains('dead');
    e.classList.toggle('dead', !h.alive);
    e.classList.toggle('guarding', h.guardActive);
    const r = h.hp / h.max;
    e.querySelector('.mini').classList.toggle('low', r <= 0.3);
    e.querySelector('.mini > div').style.width = (r * 100) + '%';
    if (h.alive) placeEl(e, h.x, h.y, fresh || wasDead);
  }
}
const heroEl = h => unitEls['h' + h.idx];
const bossEl = () => unitEls.boss;
window.addEventListener('resize', () => { if (S) syncUnits(); });

// ================= FX (placeholder effects — swap freely) =================
const FX = {
  layer: () => document.getElementById('fx'),
  center(x, y) { const b = cellBox(x, y); return { x: b.l + b.w / 2, y: b.t + b.h / 2 }; },
  spawn(cls, text, px, py) {
    const e = document.createElement('div');
    e.className = 'fx ' + cls; e.textContent = text;
    e.style.left = px + 'px'; e.style.top = py + 'px';
    this.layer().appendChild(e);
    return e;
  },
  // floating text (damage, heal, MISS...)
  float(x, y, text, cls = 'dmg') {
    if (FAST) return;
    const p = this.center(x, y);
    const e = this.spawn('float ' + cls, text, p.x, p.y);
    setTimeout(() => e.remove(), 1100);
  },
  // one-shot burst glyph on a tile
  burst(x, y, glyph = '💥', big = false) {
    if (FAST) return;
    const p = this.center(x, y);
    const e = this.spawn('burst' + (big ? ' big' : ''), glyph, p.x, p.y);
    setTimeout(() => e.remove(), 600);
  },
  // flying glyph between two tiles (or from a pixel point)
  async projectile(from, to, glyph, ms = 320, cls = '') {
    if (FAST) return;
    const a = from.px || this.center(from.x, from.y), b = this.center(to.x, to.y);
    const e = this.spawn('proj ' + cls, glyph, a.x, a.y);
    const ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
    e.style.setProperty('--rot', ang + 'deg');
    await e.animate([{ left: a.x + 'px', top: a.y + 'px' }, { left: b.x + 'px', top: b.y + 'px' }],
      { duration: ms, easing: 'ease-in', fill: 'forwards' }).finished;
    e.remove();
  },
  // unit steps toward a tile and back (melee / boss swing)
  async lunge(el, from, to, dist = 0.35, ms = 260) {
    if (FAST || !el) return;
    const a = this.center(from.x, from.y), b = this.center(to.x, to.y);
    const dx = (b.x - a.x), dy = (b.y - a.y), n = Math.hypot(dx, dy) || 1;
    const w = cellBox(from.x, from.y).w * dist;
    const body = el.querySelector('.body');
    await body.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${dx / n * w}px,${dy / n * w}px) scale(1.15)` }, { transform: 'translate(0,0)' }],
      { duration: ms, easing: 'ease-out' }).finished;
  },
  shake(el) {
    if (FAST || !el) return;
    el.querySelector('.body').animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }],
      { duration: 300 });
    el.animate([{ filter: 'brightness(3) saturate(0)' }, { filter: 'none' }], { duration: 250 });
  },
  glow(el, color) {
    if (FAST || !el) return;
    el.animate([{ filter: `drop-shadow(0 0 0 ${color})` }, { filter: `drop-shadow(0 0 14px ${color})` }, { filter: `drop-shadow(0 0 0 ${color})` }], { duration: 600 });
  },
  screenShake() {
    if (FAST) return;
    document.getElementById('board').animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-8px,4px)' }, { transform: 'translate(7px,-5px)' }, { transform: 'translate(-4px,3px)' }, { transform: 'translate(0,0)' }], { duration: 450 });
  },
};

// ================= RENDER =================
function render(flash = {}) {
  const grid = document.getElementById('grid');
  grid.innerHTML = '';
  const queued = new Set();
  const qTargets = new Map();
  S.queue.forEach((q, i) => {
    areaOf(q.card, q.tx, q.ty).forEach(c => queued.add(key(c.x, c.y)));
    const k = key(q.tx, q.ty);
    qTargets.set(k, (qTargets.has(k) ? qTargets.get(k) + ',' : '') + (i + 1));
  });
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.dataset.x = x; cell.dataset.y = y;
    const k = key(x, y);
    if (queued.has(k)) cell.classList.add('queued');
    if (flash[k]) cell.classList.add(flash[k]);
    let html = '';
    if (qTargets.has(k)) html += `<span class="qn">${qTargets.get(k)}</span>`;
    cell.innerHTML = html;
    if (S.selected && !isBoss(x, y) && !S.busy) cell.classList.add('clickable');
    grid.appendChild(cell);
  }

  syncUnits();

  // deck
  const deck = document.getElementById('deck');
  deck.innerHTML = '';
  S.cards.forEach(c => {
    const el = document.createElement('div');
    el.className = 'card' + (c.phase ? ' ult' : '');
    const locked = c.phase && S.phase < c.phase;
    if (locked) el.classList.add('locked');
    else if (c.cdLeft > 0) el.classList.add('cd');
    else if (S.queue.some(q => q.card.id === c.id)) el.classList.add('used');
    if (S.selected && S.selected.id === c.id) el.classList.add('sel');
    const tag = locked ? '🔒 2페이즈' : c.cdLeft > 0 ? `쿨 ${c.cdLeft}턴` : '';
    el.innerHTML = `<div class="tag">${tag}</div><div class="nm">${c.name}</div>
      <div class="st">속도 <b>${c.speed}</b> · 피해 <b>${c.dmg}</b></div>
      <div class="st">${c.area} · 쿨 ${c.cd}</div>`;
    el.onclick = () => selectCard(c);
    deck.appendChild(el);
  });

  // queue
  const qEl = document.getElementById('queue');
  qEl.innerHTML = '';
  for (let i = 0; i < handSize(); i++) {
    const q = S.queue[i];
    const d = document.createElement('div');
    d.className = 'qitem' + (q ? '' : ' empty');
    d.textContent = q ? `${i + 1}. ${q.card.name}` : `${i + 1}. (비어 있음)`;
    qEl.appendChild(d);
  }
  document.getElementById('runBtn').disabled = S.busy || S.over;
  document.getElementById('clearBtn').disabled = S.busy || S.over || !S.queue.length;

  // turn info
  const lim = S.st.turnLimit;
  let info = `턴 <b>${S.turn}</b>${lim ? ` / ${lim} <span class="status-pill ${lim - S.turn < 3 ? 'warn' : ''}">⏳ 인내심</span>` : ''} · 이번 턴 카드 최대 <b>${handSize()}</b>장`;
  if (S.st.deaths) info += ` <span class="status-pill ${S.deathsLeft === 0 ? 'warn' : ''}">💀 데스카운트 ${S.deathsLeft}/${S.st.deaths}</span>`;
  document.getElementById('turnInfo').innerHTML = info;

  for (const b of ['tension', 'comfort', 'natural']) {
    document.getElementById('b_' + b).style.width = S.bars[b] + '%';
    document.getElementById('v_' + b).textContent = S.bars[b];
  }
  document.getElementById('bossHpFill').style.width = (S.bossHp / S.bossMax * 100) + '%';
  document.getElementById('bossHpText').textContent = `${S.bossHp}/${S.bossMax}`;

  // party notes
  document.getElementById('party').innerHTML = S.heroes.map(h => {
    const hb = h.habits.map(x => x.revealed
      ? `<li class="${x.justRevealed ? 'new' : 'pub'}">${habitText(x, h)}</li>`
      : `<li class="hid">[숨겨진 습관] ??? (아직 관찰되지 않음)</li>`).join('');
    return `<div class="hero-box ${h.alive ? '' : 'dead'}">
      <div class="top"><span>${h.emoji} <b>${h.name}</b> <span class="role">${h.role}</span></span>
      <span>${h.alive ? `HP ${h.hp}/${h.max}` : '💀 사망 (턴 끝에 부활)'}</span></div>
      <div class="hp hero"><div style="width:${h.hp / h.max * 100}%"></div></div>
      <ul>
        <li class="${h.newNote ? 'new' : 'pub'}">반응속도: ${reactText(h)}</li>
        <li class="pub">공격력 ${h.atk} · 사거리 ${h.range}${h.potions ? ` · 포션 ${h.potions}개` : ''}</li>
        ${hb}
      </ul></div>`;
  }).join('');

  if (S.selected && !S.busy) {
    grid.querySelectorAll('.cell').forEach(cell => {
      const x = +cell.dataset.x, y = +cell.dataset.y;
      cell.onmouseenter = () => showPreview(x, y);
      cell.onmouseleave = clearPreview;
      cell.onclick = () => placeCard(x, y);
    });
  }
}

function showPreview(x, y) {
  if (isBoss(x, y)) return;
  clearPreview();
  areaOf(S.selected, x, y).forEach(c => {
    const el = document.querySelector(`.cell[data-x="${c.x}"][data-y="${c.y}"]`);
    if (el) el.classList.add('preview');
  });
}
function clearPreview() { document.querySelectorAll('.cell.preview').forEach(e => e.classList.remove('preview')); }

// ================= INPUT =================
function selectCard(c) {
  if (S.busy || S.over || !cardAvailable(c)) return;
  if (S.queue.length >= handSize()) { log('이번 턴에는 더 이상 카드를 고를 수 없습니다.', 'm'); return; }
  S.selected = (S.selected && S.selected.id === c.id) ? null : c;
  render();
}
function placeCard(x, y) {
  if (!S.selected || isBoss(x, y)) return;
  S.queue.push({ card: S.selected, tx: x, ty: y });
  S.selected = null;
  render();
}
document.getElementById('clearBtn').onclick = () => { S.queue = []; S.selected = null; render(); };
document.getElementById('runBtn').onclick = () => runTurn();
document.getElementById('helpBtn').onclick = () => showRules();
document.getElementById('stageBtn').onclick = () => { if (!S.busy) showStageSelect(); };

// ================= TURN =================
function findSafe(h, areaSet) {
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  let best = null, bestD = Infinity;
  for (const [dx, dy] of dirs) {
    const x = h.x + dx, y = h.y + dy;
    if (!free(x, y) || areaSet.has(key(x, y))) continue;
    const d = manh({ x, y }, BOSS_POS);
    if (d < bestD) { bestD = d; best = { x, y }; }
  }
  return best;
}

function reveal(h, type) {
  const hb = habit(h, type);
  if (!hb || hb.revealed) return;
  hb.revealed = true; hb.justRevealed = true;
  log(`  📝 ${h.name}의 숨겨진 습관 발견! "${habitText(hb, h)}"`, 's');
}
function learnLo(h, s) { if (s > h.lo) { h.lo = s; h.newNote = true; log(`  📝 ${h.name} 반응속도 ≥ ${s}`, 's'); } }
function learnHi(h, s) { if (s - 1 < h.hi) { h.hi = s - 1; h.newNote = true; log(`  📝 ${h.name} 반응속도 ≤ ${s - 1}`, 's'); } }

// returns true if game ended
function killHero(h) {
  h.alive = false; h.hp = 0; h.guardActive = false;
  if (S.deathsLeft > 0) {
    S.deathsLeft--; S.deathsUsed++;
    log(`  💀 ${h.name} 사망! 데스카운트 사용 (남은 ${S.deathsLeft})`, 'h');
    bump('tension', 8, '사망! 하지만 부활 가능');
    bump('comfort', -6, '죽는 건 아프다');
    return false;
  }
  endGame('heroDead', h);
  return true;
}

async function runTurn() {
  if (S.busy || S.over) return;
  S.busy = true; S.selected = null;
  S.heroes.forEach(h => { h.newNote = false; h.dodged = false; h.habits.forEach(x => x.justRevealed = false); });
  render();
  log(`<b>── ${S.turn}턴 ──</b>`, 'b');

  const used = new Set();
  const hits = {}, dmgTaken = {};

  for (let i = 0; i < S.queue.length; i++) {
    const { card, tx, ty } = S.queue[i];
    const area = areaOf(card, tx, ty);
    const set = new Set(area.map(c => key(c.x, c.y)));
    used.add(card.id);
    card.cdLeft = card.cd + 1;
    log(`보스: <b>${card.name}</b> (속도 ${card.speed})`);

    if (!area.some(c => alive().some(h => cheb(c, h) <= 1))) bump('natural', -6, '허공에 공격? 봐주는 티가 남');

    // telegraph
    const warn = {}; area.forEach(c => warn[key(c.x, c.y)] = 'warn');
    render(warn); await sleep(420);
    FX.lunge(bossEl(), BOSS_POS, { x: tx, y: ty }, 0.3, 240);
    await sleep(140);

    const fl = {}; area.forEach(c => fl[key(c.x, c.y)] = 'flash');
    const targets = alive().filter(h => set.has(key(h.x, h.y)));
    if (!targets.length) { render(fl); await sleep(400); log('  아무도 맞지 않음', 'm'); continue; }
    const fxq = [];

    for (const h of targets) {
      if (!h.alive) continue;
      const learned = habit(h, 'learn') && S.lastTurnCards.has(card.id);
      const bySpeed = card.speed <= h.reaction;
      if (bySpeed || learned) {
        const safe = findSafe(h, set);
        if (safe) {
          fl[key(h.x, h.y)] = 'dodge';
          h.x = safe.x; h.y = safe.y; h.dodged = true;
          fxq.push(() => FX.float(h.x, h.y, '회피!', 'miss'));
          log(`  ${h.emoji} ${h.name} <b>회피!</b>`, 'd');
          bump('tension', 2, '아슬아슬한 회피');
          bump('comfort', 1, '');
          if (!bySpeed) reveal(h, 'learn'); else learnLo(h, card.speed);
          continue;
        }
        log(`  ${h.emoji} ${h.name}: 피하려 했지만 <b>갈 곳이 없다!</b>`, 'h');
        if (!bySpeed) reveal(h, 'learn'); else learnLo(h, card.speed);
        bump('comfort', -6, '피할 곳이 없는 공격');
      } else learnHi(h, card.speed);

      let dmg = card.dmg;
      if (h.guardActive) { dmg = Math.ceil(dmg / 2); log(`  🛡 ${h.name}의 철벽! 피해 절반`, 'd'); }
      h.hp -= dmg;
      hits[h.idx] = (hits[h.idx] || 0) + 1;
      dmgTaken[h.idx] = (dmgTaken[h.idx] || 0) + dmg;
      const hx = h.x, hy = h.y;
      fxq.push(() => { FX.shake(heroEl(h)); FX.burst(hx, hy, '💥'); FX.float(hx, hy, '-' + dmg, 'dmg'); if (h.hp <= 0) FX.float(hx, hy, '💀', 'skull'); });
      log(`  ${h.emoji} ${h.name} 피격! -${dmg} (HP ${Math.max(0, h.hp)})`, 'h');
      bump('tension', 3, '맞았다!');
      if (h.hp <= 0 && killHero(h)) { render(fl); fxq.forEach(f => f()); return; }
    }
    render(fl); fxq.forEach(f => f());
    await sleep(700);
  }

  // turn evaluation
  const unused = handSize() - S.queue.length;
  if (unused > 0) bump('natural', -5 * unused, `패턴 ${unused}개 생략 — 보스가 멍때림`);
  if (S.queue.length === 0) bump('tension', -10, '아무 일도 없는 턴');
  const repeats = S.queue.filter(q => S.lastTurnCards.has(q.card.id)).length;
  if (repeats) bump('natural', -4 * repeats, '같은 패턴 반복');
  if (S.queue.length >= 2 && repeats === 0) bump('natural', 2, '다채로운 패턴');
  if (unused === 0 && Object.keys(hits).length === 0) bump('comfort', 2, '숨 고르기 — 공격은 거셌지만 다 피했다');
  for (const h of S.heroes) {
    if ((hits[h.idx] || 0) >= 3) bump('comfort', -8, `${h.name} 연속 경직`);
    if ((dmgTaken[h.idx] || 0) >= h.max * 0.4) bump('comfort', -10, `${h.name}에게 한 턴에 너무 큰 피해`);
  }
  S.heroes.forEach(h => h.guardActive = false);
  if (S.bars.comfort <= 0 || S.bars.natural <= 0) return endGame(S.bars.comfort <= 0 ? 'comfort' : 'natural');

  await sleep(250);
  // party turn
  for (const h of S.heroes) {
    if (!h.alive) continue;
    const act = heroAct(h);
    await animateAct(h, act);
    render(); await sleep(act.type === 'move' || act.type === 'retreat' ? 380 : 220);
    if (S.bossHp <= 0) return endGame('win');
    if (S.phase === 1 && S.bossHp <= S.st.phase2) await enterPhase2();
  }

  // end of turn
  const al = alive();
  const avg = al.length ? al.reduce((a, h) => a + h.hp / h.max, 0) / al.length : 0;
  if (avg <= 0.3) bump('tension', 6, '파티 HP 위험');
  else if (avg <= 0.6) bump('tension', 2, '');
  else bump('tension', -4, '파티가 너무 여유로움');

  for (const h of S.heroes) {
    if (h.skillCd > 0) h.skillCd--;
    if (!h.alive) revive(h);
  }
  S.cards.forEach(c => { if (c.cdLeft > 0) c.cdLeft--; });
  S.lastTurnCards = used;
  S.queue = [];
  S.turn++;
  if (S.st.turnLimit && S.turn > S.st.turnLimit) return endGame('timeout');
  S.busy = false;
  render();
}

function revive(h) {
  let spot = null, bd = Infinity;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (!free(x, y)) continue;
    const d = manh({ x, y }, { x: h.sx, y: h.sy });
    if (d < bd) { bd = d; spot = { x, y }; }
  }
  h.x = spot.x; h.y = spot.y; h.alive = true; h.hp = Math.ceil(h.max / 2);
  log(`✨ ${h.name} 부활! (HP ${h.hp})`, 'd');
  setTimeout(() => { FX.float(h.x, h.y, '✨부활', 'heal'); FX.glow(heroEl(h), '#ffcf5c'); }, 50);
}

function stepToward(h, away) {
  let best = null, bestScore = away ? -Infinity : Infinity;
  const cur = away ? cheb(h, BOSS_POS) * 10 + manh(h, BOSS_POS) : cheb(h, BOSS_POS) * 10 + manh(h, BOSS_POS);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const x = h.x + dx, y = h.y + dy;
    if (!free(x, y)) continue;
    const s = cheb({ x, y }, BOSS_POS) * 10 + manh({ x, y }, BOSS_POS);
    if (away ? s > bestScore : s < bestScore) { bestScore = s; best = { x, y }; }
  }
  if (best && (away ? bestScore > cur : bestScore < cur)) { h.x = best.x; h.y = best.y; return true; }
  return false;
}

function hitBoss(h, dmg, label) {
  S.bossHp = Math.max(0, S.bossHp - dmg);
  log(`${h.emoji} ${h.name}: ${label} 보스 -${dmg} (보스 HP ${S.bossHp})`, 's');
}

async function animateAct(h, a) {
  if (FAST) return;
  const el = heroEl(h);
  switch (a.type) {
    case 'attack':
      if (h.range <= 1) { await FX.lunge(el, h, BOSS_POS, 0.45, 260); }
      else await FX.projectile(h, BOSS_POS, h.proj || '➹', 300);
      FX.shake(bossEl()); FX.burst(BOSS_POS.x, BOSS_POS.y, '💥'); FX.float(BOSS_POS.x, BOSS_POS.y, '-' + a.dmg, 'dmg');
      break;
    case 'meteor': {
      const top = FX.center(BOSS_POS.x, BOSS_POS.y);
      FX.glow(el, '#ff8a3d');
      await FX.projectile({ px: { x: top.x - 120, y: top.y - 160 } }, BOSS_POS, '☄️', 450, 'big');
      FX.screenShake(); FX.shake(bossEl()); FX.burst(BOSS_POS.x, BOSS_POS.y, '🔥', true); FX.float(BOSS_POS.x, BOSS_POS.y, '-' + a.dmg, 'dmg big');
      break;
    }
    case 'heal':
      FX.glow(el, '#4cc38a');
      if (a.target !== h) await FX.projectile(h, a.target, '✚', 320, 'heal');
      FX.glow(heroEl(a.target), '#4cc38a'); FX.float(a.target.x, a.target.y, '+' + a.amount, 'heal');
      break;
    case 'potion':
      FX.glow(el, '#4cc38a'); FX.float(h.x, h.y, '🧪+' + a.amount, 'heal');
      break;
    case 'guard':
      FX.glow(el, '#4cb3ff'); FX.float(h.x, h.y, '🛡 철벽', 'info');
      break;
    case 'retreat':
      FX.float(h.x, h.y, '후퇴…', 'info');
      break;
  }
  await sleep(120);
}

function heroAct(h) {
  const inRange = cheb(h, BOSS_POS) <= h.range;
  const pot = habit(h, 'potion');
  if (pot && h.potions > 0 && h.hp <= pot.at) {
    h.potions--; h.hp = Math.min(h.max, h.hp + pot.amount);
    log(`${h.emoji} ${h.name}: 포션 사용! (HP ${h.hp})`, 'd');
    reveal(h, 'potion'); return { type: 'potion', amount: pot.amount };
  }
  const heal = habit(h, 'heal');
  if (heal && !h.dodged) {
    const hurt = alive().filter(a => a.hp < a.max).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
    if (hurt) {
      hurt.hp = Math.min(hurt.max, hurt.hp + heal.amount); S.heals++;
      log(`${h.emoji} ${h.name}: ${hurt.name} 회복 +${heal.amount} (HP ${hurt.hp})`, 'd');
      reveal(h, 'heal'); return { type: 'heal', target: hurt, amount: heal.amount };
    }
  }
  const guard = habit(h, 'guard');
  if (guard && h.skillCd === 0 && h.hp <= h.max / 2) {
    h.guardActive = true; h.skillCd = guard.cd + 1;
    log(`${h.emoji} ${h.name}: [철벽] 자세! 다음 보스 턴 받는 피해 절반`, 'd');
    reveal(h, 'guard'); return { type: 'guard' };
  }
  const ret = habit(h, 'retreat');
  if (ret && h.hp <= ret.at) {
    stepToward(h, true);
    log(`${h.emoji} ${h.name}: 공격하지 않고 거리를 벌린다`, 'm');
    reveal(h, 'retreat'); return { type: 'retreat' };
  }
  const met = habit(h, 'meteor');
  if (met && h.skillCd === 0 && inRange) {
    h.skillCd = met.cd + 1;
    hitBoss(h, met.dmg, '[메테오]!'); reveal(h, 'meteor'); return { type: 'meteor', dmg: met.dmg };
  }
  if (inRange) { hitBoss(h, h.atk, '공격!'); return { type: 'attack', dmg: h.atk }; }
  if (stepToward(h, false)) { log(`${h.emoji} ${h.name}: 보스에게 다가간다`, 'm'); return { type: 'move' }; }
  log(`${h.emoji} ${h.name}: 길이 막혀 대기`, 'm');
  return { type: 'wait' };
}

async function enterPhase2() {
  S.phase = 2;
  setPhaseTag();
  const b = document.getElementById('banner');
  b.textContent = '용사님, 2페이즈 들어갑니다!';
  b.classList.remove('hidden');
  FX.screenShake(); FX.shake(bossEl());
  log(`<b>2페이즈 돌입!</b> 필살기 해금, 턴당 카드 ${handSize()}장`, 's');
  bump('tension', 20, '2페이즈 연출');
  render();
  await sleep(1800);
  b.classList.add('hidden');
}

function setPhaseTag() {
  const t = document.getElementById('phaseTag');
  t.textContent = S.phase + '페이즈';
  t.classList.toggle('p2', S.phase === 2);
}

// ================= ENDING =================
function allRevealed() {
  return S.heroes.every(h => h.lo === h.hi && h.habits.every(x => x.revealed));
}

function endGame(kind, who) {
  S.over = true; S.busy = false; S.queue = []; S.selected = null;
  render();
  let html;
  const btns = `<div class="btnrow"><button class="ghost" id="selBtn">스테이지 선택</button><button id="retryBtn">다시 하기</button>`;
  if (kind === 'heroDead') {
    html = `<h2>💀 ${who.name}이(가) 죽었습니다</h2>
      <p>${S.st.deaths ? '데스카운트를 모두 썼는데 또 죽었습니다.' : '보스는 이겨서는 안 됩니다…'} 유저가 컨트롤러를 던졌습니다.</p>
      <div class="review">★☆☆☆☆ "보스 패턴 미쳤냐? 이게 사람이 깨라고 만든 거임?"</div>
      <div class="chat"><b>팀장:</b> 신입, 우리 보스는 <b>지는 게</b> 일이야. 다시.</div>${btns}</div>`;
  } else if (kind === 'comfort') {
    html = `<h2>😡 유저가 게임을 껐습니다</h2><p>쾌적함이 바닥났습니다. 피할 수 없는 공격이 너무 많았어요.</p>
      <div class="review">★☆☆☆☆ "억까 패턴 실화냐. 환불함"</div>${btns}</div>`;
  } else if (kind === 'natural') {
    html = `<h2>🤨 "이거 봐주는 거 아님?"</h2><p>자연스러움이 바닥났습니다. 유저가 보스가 대충 한다는 걸 눈치챘어요.</p>
      <div class="review">★★☆☆☆ "보스 AI 고장남? 가만히 서 있던데"</div>${btns}</div>`;
  } else if (kind === 'timeout') {
    html = `<h2>🥱 유저가 지루해서 나갔습니다</h2><p>제한 턴(${S.st.turnLimit}턴) 안에 전투가 끝나지 않았어요. 보스를 너무 오래 끌었습니다.</p>
      <div class="review">★★☆☆☆ "보스 피통 무슨 일임? 졸려서 끔"</div>${btns}</div>`;
  } else {
    const al = alive();
    const avg = al.reduce((a, h) => a + h.hp / h.max, 0) / al.length;
    if (avg <= 0.25) S.bars.tension = clamp(S.bars.tension + 15);
    else if (avg > 0.6) S.bars.tension = clamp(S.bars.tension - 15);
    const R = { bars: S.bars, avgRatio: avg, deathsUsed: S.deathsUsed, turns: S.turn, heals: S.heals,
      heroes: S.heroes, allRevealed: allRevealed() };
    const res = S.st.stars.map(s => ({ t: s.t, ok: !!s.f(R) }));
    const stars = res.filter(r => r.ok).length;
    saveStars(stageIdx, stars);
    const lowest = Object.entries(S.bars).sort((a, c) => a[1] - c[1])[0][0];
    const reviews = {
      tension: '"깨긴 했는데… 좀 싱거웠음"',
      comfort: '"이기긴 했는데 패턴이 좀 억까 아님?"',
      natural: '"뭔가 보스가 봐준 느낌? 기분 탓인가"',
    };
    const rv = stars === 3 ? '"와 마지막에 진짜 아슬아슬했음 ㄷㄷ 이 보스 AI 사람 같음"' : reviews[lowest];
    const rs = Math.max(1, stars + 2);
    const hasNext = stageIdx + 1 < STAGES.length;
    html = `<h2>🎉 파티 승리! (= 당신의 성공)</h2>
      <div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
      <ul class="res">${res.map(r => `<li class="${r.ok ? 'ok' : 'no'}">${r.ok ? '✔' : '✘'} ${r.t}</li>`).join('')}</ul>
      <p>파티 평균 HP ${Math.round(avg * 100)}% ${avg <= 0.25 ? '— 명승부 보너스! 긴장감 +15' : avg > 0.6 ? '— 너무 여유로움, 긴장감 -15' : ''}<br>
      긴장감 <b>${S.bars.tension}</b> · 쾌적함 <b>${S.bars.comfort}</b> · 자연스러움 <b>${S.bars.natural}</b> · ${S.turn}턴${S.st.deaths ? ` · 데스 ${S.deathsUsed}회` : ''}</p>
      <div class="review">${'★'.repeat(rs)}${'☆'.repeat(5 - rs)} ${rv}</div>
      <div class="chat"><b>팀장:</b> ${stars === 3 ? '오… 신입 꽤 하는데?' : stars === 2 ? '나쁘진 않아. 조금만 더 다듬어 봐.' : '음… 리뷰 보고 다시 해 봐.'}</div>
      <div class="btnrow"><button class="ghost" id="selBtn">스테이지 선택</button><button class="ghost" id="retryBtn">다시 하기</button>
      ${hasNext ? '<button id="nextBtn">다음 스테이지 ▶</button>' : ''}</div>`;
  }
  openModal(html);
  document.getElementById('retryBtn').onclick = () => { closeModal(); startStage(stageIdx); };
  document.getElementById('selBtn').onclick = () => showStageSelect();
  const nb = document.getElementById('nextBtn');
  if (nb) nb.onclick = () => showStageIntro(stageIdx + 1);
}

// ================= MODALS =================
function openModal(html) {
  document.getElementById('modalBox').innerHTML = html;
  document.getElementById('modal').classList.remove('hidden');
}
function closeModal() { document.getElementById('modal').classList.add('hidden'); }

function partyLabel(st) { return ['솔로', '듀오', '3인 파티'][st.party.length - 1]; }

function showStageSelect() {
  const stars = loadStars();
  const items = STAGES.map((st, i) => {
    const unlocked = i === 0 || (stars[i - 1] || 0) >= 1;
    const s = stars[i] || 0;
    const tags = [`<span class="tagx">${partyLabel(st)}</span>`];
    if (st.deaths) tags.push(`<span class="tagx new">데스카운트 ${st.deaths}</span>`);
    if (st.turnLimit) tags.push(`<span class="tagx new">제한 ${st.turnLimit}턴</span>`);
    return `<div class="stage-item ${unlocked ? '' : 'locked'}" data-i="${i}" data-u="${unlocked ? 1 : 0}">
      <div><div class="t">${st.boss} STAGE ${i + 1} · ${st.name}</div>
      <div class="d">${st.party.map(p => p.emoji + ' ' + p.name).join(' · ')} ${tags.join('')}</div></div>
      <div class="s">${unlocked ? '★'.repeat(s) + '☆'.repeat(3 - s) : '🔒'}</div></div>`;
  }).join('');
  openModal(`<h2>스테이지 선택</h2><p class="m">이전 스테이지를 클리어(별 1개 이상)하면 다음이 열립니다.</p>
    <div class="stage-list">${items}</div>
    <div class="btnrow" style="margin-top:12px"><button class="ghost" id="rulesBtn2">규칙 보기</button>${S && !S.over && S.turn > 1 ? '<button class="ghost" id="closeSel">계속하기</button>' : ''}</div>`);
  const cs = document.getElementById('closeSel'); if (cs) cs.onclick = closeModal;
  document.querySelectorAll('.stage-item').forEach(el => {
    el.onclick = () => { if (el.dataset.u === '1') showStageIntro(+el.dataset.i); };
  });
  document.getElementById('rulesBtn2').onclick = () => showRules(true);
}

function showStageIntro(i) {
  const st = STAGES[i];
  openModal(`<h2>${st.boss} STAGE ${i + 1} · ${st.name}</h2>
    <div class="chat"><b>팀장:</b> ${st.intro}</div>
    <p><b>파티 (${partyLabel(st)})</b>: ${st.party.map(p => `${p.emoji} ${p.name} <span class="m">${p.role}</span>`).join(', ')}</p>
    <p><b>⭐ 별 조건</b> (클리어 필수)</p><ul>${st.stars.map(s => `<li>${s.t}</li>`).join('')}</ul>
    <div class="btnrow"><button class="ghost" id="backBtn">뒤로</button><button id="goBtn">출근하기</button></div>`);
  document.getElementById('backBtn').onclick = showStageSelect;
  document.getElementById('goBtn').onclick = () => { closeModal(); startStage(i); };
}

function showRules(fromSelect) {
  openModal(`<h2>규칙</h2>
    <div class="chat"><b>팀장:</b> 우리 게임 보스 AI가 좋다고 소문난 거 알지? 사실 그거… <b>우리가 직접 조종하는 거야.</b>
    네 일은 유저 파티한테 <b>아슬아슬하게 지는 것.</b></div>
    <ul>
      <li>매 턴 패턴 카드를 <b>최대 N장</b> 골라 목표 칸을 클릭해 배치합니다. 배치한 순서대로 실행됩니다.</li>
      <li><b>공격속도 ≤ 반응속도</b>면 피하고, 크면 맞습니다. 피할 빈 칸이 없으면 무조건 맞습니다.</li>
      <li>쓴 카드는 <b>쿨타임</b> 동안 못 씁니다. 보스 HP가 점선 아래로 내려가면 <b>2페이즈</b>.</li>
      <li>파티원을 <b>죽이면 실패</b>. 단 <b>데스카운트</b>가 있으면 그 횟수만큼 턴 끝에 HP 절반으로 부활합니다.</li>
      <li><b>제한 턴</b>이 있는 스테이지는 그 안에 보스가 쓰러져야 합니다.</li>
      <li>파티원은 각자 <b>정해진 습관과 스킬</b>대로만 움직입니다. 숨겨진 것은 관찰로 밝혀집니다.</li>
      <li><b>반응속도</b>는 정수 하나입니다. "4 또는 5"는 아직 둘 중 무엇인지 모른다는 뜻이에요. 속도 5 공격을 해보면 확정됩니다.</li>
      <li><b>긴장감</b>: 몰아붙일수록 ↑, 아무것도 안 하거나 파티가 여유로우면 ↓</li>
      <li><b>쾌적함</b>: 피할 곳 없는 공격, 연속 피격, 한 턴에 큰 피해, 사망 ↓ / 카드를 전부 쓰고 아무도 안 맞으면(숨 고르기) ↑</li>
      <li><b>자연스러움</b>: 카드를 덜 쓰거나, 허공을 치거나, 같은 패턴을 반복하면 ↓</li>
      <li>별 조건은 스테이지마다 다릅니다.</li>
    </ul>
    <div class="btnrow"><button id="closeRules">${fromSelect ? '스테이지 선택으로' : '닫기'}</button></div>`);
  document.getElementById('closeRules').onclick = fromSelect ? showStageSelect : closeModal;
}

function showWelcome() {
  openModal(`<h2>용사님, 2페이즈 들어갑니다!</h2>
    <div class="chat"><b>팀장:</b> 보스기획팀 입사를 환영해. 우리 게임 보스 AI가 좋다고 소문났지?<br>
    사실 그거… <b>우리가 직접 조종하는 거야.</b></div>
    <p><b>목표: 유저 파티에게 아슬아슬하게 져 주세요.</b></p>
    <ul>
      <li>🃏 매 턴 <b>패턴 카드</b>를 골라 공격할 칸을 클릭하고 <b>실행 ▶</b></li>
      <li>⚡ 카드의 <b>공격속도</b>가 유저의 <b>반응속도</b>보다 빠르면 맞고, 아니면 피합니다</li>
      <li>💀 유저를 <b>죽이면 실패</b>, 보스가 쓰러지면 클리어</li>
      <li>📊 <b>긴장감·쾌적함·자연스러움</b>을 잘 관리해서 ⭐을 모으세요</li>
      <li>🔍 숨겨진 반응속도와 습관은 싸우면서 <b>관찰 노트</b>에 밝혀집니다</li>
    </ul>
    <div class="btnrow"><button class="ghost" id="moreRules">자세한 규칙</button><button id="startBtn">출근하기 ▶</button></div>`);
  document.getElementById('moreRules').onclick = () => showRules(true);
  document.getElementById('startBtn').onclick = showStageSelect;
}

startStage(0);
showWelcome();
