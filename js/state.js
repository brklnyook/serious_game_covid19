// 게임 변수와 진행 현황

// 사람의 종류
const TYPES = {
  S:  { name: '비감염(S)',        color: '#5aa9e6' },
  E1: { name: '잠복·전파불가(E1)', color: '#f4d35e' },
  E2: { name: '잠복·전파가능(E2)', color: '#f59e42' },
  I1: { name: '경증(I1)',         color: '#ef6f6c' },
  I2: { name: '중증(I2)',         color: '#b5179e' },
  R:  { name: '회복(R)',          color: '#6bd68c' },
  D:  { name: '사망(D)',          color: '#7d8590' },
};
const TYPE_KEYS = Object.keys(TYPES);

// 조작 변수 (화면 오른쪽 패널의 슬라이더와 연결)
const PARAM_DEFS = [
  { group: '전파', key: 'pTrans',   label: '전파 확률',  min: 0.02, max: 1,  step: 0.01, def: 0.3,
    fmt: v => Math.round(v * 100) + '%', hint: '접촉 1회당 감염될 확률' },
  { group: '전파', key: 'contacts', label: '접촉 수',    min: 0,    max: 10, step: 1,    def: 3,
    fmt: v => v + '명/일', hint: '전파 가능자가 하루에 만나는 사람 수 (퍼지는 속도)' },
  { group: '기간', key: 'e1Days',   label: 'E1 기간',    min: 1,    max: 10, step: 1,    def: 3,
    fmt: v => v + '일', hint: '감염 후 전파가 시작되기까지' },
  { group: '기간', key: 'e2Days',   label: 'E2 기간',    min: 1,    max: 10, step: 1,    def: 2,
    fmt: v => v + '일', hint: '전파 시작 후 증상이 나타나기까지' },
  { group: '의료', key: 'severe',   label: '중증 비율',  min: 0,    max: 0.6, step: 0.01, def: 0.15,
    fmt: v => Math.round(v * 100) + '%', hint: '증상이 나타난 사람 중 중증이 되는 비율' },
  { group: '의료', key: 'beds',     label: '병상 용량',  min: 0,    max: 100, step: 1,   def: 15,
    fmt: v => v + '개', hint: '병상이 부족하면 중증자의 사망 위험이 커짐' },
];

// +/- 버튼을 한 번 누를 때 변하는 크기
const BTN_STEP = { pTrans: 0.05, contacts: 1, e1Days: 1, e2Days: 1, severe: 0.05, beds: 5 };
const POLICY_BTN_STEP = 0.05;

// 고정 설정
const CONFIG = {
  turnDays: 7,         // 한 턴 = 한 주 = 7일
  population: 300,
  seeds: 3,            // 처음 감염자(E2) 수
  dayLength: 0.6,      // 1일 = 0.6초 (1배속)
  contactRadius: 70,   // 접촉이 가능한 거리(px)
  i1Days: 7,           // 경증 회복까지
  i2Days: 10,          // 중증 회복까지
  deathBed: 0.01,      // 병상 있을 때 하루 사망 확률
  deathNoBed: 0.08,    // 병상 없을 때 하루 사망 확률
};

const params = {};
PARAM_DEFS.forEach(d => params[d.key] = d.def);

// 대응 정책 (플레이 중에 켜고 끈다). 정책을 추가할 때는 이 목록에 항목을 더한다.
// 아래 숫자는 게임용 예시 값이다.
const POLICY_DEFS = [
  { key: 'gathering', label: '모임 규모 제한', strengthLabel: '제한 강도',
    min: 0.05, max: 0.9, step: 0.01, def: 0.33,
    hint: '켜면 기본 접촉 수가 이 비율만큼 줄어듦' },
];
const policy = {};
POLICY_DEFS.forEach(d => policy[d.key] = { on: false, strength: d.def });

// 켜고 끄기만 하는 정책. cut = 기본 접촉 수를 줄이는 비율 (게임 테스트용 값)
// 코드는 Oxford 정책 분류(OxCGRT)의 C1, C2를 따른다.
const TOGGLE_POLICIES = [
  { key: 'online', code: 'C1', label: '온라인 수업', en: 'School closing',    cut: 0.10 },
  { key: 'remote', code: 'C2', label: '재택근무',   en: 'Workspace closing', cut: 0.20 },
];
TOGGLE_POLICIES.forEach(d => policy[d.key] = { on: false });
const MAX_TOTAL_CUT = 0.9;   // 정책을 다 켜도 접촉이 이 비율 넘게 줄지는 않음

