// 감염 추이 사이드바: 주(턴)가 끝날 때마다 누적 감염자 수를 기록해 막대 + 선 그래프로 보여 준다.
// 사이드바를 접고 펼쳐도 게임 진행과 기록에는 영향이 없다. 새 게임을 시작하면 기록을 지운다.
const TREND = {
  history: [],     // [{ day, total }]  total = 그날까지의 누적 감염자 수 (회복·사망자 포함)
  rt: [],          // [{ day, v }]  v = 그날 계산이 끝난 뒤의 Rₜ (최근 7일 기준). 1일 차부터 기록한다
  daily: [],       // [{ day, cur }]  cur = 그날 계산이 끝난 뒤의 현재 감염자 수 (E1+E2+I1+I2, I2에 입원 중인 H 포함)
  mode: 'total',   // 'total' = 누적 감염자(막대+선), 'current' = 현재 감염자(일별 선 그래프), 'rt' = Rₜ(일별 선 그래프)
  open: false,
  geo: null,       // 마지막으로 그린 그래프의 좌표 변환 정보 (마우스·터치 위치 → 막대)
};
const TREND_VIEW = { W: 340, H: 236, L: 48, R: 12, T: 14, B: 44 };   // SVG 좌표계와 여백
const BAR_COLOR = '#3a7bd5', LINE_COLOR = '#9ec5ff';                   // 선은 막대보다 연한 색

const trendEl = id => document.getElementById(id);

// 새 게임: 기록을 비우고 초기 감염자 수를 0일 차 값으로 기록한다
function resetTrend() {
  TREND.history = [{ day: 0, total: stats.totalInfected }];
  TREND.daily = []; TREND.rt = [];
  recordDaily();   // 0일 차 초기값
  renderTrend();
}

// 현재 감염자 수: 각 사람은 지금 속한 구획에서 한 번만 센다. 회복자(R)·사망자(D)는 제외한다.
// 입원 중인 환자(H)는 I2 구획 안에 있으므로 I2에 이미 들어 있다.
function currentInfected() {
  const c = stats.counts;
  return c.E1 + c.E2 + c.I1 + c.I2;
}

// 하루 계산이 끝날 때마다 호출 (0일 차 포함)
function recordDaily() {
  const cur = currentInfected(), last = TREND.daily[TREND.daily.length - 1];
  if (last && last.day === stats.day) last.cur = cur; else TREND.daily.push({ day: stats.day, cur });
  if (stats.day > 0) {   // Rₜ는 하루가 지나야 계산된다
    const rt = rtNow(), lastRt = TREND.rt[TREND.rt.length - 1];
    if (lastRt && lastRt.day === stats.day) lastRt.v = rt; else TREND.rt.push({ day: stats.day, v: rt });
  }
  if (TREND.mode !== 'total') renderTrend();   // 누적 그래프를 보는 중에는 다시 그리지 않는다
}

// 주 종료(또는 게임 종료) 때 그날의 누적 감염자 수를 기록한다.
// stats.totalInfected는 새 감염이 생길 때마다 늘어나므로 "전 주 누적값 + 이번 주 신규 감염자"와 같다.
function recordTrend() {
  const last = TREND.history[TREND.history.length - 1];
  if (last && last.day === stats.day) last.total = stats.totalInfected;   // 같은 날 중복 기록 방지
  else TREND.history.push({ day: stats.day, total: stats.totalInfected });
  renderTrend();
}

// 말풍선·접근성용 이름: 0일 차는 게임 시작, 그 뒤는 "N주차 종료 (M일)"
function trendLabel(p) {
  return p.day === 0 ? '게임 시작 (0일)' : Math.ceil(p.day / 7) + '주차 종료 (' + p.day + '일)';
}

