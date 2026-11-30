// 사람들의 이동, 감염 규칙, 그리기
const WORLD_W = 800, WORLD_H = 600;
const HOSPITAL = { x: 620, y: 440, w: 170, h: 150 };   // 오른쪽 아래 병원 구역

let agents = [];
let flashes = [];   // 새 감염 표시 효과

function inHospital(x, y, pad = 0) {
  return x > HOSPITAL.x - pad && x < HOSPITAL.x + HOSPITAL.w + pad &&
         y > HOSPITAL.y - pad && y < HOSPITAL.y + HOSPITAL.h + pad;
}

function createWorld() {
  agents = []; flashes = [];
  for (let i = 0; i < CONFIG.population; i++) {
    let x, y;
    do { x = 10 + Math.random() * (WORLD_W - 20); y = 10 + Math.random() * (WORLD_H - 20); }
    while (inHospital(x, y, 8));
    const a = Math.random() * Math.PI * 2;
    agents.push({ x, y, dir: a, state: 'S', t: 0, bed: -1, vacDay: -1 });   // vacDay: 접종한 날 (-1 = 미접종)
  }
  for (let i = 0; i < CONFIG.seeds; i++) agents[i].state = 'E2';
  resetStats();
  stats.totalInfected = CONFIG.seeds;
  countStats();
}

function speedOf(a) {
  if (a.state === 'D' || a.bed >= 0) return 0;
  if (a.state === 'I2') return 6;
  if (a.state === 'I1') return 18;
  return 38;
}

// 매 프레임: 이동 (dt는 초 단위, 배속 반영된 값)
function moveAgents(dt) {
  for (const a of agents) {
    const sp = speedOf(a);
    if (sp === 0) continue;
    a.dir += (Math.random() - 0.5) * 3 * dt;
    let nx = a.x + Math.cos(a.dir) * sp * dt;
    let ny = a.y + Math.sin(a.dir) * sp * dt;
    if (nx < 6 || nx > WORLD_W - 6) { a.dir = Math.PI - a.dir; nx = a.x; }
    if (ny < 6 || ny > WORLD_H - 6) { a.dir = -a.dir; ny = a.y; }
    if (inHospital(nx, ny, 6)) { a.dir += Math.PI; nx = a.x; ny = a.y; }
    a.x = nx; a.y = ny;
  }
}

// 병상 배정: 중증자를 병원에 입원시킨다
function assignBeds() {
  const used = new Array(Math.max(params.beds, 0)).fill(false);
  for (const a of agents) {
    if (a.bed >= 0 && a.bed < used.length && a.state === 'I2') used[a.bed] = true;
    else if (a.bed >= 0) a.bed = -1;   // 병상이 줄었거나 더 이상 중증이 아님
  }
  for (const a of agents) {
    if (a.state !== 'I2' || a.bed >= 0) continue;
    const slot = used.indexOf(false);
    if (slot < 0) break;
    used[slot] = true; a.bed = slot;
  }
}

function bedPos(slot) {
  const cols = 10, gap = 15;
  return { x: HOSPITAL.x + 14 + (slot % cols) * gap, y: HOSPITAL.y + 34 + Math.floor(slot / cols) * gap };
}

// 하루가 지날 때마다 실행: 상태 변화, 사망, 전파
function stepDay() {
  stats.day++;
  const newly = [];

  // 전파 (이번 날 시작 시점의 상태 기준)
  const cases = agents.filter(a => a.state === 'E2' || a.state === 'I1' || a.state === 'I2').length;   // 전파 가능 단계의 감염자 (입원 중 포함)
  const spreaders = agents.filter(a => (a.state === 'E2' || a.state === 'I1' || a.state === 'I2') && a.bed < 0);
  const r2 = CONFIG.contactRadius * CONFIG.contactRadius;
  const contactsToday = effectiveContacts();   // 정책이 반영된 접촉 수
  for (const s of spreaders) {
    const near = agents.filter(o => o !== s && o.state !== 'D' && o.bed < 0 &&
      (o.x - s.x) ** 2 + (o.y - s.y) ** 2 < r2);
    if (near.length === 0) continue;
    const n = rollContacts(contactsToday);
    const trans = effectiveTrans(s.state);   // 마스크·환기, 격리가 반영된 전파 확률 (전파자 상태별)
    for (let k = 0; k < n; k++) {
      const o = near[Math.floor(Math.random() * near.length)];
      if (o.state === 'S' && Math.random() < trans * vaccineFactor(o) && !newly.includes(o)) newly.push(o);
    }
  }

  // 상태 진행
  for (const a of agents) {
    if (a.state === 'S' || a.state === 'R' || a.state === 'D') continue;
    a.t++;
    if (a.state === 'E1' && a.t >= params.e1Days) { a.state = 'E2'; a.t = 0; }
    else if (a.state === 'E2' && a.t >= params.e2Days) {
      a.state = Math.random() < params.severe ? 'I2' : 'I1'; a.t = 0;
    } else if (a.state === 'I1' && a.t >= CONFIG.i1Days) { a.state = 'R'; a.t = 0; }
    else if (a.state === 'I2') {
      const p = a.bed >= 0 ? CONFIG.deathBed : CONFIG.deathNoBed;
      if (Math.random() < p) { a.state = 'D'; a.bed = -1; }
      else if (a.t >= CONFIG.i2Days) { a.state = 'R'; a.bed = -1; }
    }
  }

  for (const o of newly) {
    o.state = 'E1'; o.t = 0; stats.totalInfected++;
    flashes.push({ x: o.x, y: o.y, life: 1 });
  }
  stats.rtLog.push({ cases, inf: newly.length });   // Rₜ 계산용: 그날 감염자 수와 그날 새로 생긴 감염 수
  assignBeds();
  countStats();
}

