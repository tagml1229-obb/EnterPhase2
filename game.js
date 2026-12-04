// 용사님, 2페이즈 들어갑니다! — Stage 1 prototype
const COLS = 7, ROWS = 6;
const BOSS_POS = { x: 3, y: 0 };
const PHASE2_AT = 28;

const CARD_DEFS = [
  { id: 'probe', name: '간보기 찌르기', speed: 2, dmg: 2, cd: 0, shape: 'single', area: '1칸' },
  { id: 'sweep', name: '가로 베기', speed: 3, dmg: 5, cd: 1, shape: 'row', area: '가로 한 줄' },
  { id: 'smash', name: '내려찍기', speed: 4, dmg: 6, cd: 1, shape: 'col', area: '세로 한 줄' },
  { id: 'wave', name: '충격파', speed: 3, dmg: 7, cd: 2, shape: 'sq', area: '3×3' },
  { id: 'quick', name: '번개 찌르기', speed: 6, dmg: 4, cd: 2, shape: 'single', area: '1칸' },
  { id: 'ult', name: '필살: 멸망의 십자', speed: 5, dmg: 12, cd: 4, shape: 'cross', area: '십자(가로+세로)', phase: 2 },
];

// Hidden truth about the hero
const HERO_REACTION = 4;
const HERO_ATK = 7;

let S; // game state

function newGame() {
  S = {
    turn: 1,
    phase: 1,
    bossHp: 56, bossMax: 56,
    hero: { x: 3, y: 5, hp: 40, max: 40, potions: 1 },
    bars: { tension: 30, comfort: 70, natural: 70 },
    cards: CARD_DEFS.map(c => ({ ...c, cdLeft: 0 })),
    queue: [],
    selected: null,
    lastTurnCards: new Set(),
    reactLo: 0, reactHi: 9,
    habitRevealed: false,
    newNote: null,
    busy: false,
    over: false,
  };
  document.getElementById('log').innerHTML = '';
  setPhaseTag();
  log('전투 시작! 용사 <b>빛의검_민수</b> 입장.', 's');
  render();
}

// ---------- helpers ----------
const key = (x, y) => x + ',' + y;
const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const isBoss = (x, y) => x === BOSS_POS.x && y === BOSS_POS.y;
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const clamp = v => Math.max(0, Math.min(100, v));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const handSize = () => (S.phase === 1 ? 2 : 3);