function renderTrend() {
  for (const b of document.querySelectorAll('#trendMode [data-mode]')) {   // 전환 버튼 표시
    const on = b.dataset.mode === TREND.mode;
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
  }
  trendEl('trendNoteTotal').hidden = TREND.mode !== 'total';
  trendEl('trendNoteCur').hidden = TREND.mode !== 'current';
  trendEl('trendNoteRt').hidden = TREND.mode !== 'rt';
  if (TREND.mode === 'current') return renderCurrentChart();
  if (TREND.mode === 'rt') return renderRtChart();
  const pts = TREND.history, last = pts[pts.length - 1];
  trendEl('trendLatest').innerHTML = '누적 감염자 <b>' + last.total + '</b>명 <small>(' + last.day + '일 기준)</small>';

  const { W, H, L, R, T, B } = TREND_VIEW, pw = W - L - R, ph = H - T - B;
  const cap = CONFIG.population;
  const yMax = Math.min(cap, Math.max(50, Math.ceil(last.total / 50) * 50));   // 50 단위로 자동 조정, 전체 인구 이하
  const step = yMax <= 50 ? 10 : yMax <= 100 ? 20 : 50;
  const pad = 3.5, x0 = -pad, x1 = Math.max(last.day + pad, 24.5);              // 처음 4주는 같은 폭으로 시작
  const xs = d => L + (d - x0) / (x1 - x0) * pw, ys = v => T + ph - v / yMax * ph;
  let gap = 7; for (let i = 1; i < pts.length; i++) gap = Math.min(gap, pts[i].day - pts[i - 1].day);
  const bw = Math.min(4.9, gap * 0.8) / (x1 - x0) * pw;                           // 막대 폭 (일 단위 → px)

  let s = '<svg id="trendSvg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="누적 감염자 수 막대·선 그래프. 최신 ' +
    last.total + '명 (' + last.day + '일 기준)"><title>누적 감염자 수 추이</title>';
  for (let v = 0; v <= yMax; v += step) {   // 세로 눈금과 보조선
    s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + ys(v) + '" y2="' + ys(v) + '" class="gridLine"/>' +
      '<text x="' + (L - 6) + '" y="' + (ys(v) + 4) + '" class="tick" text-anchor="end">' + v + '</text>';
  }
  s += '<line x1="' + L + '" x2="' + L + '" y1="' + T + '" y2="' + (T + ph) + '" class="axisLine"/>' +
    '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + (T + ph) + '" y2="' + (T + ph) + '" class="axisLine"/>';
  for (const p of pts) {                     // 막대
    const h = p.total / yMax * ph;
    s += '<rect class="trendBar" x="' + (xs(p.day) - bw / 2).toFixed(1) + '" y="' + (T + ph - h).toFixed(1) +
      '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + BAR_COLOR + '"/>';
  }
  if (pts.length > 1) {                      // 막대 꼭대기를 잇는 선 (막대보다 연한 색)
    s += '<polyline class="trendLine" fill="none" stroke="' + LINE_COLOR + '" stroke-width="2.5" stroke-linejoin="round" points="' +
      pts.map(p => xs(p.day).toFixed(1) + ',' + ys(p.total).toFixed(1)).join(' ') + '"/>';
  }
  for (const p of pts) s += '<circle class="trendDot" cx="' + xs(p.day).toFixed(1) + '" cy="' + ys(p.total).toFixed(1) + '" r="3" fill="' + LINE_COLOR + '"/>';
  let lastX = -99;                           // 가로 눈금: 겹치지 않게 간격을 두고 표시
  for (const p of pts) {
    const x = xs(p.day);
    if (x - lastX >= 26) { s += '<text x="' + x.toFixed(1) + '" y="' + (T + ph + 15) + '" class="tick" text-anchor="middle">' + p.day + '</text>'; lastX = x; }
  }
  s += '<text x="' + (L + pw / 2) + '" y="' + (H - 6) + '" class="axisTitle" text-anchor="middle">게임 진행 일차 (일)</text>' +
    '<text x="12" y="' + (T + ph / 2) + '" class="axisTitle" text-anchor="middle" transform="rotate(-90 12 ' + (T + ph / 2) + ')">누적 감염자 수 (명)</text>' +
    '<line id="trendGuide" class="guide" x1="0" x2="0" y1="' + T + '" y2="' + (T + ph) + '" visibility="hidden"/></svg>' +
    '<div id="trendTip" class="trendTip" hidden></div>';
  trendEl('trendChart').innerHTML = s;
  TREND.geo = { x0, x1, xs, ys, L, pw, W, H, pts: pts.map(p => ({ day: p.day, v: p.total })),
    text: p => trendLabel({ day: p.day }) + ' · 누적 감염자 ' + p.v + '명' };
}