// 전파 확률에 작용하는 정책 (접촉 수가 아니라 한 번의 접촉에서 옮을 확률을 줄인다). cut = 감소 비율 (게임 테스트용 값)
//  - 마스크 착용·환기: 모든 전파자의 전파 확률을 cut만큼 줄인다
//  - 격리: 증상이 있는 감염자(경증 I1, 중증 I2, 의심환자=증상 있는 사람)의 전파 확률을 cut만큼 더 줄인다.
//          증상이 없는 잠복기 전파자(E2)는 알아낼 수 없어 영향을 받지 않는다.
const TRANS_POLICIES = [
  { key: 'mask',      label: '마스크 착용·환기', en: 'Masks & ventilation', cut: 0.10, targets: null },
  { key: 'isolation', label: '격리',            en: 'Isolation',           cut: 0.30, targets: ['I1', 'I2'] },
];
TRANS_POLICIES.forEach(d => policy[d.key] = { on: false });

// 전파자(상태 state)가 한 번의 접촉에서 감염시킬 확률: 기본 전파 확률에 켜진 정책을 곱한다
function effectiveTrans(state) {
  let p = params.pTrans;
  for (const d of TRANS_POLICIES) {
    if (policy[d.key].on && (!d.targets || d.targets.includes(state))) p *= (1 - d.cut);
  }
  return Math.round(p * 10000) / 10000;
}

// 화면 표시용 퍼센트: 소수 첫째 자리까지 (0.3 → "30%", 0.189 → "18.9%")
function fmtPct(x) { return Number((x * 100).toFixed(1)) + '%'; }

// 켜진 정책들의 접촉 수 감소율 합 (온라인 수업 + 재택근무 + 모임 규모 제한)
function totalCut() {
  let cut = 0;
  for (const d of TOGGLE_POLICIES) if (policy[d.key].on) cut += d.cut;
  if (policy.gathering.on) cut += policy.gathering.strength;
  return Math.min(MAX_TOTAL_CUT, Math.round(cut * 1000) / 1000);
}

// 켜진 정책 이름 목록 (표시용)
function activePolicyNames() {
  const names = TOGGLE_POLICIES.filter(d => policy[d.key].on).map(d => d.label);
  if (policy.gathering.on) names.push('모임 규모 제한');
  for (const d of TRANS_POLICIES) if (policy[d.key].on) names.push(d.label);
  if (policy.vaccine && policy.vaccine.on) names.push('백신(예방접종)');
  return names;
}

// 모든 정책 끄기 (초기화에서 사용)
function resetPolicies() { Object.keys(policy).forEach(k => policy[k].on = false); }

// 실제 시뮬레이션에 적용되는 접촉 수 (기본 접촉 수에 켜진 정책을 반영). 소수 그대로 둔다.
function effectiveContacts() {
  return Math.max(0, Math.round(params.contacts * (1 - totalCut()) * 100) / 100);
}

// 화면 표시용: 소수 첫째 자리까지 (3 → "3", 2.01 → "2", 0.67 → "0.7")
function fmtContacts(c) { return String(Number(c.toFixed(1))); }

// 하루에 실제로 만나는 사람 수: 소수는 확률로 올리거나 내려서 평균이 적용 접촉 수와 같아지게 함
function rollContacts(c) {
  const base = Math.floor(c);
  return base + (Math.random() < c - base ? 1 : 0);
}

// 진행 현황
const stats = {
  day: 0, counts: {}, bedsUsed: 0, waiting: 0,
  totalInfected: 0, peakI: 0, ended: false,
  endReason: '',                       // 'all' = 전원 감염, 'over' = 감염자 소멸
  weekStartInfected: 0, weekStartDead: 0,   // 이번 턴 시작 시점 (주간 요약용)
  firstWaitWeek: null, firstDeficitWeek: null, firstBedWeek: null,   // 피드백용: 병상 대기가 처음 생긴 주차, 예산이 처음 마이너스가 된 주차, 병상을 처음 늘린 주차
  rtLog: [],                                // 하루마다 { cases: 그날 전파 가능 단계(E2·I1·I2) 인원, inf: 그날 새로 감염된 인원 } (Rₜ 계산용)
  peakCur: 0, peakWaiting: 0,               // 최종 결과용: 최대 동시 감염자(E1+E2+I1+I2), 최대 병상 대기 인원
};

function resetStats() {
  stats.day = 0; stats.bedsUsed = 0; stats.waiting = 0;
  stats.totalInfected = CONFIG.seeds; stats.peakI = 0; stats.ended = false; stats.endReason = '';
  stats.weekStartInfected = CONFIG.seeds; stats.weekStartDead = 0;
  stats.peakCur = 0; stats.peakWaiting = 0; stats.rtLog = [];
  stats.firstWaitWeek = null; stats.firstDeficitWeek = null; stats.firstBedWeek = null;
  TYPE_KEYS.forEach(k => stats.counts[k] = 0);
}
resetStats();
