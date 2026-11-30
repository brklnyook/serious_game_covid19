// 감염재생산지수 Rₜ: 감염자 한 명이 평균 몇 명에게 새로 감염을 옮기는지 (Rₜ=1.5면 감염자 10명이 평균 약 15명에게 옮긴다).
// 실제로 일어난 감염으로 계산한다: 최근 7일의 "새 감염 수 ÷ 감염자·일 수"(감염자 한 명이 하루에 옮기는 평균 인원)에
// 감염자 한 명의 평균 전파 가능 기간(일)을 곱한다. 정책, 접종, 병상 입원, 지역적인 감염 확산이 모두 결과에 반영된다.
const RT_WINDOW = 7;   // 최근 며칠의 기록으로 계산할지

// 전파 가능 단계(E2 → I1 또는 I2)에 머무는 평균 일수
function meanInfectiousDays() {
  return params.e2Days + (1 - params.severe) * CONFIG.i1Days + params.severe * CONFIG.i2Days;
}

function rtNow() {
  const w = stats.rtLog.slice(-RT_WINDOW);
  const cases = w.reduce((t, d) => t + d.cases, 0), inf = w.reduce((t, d) => t + d.inf, 0);
  return cases > 0 ? inf / cases * meanInfectiousDays() : 0;   // 감염자가 없으면 0
}

// 화면 표시용: 소수 첫째 자리 (1.84 → 1.8, 2 → 2)
function rtValue() { return Number(rtNow().toFixed(1)); }

// 둘째 주부터 적용: 첫 주를 마치고 둘째 주를 시작한 뒤(또는 그 이후 일 단위 검사)에만 참
function rtActive() { return stats.day > CONFIG.turnDays || (stats.day === CONFIG.turnDays && !running); }

// 경고 카드에 보여 줄 현재 값 기준 문구
function rtAlert() {
  const r = rtValue();
  if (r === 1) return '현재 Rₜ는 1입니다. 신규 감염이 대체로 유지되는 수준입니다.';
  if (r > 1) return '현재 Rₜ는 ' + r + '입니다. 이 상태가 이어지면 신규 감염이 늘어날 수 있습니다.';
  return '현재 Rₜ는 ' + r + '입니다. 신규 감염이 줄어드는 방향입니다.';
}

// 주간 기록: 유행곡선 평탄화 카드 판정에 쓴다 (주가 끝날 때마다 한 칸씩 쌓인다)
//  - rt: 그 주 끝의 Rₜ, over: 그 주에 하루라도 동시 치료 필요 환자(입원 + 대기)가 의료 용량(병상)을 넘었는지, policy: 방역 정책 시행 여부
const weekLog = [];
const weekCur = { over: false };

function resetWeekLog() { weekLog.length = 0; weekCur.over = false; }

// 하루가 지날 때마다 호출: 그날 치료가 필요한 중증 환자 수가 그날의 의료 용량을 넘었는지 기록
function noteDay() {
  if (stats.bedsUsed + stats.waiting > params.beds) weekCur.over = true;
}

// 7일을 채운 주가 끝날 때 호출 (게임이 7일 미만으로 끝난 주는 기록하지 않는다)
function recordWeek() {
  if (stats.day % CONFIG.turnDays === 0)
    weekLog.push({ rt: rtValue(), over: weekCur.over, policy: activePolicyNames().length > 0 });
  weekCur.over = false;
}

// 둘째 주가 끝난 뒤부터: 최근 2주 모두 방역 정책 시행 + Rₜ 1 미만 + 중증 환자 수가 매일 의료 용량 이내
function flattened() {
  const last = weekLog.slice(-2);
  return last.length === 2 && last.every(w => w.policy && w.rt < 1 && !w.over);
}