// 선 그래프 공통 (현재 감염자, Rₜ): o = { pts:[{day,v}], lastDay, yMax, step, tick(v), ref(기준선 값, 선택), latest(HTML), label, yTitle, text(p) }
function renderLineChart(o) {
  trendEl('trendLatest').innerHTML = o.latest;
  const { W, H, L, R, T, B } = TREND_VIEW, pw = W - L - R, ph = H - T - B;
  const x0 = 0, x1 = Math.max(o.lastDay, 28);   // 처음 4주는 같은 폭으로 시작
  const xs = d => L + (d - x0) / (x1 - x0) * pw, ys = v => T + ph - v / o.yMax * ph;
  let s = '<svg id="trendSvg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + o.label + '"><title>' + o.label + '</title>';
  for (let v = 0; v <= o.yMax + 1e-9; v += o.step) {
    s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + ys(v) + '" y2="' + ys(v) + '" class="gridLine"/>' +
      '<text x="' + (L - 6) + '" y="' + (ys(v) + 4) + '" class="tick" text-anchor="end">' + o.tick(v) + '</text>';
  }
  s += '<line x1="' + L + '" x2="' + L + '" y1="' + T + '" y2="' + (T + ph) + '" class="axisLine"/>' +
    '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + (T + ph) + '" y2="' + (T + ph) + '" class="axisLine"/>';
  const tickStep = x1 <= 28 ? 7 : x1 <= 56 ? 14 : x1 <= 112 ? 28 : 56;   // 가로 눈금은 7일 단위로 시작해 길어지면 넓힌다
  for (let d = 0; d <= x1; d += tickStep)
    s += '<text x="' + xs(d).toFixed(1) + '" y="' + (T + ph + 15) + '" class="tick" text-anchor="middle">' + d + '</text>';
  if (o.ref !== undefined)   // 기준선 (Rₜ = 1)
    s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + ys(o.ref) + '" y2="' + ys(o.ref) + '" class="refLine"/>' +
      '<text x="' + (W - R - 2) + '" y="' + (ys(o.ref) - 4) + '" class="refText" text-anchor="end">Rₜ = ' + o.ref + '</text>';
  const last = o.pts[o.pts.length - 1];
  if (o.pts.length > 1)
    s += '<polyline class="trendLine" fill="none" stroke="' + LINE_COLOR + '" stroke-width="2.5" stroke-linejoin="round" points="' +
      o.pts.map(p => xs(p.day).toFixed(1) + ',' + ys(p.v).toFixed(1)).join(' ') + '"/>';
  if (last) s += '<circle class="trendDot" cx="' + xs(last.day).toFixed(1) + '" cy="' + ys(last.v).toFixed(1) + '" r="3" fill="' + LINE_COLOR + '"/>';
  s += '<text x="' + (L + pw / 2) + '" y="' + (H - 6) + '" class="axisTitle" text-anchor="middle">게임 진행 일차 (일)</text>' +
    '<text x="12" y="' + (T + ph / 2) + '" class="axisTitle" text-anchor="middle" transform="rotate(-90 12 ' + (T + ph / 2) + ')">' + o.yTitle + '</text>' +
    '<line id="trendGuide" class="guide" x1="0" x2="0" y1="' + T + '" y2="' + (T + ph) + '" visibility="hidden"/></svg>' +
    '<div id="trendTip" class="trendTip" hidden></div>';
  trendEl('trendChart').innerHTML = s;
  TREND.geo = { x0, x1, xs, ys, L, pw, W, H, pts: o.pts, text: o.text };
}

// 현재 감염자 수: 매일 기록한 값을 이은 선 그래프
function renderCurrentChart() {
  const pts = TREND.daily.map(p => ({ day: p.day, v: p.cur })), last = pts[pts.length - 1];
  const yMax = Math.min(CONFIG.population, Math.max(50, Math.ceil(Math.max(...pts.map(p => p.v)) / 50) * 50));
  renderLineChart({ pts, lastDay: last.day, yMax, step: yMax <= 50 ? 10 : yMax <= 100 ? 20 : 50, tick: v => v,
    latest: '현재 감염자 <b>' + last.v + '</b>명 <small>(' + last.day + '일 기준)</small>',
    label: '현재 감염자 수 선 그래프. 최신 ' + last.v + '명 (' + last.day + '일 기준)', yTitle: '현재 감염자 수 (명)',
    text: p => p.day + '일 차 · 현재 감염자 ' + p.v + '명' });
}