function countStats() {
  TYPE_KEYS.forEach(k => stats.counts[k] = 0);
  stats.bedsUsed = 0; stats.waiting = 0;
  for (const a of agents) {
    stats.counts[a.state]++;
    if (a.state === 'I2') { if (a.bed >= 0) stats.bedsUsed++; else stats.waiting++; }
  }
  const c = stats.counts;
  stats.peakI = Math.max(stats.peakI, c.I1 + c.I2);
  stats.peakCur = Math.max(stats.peakCur, c.E1 + c.E2 + c.I1 + c.I2);
  stats.peakWaiting = Math.max(stats.peakWaiting, stats.waiting);
  if (stats.waiting > 0 && stats.firstWaitWeek === null && stats.day > 0) stats.firstWaitWeek = Math.ceil(stats.day / CONFIG.turnDays);
  // 종료 조건: 비감염자(S)가 없으면 모두 한 번 이상 감염된 것 / 감염자가 모두 사라져도 종료
  if (c.S === 0) { stats.ended = true; stats.endReason = 'all'; }
  else if ((c.E1 + c.E2 + c.I1 + c.I2) === 0) { stats.ended = true; stats.endReason = 'over'; }
  else { stats.ended = false; stats.endReason = ''; }
}

// 사람 모양(픽셀 아트): 갈색 머리, 살구색 얼굴, 몸통. 몸통 색(#397775 자리)만 감염 상태에 따라 바뀐다.
// 비율은 첨부 이미지와 같다 (가로 1 : 세로 2.2). (x, y)는 사람의 가운데.
const PERSON = { w: 6, h: 13.2, hair: '#633519', skin: '#fddbc4' };
function drawPerson(ctx, x, y, bodyColor, scale = 1) {
  const w = PERSON.w * scale, h = PERSON.h * scale, l = x - w / 2, t = y - h / 2;
  ctx.fillStyle = PERSON.hair;  ctx.fillRect(l, t, w, h * 0.202);                    // 머리카락 (양옆은 이마 아래까지 내려옴)
  ctx.fillStyle = PERSON.skin;  ctx.fillRect(l + w * 0.178, t + h * 0.131, w * 0.644, h * 0.07);   // 이마 (머리카락 가운데가 파인 곳)
  ctx.fillRect(l, t + h * 0.202, w, h * 0.201);                                     // 얼굴
  ctx.fillStyle = bodyColor;    ctx.fillRect(l, t + h * 0.403, w, h * 0.597);        // 몸통
}

function drawWorld(ctx) {
  ctx.clearRect(0, 0, WORLD_W, WORLD_H);

  // 병원 구역과 병상
  ctx.fillStyle = '#243044'; ctx.strokeStyle = '#4c6a92'; ctx.lineWidth = 2;
  ctx.fillRect(HOSPITAL.x, HOSPITAL.y, HOSPITAL.w, HOSPITAL.h);
  ctx.strokeRect(HOSPITAL.x, HOSPITAL.y, HOSPITAL.w, HOSPITAL.h);
  ctx.fillStyle = '#9fb7d6'; ctx.font = '13px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('병원 ' + stats.bedsUsed + '/' + params.beds, HOSPITAL.x + 8, HOSPITAL.y + 18);
  ctx.strokeStyle = '#3d5578'; ctx.lineWidth = 1;
  const shown = Math.min(params.beds, 100);
  for (let i = 0; i < shown; i++) { const p = bedPos(i); ctx.strokeRect(p.x - 5, p.y - 5, 10, 10); }

  // 새 감염 표시
  for (const f of flashes) {
    ctx.strokeStyle = 'rgba(244,211,94,' + f.life + ')'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(f.x, f.y, 6 + (1 - f.life) * 16, 0, Math.PI * 2); ctx.stroke();
  }

  // 사람들
  for (const a of agents) {
    let x = a.x, y = a.y;
    if (a.bed >= 0) { const p = bedPos(a.bed); x = p.x; y = p.y; }
    ctx.globalAlpha = a.state === 'D' ? 0.6 : 1;
    drawPerson(ctx, x, y, TYPES[a.state].color, a.state === 'D' ? 0.8 : 1);
    if (a.state === 'I2' && a.bed < 0) {   // 병상을 못 받은 중증자 표시
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function updateFlashes(dt) {
  for (const f of flashes) f.life -= dt * 1.5;
  flashes = flashes.filter(f => f.life > 0);
}
