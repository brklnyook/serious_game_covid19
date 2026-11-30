// 게임 루프와 버튼 연결 (한 주 = 한 턴 = 7일)
const TIME_SCALE = 0.5;   // 하루 = 1.2초 (CONFIG.dayLength 0.6초 ÷ 0.5)
let running = false;
let dayAcc = 0;      // 현재 하루 중 지난 고정 단계 수 (게임 시간 기준, 배속과 무관)
let gameAcc = 0;     // 화면에서 흐른 시간을 게임 시간으로 바꿔 쌓아 둔 값 (배속만 이 값에 곱해진다)
let playSpeed = 1;   // 재생 속도 (1x, 2x, 4x). 화면에서 시간이 흐르는 빠르기에만 적용된다
// 게임은 배속과 상관없이 같은 크기의 고정 시간 단계로만 진행한다. 하루 = STEPS_PER_DAY 단계.
// 그래서 같은 시작 상태와 난수라면 1x든 4x든 감염 기록과 예산 정산 결과가 같다.
const FIXED_STEP = 1 / 120;
const STEPS_PER_DAY = Math.round(CONFIG.dayLength / FIXED_STEP);   // 0.6초 ÷ (1/120초) = 72단계
let lastTime = performance.now();
const ctx = document.getElementById('world').getContext('2d');

// 병상 변수를 바꾸면 바로 입원 상태를 다시 계산
window.onParamChange = () => { assignBeds(); countStats(); updateStatusBar(running); };

function atTurnBoundary() { return stats.day > 0 && stats.day % CONFIG.turnDays === 0; }

// 진행 중에는 "1주 진행" 버튼을 비활성화해서 중복 실행을 막는다 (시작 화면의 설정을 끝내기 전에도 막는다)
function setRunning(v) {
  running = v;
  const btn = document.getElementById('btnPlay');
  btn.disabled = v || stats.ended || !setupDone;
  btn.textContent = '1주 진행';
  lockControls(v);   // 진행 중에는 정책·병상 변경을 잠근다
}

function resetGame() {
  setupDone = false;   // 초기화하면 시작 화면에서 감염병 설정을 다시 할 수 있다 (값은 직전 설정이 남아 있음)
  hideModal(); resetPolicyUI(); resetBedsUI(); resetBudget(); resetCards(); createWorld(); resetTrend(); dayAcc = 0; gameAcc = 0; setRunning(false);   // 진행 중이던 턴, 정책, 병상, 예산, 카드, 감염 추이를 모두 초기화
  renderBudget(); renderCards(); renderVaccine(); drawWorld(ctx); updateStatusBar(false);
  showSetupModal(finishSetup);
}

// 시작 화면에서 "설정 완료": 감염병 설정을 확정(이후 변경 불가)하고 창을 닫는다. 1주차는 "1주 진행"으로 시작한다.
function finishSetup() {
  setupDone = true;
  DISEASE_KEYS.forEach(key => showSetupValue(PARAM_DEFS.find(p => p.key === key)));
  hideModal(); setRunning(false); refreshContactLines(); updateStatusBar(false);
}

// 1주(7일) 진행 시작
function startWeek() {
  if (running || stats.ended || !setupDone) return;
  hideModal();
  stats.weekStartInfected = stats.totalInfected;   // 이번 턴 시작 시점 기록 (주간 요약용)
  stats.weekStartDead = stats.counts.D;
  dayAcc = 0; gameAcc = 0; weekCur.over = false;
  commitWeekExpense();
  if (stats.firstBedWeek === null && budget.committed.some(i => i.key === 'beds')) stats.firstBedWeek = currentWeek();   // 병상을 처음 늘린 주
  // 주 시작에 선택한 정책·병상 비용을 이번 주 지출로 확정
  vaccinateWeek(); renderVaccine();   // 예방접종 시행 중이면 이번 주 접종자를 뽑는다
  awardCards(); refreshCards();   // 시행한 정책에 따른 개념 카드 획득
  setRunning(true); renderBudget(); updateStatusBar(true);
}