function areaOf(card, tx, ty) {
  const cells = [];
  const add = (x, y) => { if (inBounds(x, y) && !isBoss(x, y)) cells.push({ x, y }); };
  switch (card.shape) {
    case 'single': add(tx, ty); break;
    case 'row': for (let x = 0; x < COLS; x++) add(x, ty); break;
    case 'col': for (let y = 0; y < ROWS; y++) add(tx, y); break;
    case 'sq': for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) add(tx + dx, ty + dy); break;
    case 'cross':
      for (let x = 0; x < COLS; x++) add(x, ty);
      for (let y = 0; y < ROWS; y++) if (y !== ty) add(tx, y);
      break;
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

// ---------- rendering ----------
function render(flash = {}) {
  // grid
  const grid = document.getElementById('grid');
  grid.innerHTML = '';
  const queued = new Map();
  S.queue.forEach((q, i) => {
    areaOf(q.card, q.tx, q.ty).forEach(c => queued.set(key(c.x, c.y), true));
  });
  const qTargets = new Map();
  S.queue.forEach((q, i) => {
    const k = key(q.tx, q.ty);
    qTargets.set(k, (qTargets.get(k) ? qTargets.get(k) + ',' : '') + (i + 1));
  });
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.x = x; cell.dataset.y = y;
      const k = key(x, y);
      if (queued.has(k)) cell.classList.add('queued');
      if (flash[k]) cell.classList.add(flash[k]);
      if (qTargets.has(k)) cell.innerHTML += `<span class="qn">${qTargets.get(k)}</span>`;
      if (isBoss(x, y)) cell.innerHTML += '<span class="unit boss-unit">🐲</span>';
      else if (S.hero.x === x && S.hero.y === y) cell.innerHTML += `<span class="unit hero-unit ${flash.heroHurt ? 'hurt' : ''}">🧝</span>`;
      if (S.selected && !isBoss(x, y) && !S.busy) cell.classList.add('clickable');
      grid.appendChild(cell);
    }
  }

  // deck
  const deck = document.getElementById('deck');
  deck.innerHTML = '';
  S.cards.forEach(c => {
    const el = document.createElement('div');
    el.className = 'card';
    if (c.id === 'ult') el.classList.add('ult');
    const locked = c.phase && S.phase < c.phase;
    if (locked) el.classList.add('locked');
    else if (c.cdLeft > 0) el.classList.add('cd');
    else if (S.queue.some(q => q.card.id === c.id)) el.classList.add('used');
    if (S.selected && S.selected.id === c.id) el.classList.add('sel');
    const tag = locked ? '🔒 2페이즈' : c.cdLeft > 0 ? `쿨 ${c.cdLeft}턴` : '';
    el.innerHTML = `<div class="tag">${tag}</div>
      <div class="nm">${c.name}</div>
      <div class="st">속도 <b>${c.speed}</b> · 피해 <b>${c.dmg}</b></div>
      <div class="st">범위 ${c.area} · 쿨 ${c.cd}</div>`;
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

  // bars
  for (const b of ['tension', 'comfort', 'natural']) {
    document.getElementById('b_' + b).style.width = S.bars[b] + '%';
    document.getElementById('v_' + b).textContent = S.bars[b];
  }
  // hp
  document.getElementById('bossHpFill').style.width = (S.bossHp / S.bossMax * 100) + '%';
  document.getElementById('bossHpText').textContent = `${S.bossHp}/${S.bossMax}`;
  document.getElementById('heroHpFill').style.width = (S.hero.hp / S.hero.max * 100) + '%';
  document.getElementById('heroHpText').textContent = `${S.hero.hp}/${S.hero.max}`;
  document.getElementById('potions').textContent = S.hero.potions + '개';
  document.getElementById('turnNo').textContent = S.turn;
  document.getElementById('handSize').textContent = handSize();

  // notes
  const lo = S.reactLo, hi = S.reactHi;
  let react;
  if (lo === hi) react = `<b>${lo}</b> (확정)`;
  else if (lo === 0 && hi === 9) react = '??? (공격해 보며 알아내야 함)';
  else react = `${lo === 0 ? '?' : lo} ~ ${hi === 9 ? '?' : hi}`;
  const notes = [
    `<li class="pub">회피 규칙: 공격속도 ≤ 반응속도면 피함, 크면 맞음</li>`,
    `<li class="${S.newNote === 'react' ? 'new' : 'pub'}">반응속도: ${react}</li>`,
    `<li class="pub">[습관] HP 10 이하가 되면 포션 사용 (+15)</li>`,
    `<li class="pub">[습관] 보스와 붙어 있으면 공격, 아니면 보스 쪽으로 1칸 이동</li>`,
    `<li class="pub">[습관] 피할 땐 상하좌우 중 보스에 가장 가까운 안전한 칸으로</li>`,
    S.habitRevealed
      ? `<li class="${S.newNote === 'habit' ? 'new' : 'pub'}">[습관] 패턴 학습: 직전 턴에 본 패턴은 속도와 상관없이 피함</li>`
      : `<li class="hid">[습관] ??? (아직 관찰되지 않음)</li>`,
  ];
  document.getElementById('notes').innerHTML = notes.join('');

  // grid hover preview
  if (S.selected && !S.busy) {
    grid.querySelectorAll('.cell').forEach(cell => {
      const x = +cell.dataset.x, y = +cell.dataset.y;
      cell.onmouseenter = () => showPreview(x, y);
      cell.onmouseleave = () => clearPreview();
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
function clearPreview() {
  document.querySelectorAll('.cell.preview').forEach(e => e.classList.remove('preview'));
}

// ---------- input ----------
function selectCard(c) {
  if (S.busy || S.over) return;
  if (!cardAvailable(c)) return;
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
document.getElementById('helpBtn').onclick = () => showRules(false);

// ---------- turn execution ----------
function findSafe(areaSet) {
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // 상 우 하 좌
  let best = null, bestD = Infinity;
  for (const [dx, dy] of dirs) {
    const x = S.hero.x + dx, y = S.hero.y + dy;
    if (!inBounds(x, y) || isBoss(x, y) || areaSet.has(key(x, y))) continue;
    const d = Math.abs(x - BOSS_POS.x) + Math.abs(y - BOSS_POS.y);
    if (d < bestD) { bestD = d; best = { x, y }; }
  }
  return best;
}

async function runTurn() {
  if (S.busy || S.over) return;
  S.busy = true; S.selected = null; S.newNote = null;
  render();
  log(`<b>── ${S.turn}턴 ──</b>`, 'b');

  const used = new Set();
  let hits = 0, turnDmg = 0;

  for (let i = 0; i < S.queue.length; i++) {
    const { card, tx, ty } = S.queue[i];
    const area = areaOf(card, tx, ty);
    const set = new Set(area.map(c => key(c.x, c.y)));
    used.add(card.id);
    card.cdLeft = card.cd + 1;
    log(`보스: <b>${card.name}</b> (속도 ${card.speed})`);

    // 허공 공격 체크
    const near = area.some(c => cheb(c, S.hero) <= 1);
    if (!near) bump('natural', -6, '허공에 공격? 봐주는 티가 남');

    if (!set.has(key(S.hero.x, S.hero.y))) {
      const fl = {}; area.forEach(c => fl[key(c.x, c.y)] = 'flash');
      render(fl); await sleep(500);
      log('  범위 밖이라 영향 없음', 'm');
      continue;
    }

    const learned = S.lastTurnCards.has(card.id);
    const bySpeed = card.speed <= HERO_REACTION;
    const canReact = learned || bySpeed;

    if (canReact) {
      const safe = findSafe(set);
      if (safe) {
        const from = key(S.hero.x, S.hero.y);
        S.hero.x = safe.x; S.hero.y = safe.y;
        const fl = {}; area.forEach(c => fl[key(c.x, c.y)] = 'flash'); fl[from] = 'dodge';
        render(fl); await sleep(550);
        log('  용사가 <b>회피!</b>', 'd');
        bump('tension', 3, '아슬아슬한 회피');
        bump('comfort', 2, '피할 수 있는 공격');
        if (!bySpeed) revealHabit();
        else learnLo(card.speed);
        continue;
      }
      log('  용사가 피하려 했지만 <b>갈 곳이 없다!</b>', 'h');
      if (!bySpeed) revealHabit(); else learnLo(card.speed);
      bump('comfort', -8, '피할 곳이 없는 공격');
    } else {
      learnHi(card.speed);
    }

    // hit
    S.hero.hp -= card.dmg; hits++; turnDmg += card.dmg;
    const fl = {}; area.forEach(c => fl[key(c.x, c.y)] = 'flash'); fl.heroHurt = true;
    render(fl); await sleep(550);
    log(`  용사 피격! -${card.dmg} (HP ${Math.max(0, S.hero.hp)})`, 'h');
    bump('tension', 4, '맞았다!');
    if (S.hero.hp <= 0) { S.hero.hp = 0; render(); return endGame('heroDead'); }
  }

  // turn-level evaluation
  const unused = handSize() - S.queue.length;
  if (unused > 0) bump('natural', -5 * unused, `패턴 ${unused}개 생략 — 보스가 멍때림`);
  if (S.queue.length === 0) bump('tension', -10, '아무 일도 없는 턴');
  const repeats = S.queue.filter(q => S.lastTurnCards.has(q.card.id)).length;
  if (repeats) bump('natural', -4 * repeats, '같은 패턴 반복');
  if (S.queue.length >= 2 && repeats === 0) bump('natural', 2, '다채로운 패턴');
  if (hits >= 3) bump('comfort', -8, '연속 경직');
  if (turnDmg >= 16) bump('comfort', -10, '한 턴에 너무 큰 피해');
  if (S.bars.comfort <= 0 || S.bars.natural <= 0) { render(); return endGame(S.bars.comfort <= 0 ? 'comfort' : 'natural'); }

  await sleep(250);
  // hero turn
  const h = S.hero;
  if (h.hp <= 10 && h.potions > 0) {
    h.potions--; h.hp = Math.min(h.max, h.hp + 15);
    log(`용사: 포션 사용! (HP ${h.hp})`, 'd');
  } else if (cheb(h, BOSS_POS) <= 1) {
    S.bossHp = Math.max(0, S.bossHp - HERO_ATK);
    log(`용사: 공격! 보스 -${HERO_ATK} (보스 HP ${S.bossHp})`, 's');
  } else {
    const nx = h.x + Math.sign(BOSS_POS.x - h.x), ny = h.y + Math.sign(BOSS_POS.y - h.y);
    if (!isBoss(nx, ny)) { h.x = nx; h.y = ny; }
    log('용사: 보스에게 다가간다', 'm');
  }
  render(); await sleep(400);

  if (S.bossHp <= 0) return endGame('win');

  // end of turn tension drift
  const r = h.hp / h.max;
  if (r <= 0.3) bump('tension', 6, '용사 HP 위험');
  else if (r <= 0.6) bump('tension', 2, '');
  else bump('tension', -4, '용사가 너무 여유로움');

  if (S.phase === 1 && S.bossHp <= PHASE2_AT) await enterPhase2();

  S.cards.forEach(c => { if (c.cdLeft > 0) c.cdLeft--; });
  S.lastTurnCards = used;
  S.queue = [];
  S.turn++;
  S.busy = false;
  render();
}

function learnLo(speed) {
  if (speed > S.reactLo) { S.reactLo = speed; S.newNote = 'react'; log(`  📝 관찰: 반응속도 ≥ ${speed}`, 's'); }
}
function learnHi(speed) {
  if (speed - 1 < S.reactHi) { S.reactHi = speed - 1; S.newNote = 'react'; log(`  📝 관찰: 반응속도 ≤ ${speed - 1}`, 's'); }
}
function revealHabit() {
  if (S.habitRevealed) return;
  S.habitRevealed = true; S.newNote = 'habit';
  log('  📝 관찰: 이 유저, 직전 턴에 본 패턴은 무조건 피한다! (숨겨진 습관 발견)', 's');
}

async function enterPhase2() {
  S.phase = 2;
  setPhaseTag();
  const b = document.getElementById('banner');
  b.textContent = '용사님, 2페이즈 들어갑니다!';
  b.classList.remove('hidden');
  log('<b>2페이즈 돌입!</b> 필살기 해금, 턴당 카드 3장', 's');
  bump('tension', 20, '2페이즈 연출');
  await sleep(1800);
  b.classList.add('hidden');
}

function setPhaseTag() {
  const t = document.getElementById('phaseTag');
  t.textContent = S.phase + '페이즈';
  t.classList.toggle('p2', S.phase === 2);
}

// ---------- ending ----------
function endGame(kind) {
  S.over = true; S.busy = false; S.queue = []; S.selected = null;
  render();
  let html;
  if (kind === 'heroDead') {
    html = `<h2>💀 유저가 죽었습니다</h2>
      <p>보스는 이겨서는 안 됩니다… 유저는 컨트롤러를 던졌습니다.</p>
      <div class="review">★☆☆☆☆ "보스 패턴 미쳤냐? 이게 사람이 깨라고 만든 거임?"</div>
      <div class="chat"><b>팀장:</b> 신입, 우리 보스는 <b>지는 게</b> 일이야. 다시.</div>`;
  } else if (kind === 'comfort') {
    html = `<h2>😡 유저가 게임을 껐습니다</h2>
      <p>쾌적함이 바닥났습니다. 피할 수 없는 공격이 너무 많았어요.</p>
      <div class="review">★☆☆☆☆ "억까 패턴 실화냐. 환불함"</div>`;
  } else if (kind === 'natural') {
    html = `<h2>🤨 "이거 봐주는 거 아님?"</h2>
      <p>자연스러움이 바닥났습니다. 유저가 보스가 대충 한다는 걸 눈치챘어요.</p>
      <div class="review">★★☆☆☆ "보스 AI 고장남? 가만히 서 있던데"</div>`;
  } else {
    const r = S.hero.hp / S.hero.max;
    if (r <= 0.25) { S.bars.tension = clamp(S.bars.tension + 15); }
    else if (r > 0.6) { S.bars.tension = clamp(S.bars.tension - 15); }
    const b = S.bars;
    const stars = [b.tension, b.comfort, b.natural].filter(v => v >= 60).length;
    const lowest = Object.entries(b).sort((a, c) => a[1] - c[1])[0][0];
    const reviews = {
      3: '"와 마지막에 HP 몇 남기고 이김 ㄷㄷ 이 보스 AI 진짜 사람 같음"',
      tension: '"깨긴 했는데… 좀 싱거웠음"',
      comfort: '"이기긴 했는데 패턴이 좀 억까 아님?"',
      natural: '"뭔가 보스가 봐준 느낌? 기분 탓인가"',
    };
    const rv = stars === 3 ? reviews[3] : reviews[lowest];
    html = `<h2>🎉 용사 승리! (= 당신의 성공?)</h2>
      <div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
      <p>용사 남은 HP: <b>${S.hero.hp}/${S.hero.max}</b> ${r <= 0.25 ? '— 명승부 보너스! 긴장감 +15' : r > 0.6 ? '— 너무 여유로움, 긴장감 -15' : ''}<br>
      긴장감 <b>${b.tension}</b> · 쾌적함 <b>${b.comfort}</b> · 자연스러움 <b>${b.natural}</b> (턴 ${S.turn})</p>
      <div class="review">${'★'.repeat(Math.max(1, stars + 2))}${'☆'.repeat(5 - Math.max(1, stars + 2))} ${rv}</div>
      <div class="chat"><b>팀장:</b> ${stars === 3 ? '오… 신입 꽤 하는데? 다음 보스도 맡겨볼까.' : stars === 2 ? '나쁘진 않아. 조금만 더 다듬어 봐.' : '음… 리뷰 보고 다시 해 봐.'}</div>`;
  }
  html += `<p style="text-align:right"><button id="retryBtn">다시 하기</button></p>`;
  openModal(html);
  document.getElementById('retryBtn').onclick = () => { closeModal(); newGame(); };
}

// ---------- modal ----------
function openModal(html) {
  document.getElementById('modalBox').innerHTML = html;
  document.getElementById('modal').classList.remove('hidden');
}
function closeModal() { document.getElementById('modal').classList.add('hidden'); }

function showRules(intro) {
  openModal(`
    ${intro ? `<h2>입사 첫날</h2>
    <div class="chat"><b>팀장:</b> 어서 와, 보스기획 신입. 우리 게임 보스 AI가 좋다고 소문난 거 알지?<br>
    사실 그거… <b>우리가 직접 조종하는 거야.</b><br>
    오늘 네 일은 숲의 수호자 그라운을 맡아서, 유저한테 <b>아슬아슬하게 지는 것.</b></div>` : '<h2>규칙</h2>'}
    <ul>
      <li>매 턴 패턴 카드를 <b>최대 2장</b>(2페이즈부터 3장) 골라, 그리드의 목표 칸을 클릭해 배치합니다. 배치한 순서대로 실행됩니다.</li>
      <li><b>공격속도 ≤ 용사 반응속도</b>면 용사는 옆 칸으로 피하고, 크면 맞습니다. 피할 칸이 없으면 무조건 맞습니다.</li>
      <li>쓴 카드는 <b>쿨타임</b> 동안 못 씁니다.</li>
      <li>보스 HP가 ${PHASE2_AT} 이하가 되면 <b>2페이즈</b>: 필살기 해금.</li>
      <li>용사를 <b>죽이면 실패</b>. 보스가 쓰러지면 클리어, 세 지표로 평가합니다.</li>
      <li><b>긴장감</b>: 용사를 몰아붙일수록 ↑, 아무것도 안 하거나 용사가 여유로우면 ↓</li>
      <li><b>쾌적함</b>: 피할 곳 없는 공격, 연속 피격, 한 번에 큰 피해 ↓</li>
      <li><b>자연스러움</b>: 카드를 덜 쓰거나, 허공을 치거나, 같은 패턴을 반복하면 ↓</li>
      <li>숨겨진 정보(반응속도, 습관)는 공격 결과를 보며 <b>관찰 노트</b>에 기록됩니다.</li>
    </ul>
    <p style="text-align:right"><button id="closeRules">${intro ? '출근하기' : '닫기'}</button></p>`);
  document.getElementById('closeRules').onclick = closeModal;
}

newGame();
showRules(true);
