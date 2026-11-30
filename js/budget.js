// 주간 예산: 턴(주)이 끝날 때 한 번만 정산한다.
// 지출은 "1주 진행"을 누르는 순간(주 시작) 켜져 있던 정책과 병상 수로 확정되어 그 주 정산에 합산된다.
// 나중에 온라인 수업·재택근무를 주간 수입에 반영하려면 weeklyIncome()을 고친다.
const BUDGET = {
  initial: 1000000,     // 초기 예산
  baseIncome: 100000,   // 기본 주간 수입
};

// 비용 (게임용 값). 정책은 켜 둔 주마다 한 번씩, 병상은 늘린 주에만 청구한다.
const COSTS = {
  policyPerWeek: { remote: 25000, gathering: 60000, online: 35000, mask: 30000, isolation: 50000, vaccine: 80000 },
  bedsPerUnit: 150000,   // 병상 BED_UNIT개를 늘릴 때의 비용
  bedUnit: 5,
};
const POLICY_COST_NAMES = { remote: '재택근무', gathering: '모임 규모 제한', online: '온라인 수업',
  mask: '마스크 착용·환기', isolation: '격리', vaccine: '백신(예방접종)' };

const budget = {
  balance: BUDGET.initial,
  lastIncome: null, lastExpense: null,   // null = 아직 정산 전
  bedsOwned: 0,                          // 이미 비용을 낸 병상 수
  committed: [],                         // 이번 주 확정 지출 항목 [{label, amount}]
};

// 이번 주 수입 (정책에 따라 바뀌도록 확장할 자리)
function weeklyIncome() { return BUDGET.baseIncome; }

// 지금 상태로 "1주 진행"을 눌렀을 때 청구될 지출 항목들
function expenseItems() {
  const items = [];
  for (const key of Object.keys(COSTS.policyPerWeek)) {
    if (policy[key].on) items.push({ key, label: POLICY_COST_NAMES[key], amount: COSTS.policyPerWeek[key] });
  }
  const added = Math.max(0, params.beds - budget.bedsOwned);
  if (added > 0) items.push({ key: 'beds', label: '병상 +' + added + '개', amount: added * (COSTS.bedsPerUnit / COSTS.bedUnit) });
  return items;
}

function sumItems(items) { return items.reduce((t, i) => t + i.amount, 0); }

// 주 시작: 이번 주 지출을 확정하고, 병상 기준을 현재 수로 맞춘다 (줄인 병상은 환불 없음)
function commitWeekExpense() {
  budget.committed = expenseItems();
  budget.bedsOwned = params.beds;
}

// 이번 주 지출 (확정된 항목의 합)
function weeklyExpense() { return sumItems(budget.committed); }

// 정산 후 잔액 = 기존 잔액 + 이번 주 수입 - 이번 주 지출
function settleWeek() {
  const income = weeklyIncome(), expense = weeklyExpense(), items = budget.committed;
  budget.balance = budget.balance + income - expense;
  budget.lastIncome = income; budget.lastExpense = expense;
  budget.committed = [];
  return { income, expense, balance: budget.balance, items };
}

function resetBudget() {
  budget.balance = BUDGET.initial; budget.lastIncome = null; budget.lastExpense = null;
  budget.committed = [];
  budget.bedsOwned = PARAM_DEFS.find(d => d.key === 'beds').def;   // 처음 병상 수로 되돌림
}
resetBudget();

// $1,000,000 형식 (음수는 -$1,000)
function fmtMoney(n) {
  const s = '$' + Math.abs(Math.round(n)).toLocaleString('en-US');
  return n < 0 ? '-' + s : s;
}

// 정산 전(null)에는 '—'
function fmtMoneyOrDash(n) { return n === null ? '—' : fmtMoney(n); }