// 한 주가 끝났거나 게임이 끝났을 때 정산하고 가운데 창을 띄운다 (멈출 때마다 정확히 한 번만 호출됨)
function endOfStep() {
  dayAcc = 0; gameAcc = 0; setRunning(false);
  const s = settleWeek();
  if (budget.balance < 0 && stats.firstDeficitWeek === null) stats.firstDeficitWeek = Math.ceil(stats.day / CONFIG.turnDays);   // 첫 적자 주차
  // 7일을 못 채우고 끝나는 경우에도 정산한다
  recordWeek(); if (awardCards().length) refreshCards();   // 주간 기록(Rₜ·의료 용량)을 남기고 평탄화 카드를 판정한다
  recordTrend();            // 감염 추이: 이 주의 누적 감염자 수를 기록한다 (주 종료·게임 종료마다 한 번)
  renderBudget(); renderCards();   // 카드의 현재 값 문구(Rₜ)도 갱신
  const c = stats.counts;
  const lines = [
    '이번 주 새 감염 <b>' + (stats.totalInfected - stats.weekStartInfected) + '</b>명, 사망 <b>' + (c.D - stats.weekStartDead) + '</b>명',
    '비감염 S <b>' + c.S + '</b> · 잠복 E1+E2 <b>' + (c.E1 + c.E2) + '</b> · 증상 I1+I2 <b>' + (c.I1 + c.I2) + '</b>',
    '회복 R <b>' + c.R + '</b> · 사망 D <b>' + c.D + '</b>',
    '병상 <b>' + stats.bedsUsed + '/' + params.beds + '</b> · 대기 중증 <b>' + stats.waiting + '</b>',
    '정산: 수입 <b>' + fmtMoney(s.income) + '</b> − 지출 <b>' + fmtMoney(s.expense) + '</b>' +
      (s.items.length ? ' (' + s.items.map(i => i.label + ' ' + fmtMoney(i.amount)).join(', ') + ')' : '') +
      ' → 잔액 <b>' + fmtMoney(s.balance) + '</b>' +
      (stats.day % CONFIG.turnDays !== 0 ? ' (7일 미만으로 끝난 주)' : ''),
  ];
  const weeks = stats.day / CONFIG.turnDays;
  const newCards = takeFreshCards();   // 이번 주에 새로 얻은 개념 카드
  if (newCards.length) lines.push('새 개념 카드: <b>' + newCards.map(c => c.title).join(', ') + '</b> (개념 카드 탭에서 확인)');
  newCards.filter(c => c.gain).forEach(c => lines.push(c.gain));
  if (stats.ended) {
    showReport('다시 시작', resetGame);   // 최종 결과 화면 (전원 감염 또는 확산 차단)
  } else {
    showModal(weeks + '주차 종료', lines, '1주 진행', startWeek);
  }
  updateStatusBar(false);
}

function frame(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;
  if (running) {
    gameAcc += dt * TIME_SCALE * playSpeed;   // 배속은 여기에만 곱해진다: 화면 1초 동안 처리하는 게임 시간이 늘 뿐이다
    while (gameAcc >= FIXED_STEP) {
      gameAcc -= FIXED_STEP;
      moveAgents(FIXED_STEP); updateFlashes(FIXED_STEP);
      if (++dayAcc < STEPS_PER_DAY) continue;
      dayAcc = 0; stepDay(); noteDay(); recordDaily();   // 하루가 끝났다: 전파·상태 변화는 항상 이 한 곳에서 하루에 한 번만 계산
      if (awardCards().length) refreshCards();   // 하루가 지날 때마다 상황 카드(의료용량 초과 등) 조건을 검사한다
      if (stats.ended || atTurnBoundary()) { endOfStep(); break; }   // 종료 조건이 되면 그날 바로 멈춘다
    }
    updateStatusBar(running);
  }
  drawWorld(ctx);
  requestAnimationFrame(frame);
}

document.getElementById('btnPlay').addEventListener('click', startWeek);
document.getElementById('btnReset').addEventListener('click', resetGame);

// 재생 속도 버튼: 진행 중에도 바꿀 수 있다. 하루 계산은 그대로 두고 시간이 흐르는 빠르기만 바뀐다.
document.getElementById('speedBtns').addEventListener('click', e => {
  const b = e.target && e.target.closest ? e.target.closest('[data-speed]') : null;
  if (!b) return;
  playSpeed = Number(b.dataset.speed);
  document.querySelectorAll('#speedBtns [data-speed]').forEach(x => {
    const on = Number(x.dataset.speed) === playSpeed;
    x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on));
  });
});

buildUI();
setupTrend();
setupIntro();
resetGame();      // 뒤쪽에 "감염병 설정" 창이 준비된다
showIntro();      // 처음 열 때만 시작 화면을 위에 띄운다 (초기화·다시 시작에서는 다시 뜨지 않는다)
requestAnimationFrame(frame);