// Rₜ: 매일 기록한 값(최근 7일 기준)을 이은 선 그래프, Rₜ = 1 기준선 포함. 1일 차부터 값이 있다.
function renderRtChart() {
  const pts = TREND.rt, last = pts[pts.length - 1];
  const peak = pts.length ? Math.max(...pts.map(p => p.v)) : 0;
  const yMax = Math.max(2, Math.ceil(peak)), step = yMax <= 4 ? 0.5 : yMax <= 8 ? 1 : 2;
  renderLineChart({ pts, lastDay: last ? last.day : 0, yMax, step, tick: v => Number(v.toFixed(1)), ref: 1,
    latest: last ? 'Rₜ <b>' + Number(last.v.toFixed(1)) + '</b> <small>(' + last.day + '일 기준, 최근 7일)</small>'
      : 'Rₜ <b>—</b> <small>(1일 차부터 계산)</small>',
    label: 'Rₜ 선 그래프. ' + (last ? '최신 ' + Number(last.v.toFixed(1)) + ' (' + last.day + '일 기준)' : '아직 기록 없음'), yTitle: '감염재생산지수 Rₜ',
    text: p => p.day + '일 차 · Rₜ ' + Number(p.v.toFixed(1)) });
}

// 마우스를 올리거나 터치한 위치에서 가장 가까운 막대의 주차와 누적 감염자 수를 말풍선으로 보여 준다
function showTrendTip(e) {
  const svg = trendEl('trendSvg'), tip = trendEl('trendTip'), g = TREND.geo;
  if (!svg || !tip || !g || !g.pts.length) return;
  const r = svg.getBoundingClientRect();
  const vx = (e.clientX - r.left) / r.width * g.W;
  const day = g.x0 + (vx - g.L) / g.pw * (g.x1 - g.x0);
  let best = g.pts[0];
  for (const p of g.pts) if (Math.abs(p.day - day) < Math.abs(best.day - day)) best = p;
  tip.textContent = g.text(best);
  tip.hidden = false;
  const px = g.xs(best.day) / g.W * r.width, py = g.ys(best.v) / g.H * r.height;
  tip.style.left = Math.min(Math.max(px, 70), r.width - 70) + 'px';
  tip.style.top = Math.max(py - 8, 22) + 'px';
  const guide = trendEl('trendGuide');
  guide.setAttribute('x1', g.xs(best.day)); guide.setAttribute('x2', g.xs(best.day)); guide.setAttribute('visibility', 'visible');
}

function hideTrendTip() {
  const tip = trendEl('trendTip'), guide = trendEl('trendGuide');
  if (tip) tip.hidden = true;
  if (guide) guide.setAttribute('visibility', 'hidden');
}

// 사이드바 열기/닫기: 게임은 멈추지 않고, 기록도 그대로다
function setTrendOpen(open) {
  TREND.open = open;
  trendEl('trendSidebar').classList.toggle('open', open);
  trendEl('trendSidebar').setAttribute('aria-hidden', String(!open));
  trendEl('trendToggle').classList.toggle('hidden', open);
  trendEl('trendToggle').setAttribute('aria-expanded', String(open));
  const focusEl = trendEl(open ? 'trendClose' : 'trendToggle');
  if (focusEl && focusEl.focus) focusEl.focus();
}

function setupTrend() {
  trendEl('trendToggle').addEventListener('click', () => setTrendOpen(true));
  trendEl('trendClose').addEventListener('click', () => setTrendOpen(false));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && TREND.open) setTrendOpen(false); });
  trendEl('trendMode').addEventListener('click', e => {   // 누적 감염자 / 현재 감염자 전환 (기록은 그대로 둔다)
    const b = e.target && e.target.closest ? e.target.closest('[data-mode]') : null;
    if (!b || b.dataset.mode === TREND.mode) return;
    TREND.mode = b.dataset.mode; renderTrend();
    const again = document.querySelector('#trendMode [data-mode="' + TREND.mode + '"]');
    if (again && again.focus) again.focus();
  });
  const chart = trendEl('trendChart');   // 그래프는 다시 그려지므로 바깥 칸에서 마우스·터치 이벤트를 받는다
  chart.addEventListener('pointermove', showTrendTip);
  chart.addEventListener('pointerdown', showTrendTip);
  chart.addEventListener('pointerleave', hideTrendTip);
  setTrendOpen(false);   // 기본은 접힘 (◀ 버튼만 보임)
}
