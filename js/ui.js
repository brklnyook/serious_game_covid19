// 오른쪽 조작판(+/- 버튼), 범례, 하단 진행 바, 시작 화면
const MINUS = '−';

// "감염병 설정"에 속하는 변수: 첫 턴 시작 전 시작 화면에서만 정하고, 설정 완료 후에는 바꿀 수 없다
const DISEASE_KEYS = ['pTrans', 'contacts', 'e1Days', 'e2Days', 'severe'];
let setupDone = false;   // 시작 화면에서 "설정 완료"를 눌렀는지

function stepperHtml(idKey, label, hint, extra, cls) {
  return '<div class="ctl' + (cls ? ' ' + cls : '') + '"><label><span>' + label + '</span></label>' +
    '<div class="stepper"><button data-k="' + idKey + '" data-dir="-1" aria-label="' + label + ' 줄이기">' + MINUS + '</button>' +
    '<span class="val" id="v_' + idKey + '"></span>' +
    '<button data-k="' + idKey + '" data-dir="1" aria-label="' + label + ' 늘리기">+</button></div>' +
    '<small>' + hint + '</small>' + (extra || '') + '</div>';
}

// 변수 값과 +/- 버튼의 비활성화 상태(최소·최대)를 화면에 반영
// 감염병 설정 변수는 오른쪽 패널에서 읽기 전용이라 버튼을 항상 비활성화한다
function showParam(d) {
  const readonly = DISEASE_KEYS.includes(d.key);
  document.getElementById('v_' + d.key).textContent = d.fmt(params[d.key]);
  document.querySelector('[data-k="' + d.key + '"][data-dir="-1"]').disabled = readonly || params[d.key] <= d.min;
  document.querySelector('[data-k="' + d.key + '"][data-dir="1"]').disabled = readonly || params[d.key] >= d.max;
}

// 초기화: 병상은 구매하는 자원이라 처음 값으로 되돌린다 (그대로 두면 첫 주에 증설비가 청구됨)
function resetBedsUI() {
  const d = PARAM_DEFS.find(p => p.key === 'beds');
  params.beds = d.def; showParam(d);
}

// 값을 버튼 단위(step)에 맞추고 범위 안으로 넣는다
function stepValue(v, step, min, max) {
  const snapped = Math.round(v / step) * step;
  return Math.min(max, Math.max(min, Number(snapped.toFixed(4))));
}

function buildUI() {
  // 범례
  document.getElementById('legend').innerHTML = TYPE_KEYS.map(k =>
    '<span><i style="background:' + TYPES[k].color + '"></i>' + TYPES[k].name + '</span>').join('')
    + '<span>흰 테두리 = 병상 못 받은 중증자</span>';

  // 고정 영역: 주간 예산
  document.getElementById('budgetBox').innerHTML = '<div class="group budget"><h2>주간 예산</h2>' +
    '<div class="budgetRow"><span>현재 잔액</span><b id="b_balance"></b></div>' +
    '<div class="budgetRow"><span>지난주 수입</span><b id="b_income"></b></div>' +
    '<div class="budgetRow"><span>지난주 지출</span><b id="b_expense"></b></div>' +
    '<div class="budgetRow plan"><span id="b_plan_label">이번 주 예정 지출</span><b id="b_planned"></b></div>' +
    '<small id="b_plan_detail"></small>' +
    '<small>턴이 끝날 때 한 번 정산 (잔액 + 수입 − 지출). 지출은 "1주 진행"을 누를 때 정해집니다.</small></div>';

  // 탭 1 "감염병 설정": 전파 / 기간 / 중증도,  탭 2 "대응 정책": 의료(병상) / 대응 정책
  const paramGroup = (title, keys) => '<div class="group"><h2>' + title + '</h2>' + keys.map(key => {
    const d = PARAM_DEFS.find(p => p.key === key);
    return stepperHtml(d.key, d.label,
      d.key === 'beds' ? d.hint + ' · +' + COSTS.bedUnit + '개당 ' + fmtMoney(COSTS.bedsPerUnit) + ' (늘린 주에만 청구)' : d.hint,
      d.key === 'contacts' ? '<div class="contactLine"></div>' : (d.key === 'pTrans' ? '<div class="transLine"></div>' : ''),
      d.key === 'beds' ? 'bedsCtl' : '');
  }).join('') + '</div>';

  document.getElementById('paneDisease').innerHTML =
    '<p class="paneNote">첫 턴을 시작하기 전에 시작 화면에서 정합니다. 시작한 뒤에는 바꿀 수 없어 여기서는 값만 보여 줍니다.</p>' +
    paramGroup('전파', ['pTrans', 'contacts']) + paramGroup('기간', ['e1Days', 'e2Days']) + paramGroup('중증도', ['severe']);

  let html = paramGroup('의료', ['beds']);
  html += '<div class="group policy"><h2>대응 정책</h2>';
  for (const d of TOGGLE_POLICIES) {
    html += '<div class="ctl"><label class="switch"><span>' + d.label + ' <em class="code">' + d.code + ' · ' + d.en + '</em></span>' +
      '<input type="checkbox" id="p_' + d.key + '_on"></label>' +
      '<small>켜면 기본 접촉 수 ' + Math.round(d.cut * 100) + '% 감소 · 한 턴 ' + fmtMoney(COSTS.policyPerWeek[d.key]) + '</small></div>';
  }
  // 전파 확률에 작용하는 정책: 마스크 착용·환기, 격리
  const transHint = {
    mask: '켜면 전파 확률 ' + Math.round(TRANS_POLICIES[0].cut * 100) + '% 감소 · 한 턴 ' + fmtMoney(COSTS.policyPerWeek.mask),
    isolation: '경증·중증·의심환자(증상 있는 감염자)를 격리해 이들의 전파 확률 ' + Math.round(TRANS_POLICIES[1].cut * 100) +
      '% 감소 · 한 턴 ' + fmtMoney(COSTS.policyPerWeek.isolation) + ' (증상 없는 잠복기 전파자 E2는 제외)',
  };
  for (const d of TRANS_POLICIES) {
    html += '<div class="ctl"><label class="switch"><span>' + d.label + ' <em class="code">' + d.en + '</em></span>' +
      '<input type="checkbox" id="p_' + d.key + '_on"></label><small>' + transHint[d.key] + '</small></div>';
  }
  html += '<div class="ctl"><div class="transLine"></div></div>';
  for (const d of POLICY_DEFS) {
    html += '<div class="ctl"><label class="switch"><span>' + d.label + '</span>' +
      '<input type="checkbox" id="p_' + d.key + '_on"></label>' +
      '<small>켜면 한 턴 ' + fmtMoney(COSTS.policyPerWeek[d.key]) + ' (강도와 무관)</small></div>' +
      stepperHtml('policy_' + d.key, d.strengthLabel, d.hint, '<div class="contactLine"></div>');
  }
  document.getElementById('panePolicy').innerHTML = html + vaccineHtml() + '</div>';

  // 탭 전환 (클릭)
  document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => selectTab(b.dataset.tab)));
  selectTab('disease');
  setupCardEvents();
  renderCards();
  setupVaccine();

  // 일반 변수 버튼
  for (const d of PARAM_DEFS) {
    showParam(d);
    document.querySelectorAll('[data-k="' + d.key + '"]').forEach(b => b.addEventListener('click', () => {
      if (DISEASE_KEYS.includes(d.key)) return;        // 감염병 설정은 시작 화면에서만 바꾼다
      if (d.key === 'beds' && turnRunning()) return;   // 진행 중에는 병상을 바꾸지 못한다
      params[d.key] = stepValue(params[d.key] + parseInt(b.dataset.dir) * BTN_STEP[d.key], BTN_STEP[d.key], d.min, d.max);
      showParam(d); refreshContactLines(); if (window.onParamChange) onParamChange();
    }));
  }

  // 정책 켜기/끄기
  for (const d of [...TOGGLE_POLICIES, ...TRANS_POLICIES]) {
    const on = document.getElementById('p_' + d.key + '_on');
    on.addEventListener('change', () => { policy[d.key].on = on.checked; refreshContactLines(); });
  }

  // 모임 규모 제한: 켜기/끄기와 강도 버튼
  for (const d of POLICY_DEFS) {
    const key = 'policy_' + d.key;
    const on = document.getElementById('p_' + d.key + '_on');
    const showStrength = () => {
      document.getElementById('v_' + key).textContent = Math.round(policy[d.key].strength * 100) + '% 감소';
      document.querySelector('[data-k="' + key + '"][data-dir="-1"]').disabled = policy[d.key].strength <= d.min;
      document.querySelector('[data-k="' + key + '"][data-dir="1"]').disabled = policy[d.key].strength >= d.max;
    };
    showStrength();
    on.addEventListener('change', () => { policy[d.key].on = on.checked; refreshContactLines(); });
    document.querySelectorAll('[data-k="' + key + '"]').forEach(b => b.addEventListener('click', () => {
      if (turnRunning()) return;   // 진행 중에는 정책을 바꾸지 못한다
      policy[d.key].strength = stepValue(policy[d.key].strength + parseInt(b.dataset.dir) * POLICY_BTN_STEP,
        POLICY_BTN_STEP, d.min, d.max);
      showStrength(); refreshContactLines();
    }));
  }
  // 시작 화면의 +/- 버튼 (창 안의 버튼은 매번 새로 그려지므로 창 하나에 클릭 처리를 맡긴다)
  document.getElementById('modal').addEventListener('click', e => {
    if (e.target && e.target.closest && e.target.closest('#presetCovid')) { applyPreset('covid'); return; }   // 추천 설정 적용
    const b = e.target && e.target.closest ? e.target.closest('[data-k^="setup_"]') : null;
    if (b) changeDiseaseParam(b.dataset.k.slice('setup_'.length), parseInt(b.dataset.dir));
  });
  refreshContactLines();
  renderBudget();
}

function turnRunning() { return typeof running !== 'undefined' && running; }

// 탭 전환: 선택한 탭의 내용만 보여 준다 (값·정책 상태는 탭을 바꿔도 그대로 유지됨)
function selectTab(name) {
  const panes = { disease: 'paneDisease', policy: 'panePolicy', cards: 'paneCards' };
  for (const [key, id] of Object.entries(panes)) document.getElementById(id).classList.toggle('hidden', key !== name);
  document.querySelectorAll('#tabs button').forEach(b => {
    const on = b.dataset.tab === name;
    b.classList.toggle('on', on); b.setAttribute('aria-selected', on);
  });
  if (name === 'cards') { cardState.unseen = 0; renderCards(); }   // 카드 탭을 열면 새 카드 표시를 지운다
}

// 카드 탭이 이미 열려 있으면 새 카드를 바로 본 것으로 치고, 아니면 탭에 NEW 표시를 남긴다
function refreshCards() {
  if (!document.getElementById('paneCards').classList.contains('hidden')) cardState.unseen = 0;
  renderCards();
}

// 개념 카드 탭: 획득한 카드는 내용을, 못 얻은 카드는 "?"와 획득 조건을 보여 준다
// Variation / Example & Characteristic은 항상 보이고, "개념 설명"은 카드를 클릭하면 펼쳐진다
function renderCards() {
  const tab = document.getElementById('tabCards');
  tab.innerHTML = '개념 카드 <em class="badge">' + cardState.owned.size + '/' + CARDS.length + '</em>' +
    (cardState.unseen > 0 ? '<span class="newDot" title="새 카드">NEW</span>' : '');
  document.getElementById('paneCards').innerHTML = '<p class="paneNote">정책을 시행하거나 조건을 달성하면 개념 카드를 얻습니다. 카드를 클릭하면 개념 설명을 볼 수 있습니다.</p>' +
    CARDS.map(c => {
      const kindChip = '<span class="cardKind' + (c.tone === 'warn' ? ' warn' : '') + '">' + c.kind + '</span>';
      if (!cardState.owned.has(c.id))
        return '<div class="card locked' + (c.tone === 'warn' ? ' warn' : '') + '">' + kindChip + '<h3>?</h3>' +
          '<p class="cardHint">획득 조건: ' + c.hint + '</p></div>';
      const open = cardState.open.has(c.id);
      // 예시·특징: 문자열이면 그대로, 배열이면 문단별로, 객체면 문장 + 소제목별 목록(•)으로 보여 준다
      const ex = typeof c.example === 'string' ? '<dd>' + c.example + '</dd>'
        : Array.isArray(c.example) ? '<dd class="exampleRich">' + c.example.map(s => '<p>' + s + '</p>').join('') + '</dd>'
        : '<dd class="exampleRich"><p>' + c.example.text + '</p>' + c.example.sections.map(s =>
            '<h5>' + s.title + '</h5><ul>' + s.items.map(i => '<li>' + i + '</li>').join('') + '</ul>').join('') + '</dd>';
      return '<div class="card got' + (open ? ' open' : '') + (c.tone === 'warn' ? ' warn' : '') + '" data-card="' + c.id + '" role="button" tabindex="0" aria-expanded="' + open + '">' +
        kindChip + '<h3>' + (c.icon ? '<span class="cardIcon" aria-hidden="true">' + c.icon + '</span>' : '') + c.title + '</h3>' +
        '<dl><dt>Variation</dt><dd>' + c.variation + '</dd>' +
        '<dt>Example &amp; Characteristic</dt>' + ex + '</dl>' +
        (c.alert ? '<p class="cardAlert">' + c.alert() + '</p>' : '') +
        (c.gain ? '<p class="cardGain">' + c.gain + '</p>' : '') +
        (open ? '<div class="concept"><h4>개념 설명</h4>' + c.concept.map(s => '<p>' + s + '</p>').join('') +
          (c.reflect ? '<h4 class="reflectTitle">생각해 보기</h4><p class="reflect">' + c.reflect + '</p>' : '') + '</div>' : '') +
        '<div class="cardToggle">' + (open ? '▲ 개념 설명 접기' : '▼ 클릭하여 개념 설명 보기') + '</div></div>';
    }).join('');
}

// 카드를 클릭(또는 Enter/Space)하면 개념 설명을 펼치거나 접는다. 카드 탭은 다시 그려지므로 탭 하나에 처리를 맡긴다.
function toggleCard(id) {
  if (!cardState.owned.has(id)) return;   // 못 얻은 카드는 열리지 않는다
  if (cardState.open.has(id)) cardState.open.delete(id); else cardState.open.add(id);
  renderCards();
  const el = document.querySelector('#paneCards [data-card="' + id + '"]');
  if (el && el.focus) el.focus();         // 다시 그린 뒤에도 키보드 위치 유지
}

function setupCardEvents() {
  const pane = document.getElementById('paneCards');
  const cardOf = e => (e.target && e.target.closest) ? e.target.closest('[data-card]') : null;
  pane.addEventListener('click', e => { const c = cardOf(e); if (c) toggleCard(c.dataset.card); });
  pane.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const c = cardOf(e); if (!c) return;
    e.preventDefault(); toggleCard(c.dataset.card);
  });
}

// 진행 중에는 정책 토글과 병상 버튼을 잠근다 (비용은 주 시작에 정해지므로)
function lockControls(locked) {
  document.querySelectorAll('.policy input[type=checkbox]').forEach(el => el.disabled = locked);
  document.querySelectorAll('.policy, .bedsCtl').forEach(el => el.classList.toggle('locked', locked));
}

// 예산 표시 갱신 (정산 전에는 지난주 수입·지출을 '—'로)
function renderBudget() {
  document.getElementById('b_balance').textContent = fmtMoney(budget.balance);
  document.getElementById('b_income').textContent = fmtMoneyOrDash(budget.lastIncome);
  document.getElementById('b_expense').textContent = fmtMoneyOrDash(budget.lastExpense);
  // 진행 중이면 확정된 지출, 멈춰 있으면 다음 턴 예정 지출을 보여 준다
  const running_ = turnRunning(), items = running_ ? budget.committed : expenseItems();
  document.getElementById('b_plan_label').textContent = running_ ? '이번 주 확정 지출' : '다음 턴 예정 지출';
  document.getElementById('b_planned').textContent = fmtMoney(sumItems(items));
  document.getElementById('b_plan_detail').textContent =
    items.length ? items.map(i => i.label + ' ' + fmtMoney(i.amount)).join(' + ') : '선택한 정책 없음';
}

// "기본 접촉 수 A명/일 → 적용 접촉 수 B명/일" 표시 갱신
function refreshContactLines() {
  const base = params.contacts, eff = effectiveContacts(), cut = totalCut();
  const text = '기본 접촉 수 ' + fmtContacts(base) + '명/일 → 적용 접촉 수 ' + fmtContacts(eff) + '명/일' +
    (cut > 0 ? ' (정책 합계 −' + Math.round(cut * 100) + '%)' : '');
  document.querySelectorAll('.contactLine').forEach(el => {
    el.textContent = text;
    el.classList.toggle('active', cut > 0);
  });
  // 전파 확률: 기본 → 적용 (격리가 켜지면 증상자의 적용 확률도 함께 표시)
  const tBase = params.pTrans, tEff = effectiveTrans('E2'), tSym = effectiveTrans('I1');
  const transOn = TRANS_POLICIES.some(d => policy[d.key].on);
  const transText = '기본 전파 확률 ' + fmtPct(tBase) + ' → 적용 전파 확률 ' + fmtPct(tEff) +
    (policy.isolation.on ? ' (증상자 ' + fmtPct(tSym) + ')' : '');
  document.querySelectorAll('.transLine').forEach(el => {
    el.textContent = transText;
    el.classList.toggle('active', transOn);
  });
  if (typeof running !== 'undefined') updateStatusBar(running);
  renderBudget();
}

// 모든 정책을 끄고 화면의 토글도 함께 끈다 (초기화에서 호출)
function resetPolicyUI() {
  resetPolicies();
  document.querySelectorAll('.policy input[type=checkbox]').forEach(el => el.checked = false);
  refreshContactLines();
}

// 현재 주차 = 지금 플레이할 턴 (경과 0일이면 1주차, 7일이면 2주차)
function currentWeek() { return Math.floor(stats.day / CONFIG.turnDays) + 1; }

// 하단 진행 현황 바
function updateStatusBar(running) {
  updateGoalHud();
  const c = stats.counts;
  let html = '<span class="item"><b>' + currentWeek() + '주차</b> · 경과 <b>' + stats.day + '일</b> · 전체 인구 <b>' +
    CONFIG.population + '명</b></span>';
  for (const k of TYPE_KEYS) {
    html += '<span class="item"><i style="background:' + TYPES[k].color + '"></i>' + k + ' <b>' + c[k] + '</b></span>';
  }
  html += '<span class="item">접촉 수 <b>' + fmtContacts(params.contacts) + '</b> → <b>' + fmtContacts(effectiveContacts()) + '</b>명/일' +
    (activePolicyNames().length ? ' (' + activePolicyNames().join(', ') + ')' : '') + '</span>';
  // 첫째 문단: 주차·인구, 상태별 인원, 접촉 수, 그리고 오른쪽 끝의 주황 안내 글자
  let msg = running ? '진행 중' : (setupDone ? '대기 중: 1주 진행을 눌러 주세요' : '시작 화면에서 감염병 설정을 완료해 주세요');
  if (stats.ended) msg = stats.endReason === 'all' ? '종료: 전원 감염 (사망 ' + c.D + '명)' : '종료: 감염자가 없습니다 (사망 ' + c.D + '명)';
  else if (!running && stats.day > 0 && stats.day % CONFIG.turnDays === 0) msg = '한 주 종료: 정책을 조정하고 다음 턴을 진행하세요';
  else if (stats.waiting > 0) msg = '병상 부족! 사망 위험 증가';
  html += '<span class="msg">' + msg + '</span>';
  html = '<div class="sbRow sbTop">' + html + '</div>';
  // 둘째 문단: 전파 확률 ~ 최대 동시 증상자
  html += '<div class="sbRow">' +
    '<span class="item">전파 확률 <b>' + fmtPct(params.pTrans) + '</b> → <b>' + fmtPct(effectiveTrans('E2')) + '</b>' +
      (policy.isolation.on ? ' (증상자 <b>' + fmtPct(effectiveTrans('I1')) + '</b>)' : '') + '</span>' +
    '<span class="item">잔액 <b>' + fmtMoney(budget.balance) + '</b></span>' +
    '<span class="item">병상 <b>' + stats.bedsUsed + '/' + params.beds + '</b></span>' +
    '<span class="item">대기 중증 <b>' + stats.waiting + '</b></span>' +
    '<span class="item">누적 감염 <b>' + stats.totalInfected + '</b></span>' +
    '<span class="item">최대 동시 증상자 <b>' + stats.peakI + '</b></span></div>';
  document.getElementById('statusbar').innerHTML = html;
}

// 게임 화면 가운데 창 위치: 지도 중앙
function positionModal() {
  const m = document.getElementById('modal');
  const cv = document.getElementById('world').getBoundingClientRect();
  const box = m.parentElement.getBoundingClientRect();
  m.style.left = (cv.left - box.left + cv.width / 2) + 'px';
  m.style.top = (cv.top - box.top + cv.height / 2) + 'px';
  m.classList.remove('hidden');
}

// 게임 화면 가운데 창 (한 주 종료 / 게임 종료) — 크기는 항상 같다
function showModal(title, lines, buttonText, onClick) {
  const m = document.getElementById('modal');
  m.classList.remove('setup'); m.classList.remove('report');
  m.innerHTML = '<h2>' + title + '</h2><ul>' + lines.map(l => '<li>' + l + '</li>').join('') + '</ul>' +
    '<button id="modalBtn">' + buttonText + '</button>';
  positionModal();
  document.getElementById('modalBtn').addEventListener('click', onClick);
}

// 시작 화면: 첫 턴 전에 감염병 설정을 정한다 (이 창만 더 크게 띄운다)
function showSetupModal(onDone) {
  const m = document.getElementById('modal');
  m.classList.add('setup'); m.classList.remove('report');
  const rows = DISEASE_KEYS.map(key => {
    const d = PARAM_DEFS.find(p => p.key === key);
    return '<div class="setupRow"><div class="setupName"><b>' + d.label + '</b><small>' + d.hint + '</small></div>' +
      '<div class="stepper"><button data-k="setup_' + key + '" data-dir="-1" aria-label="' + d.label + ' 줄이기">' + MINUS + '</button>' +
      '<span class="val" id="sv_' + key + '"></span>' +
      '<button data-k="setup_' + key + '" data-dir="1" aria-label="' + d.label + ' 늘리기">+</button></div></div>';
  }).join('');
  m.innerHTML = '<h2>감염병 설정</h2>' +
    '<p class="setupNote">첫 턴을 시작하기 전에 정합니다. 설정 완료 후에는 바꿀 수 없습니다.</p>' +
    '<button id="presetCovid" class="presetBtn">코로나19 초기 유행 · 추천 설정 적용</button>' +
    '<p class="presetNote">초기 코로나19의 감염 경과를 참고한 교육용 설정입니다.</p>' + rows +
    '<button id="modalBtn">설정 완료</button>';
  positionModal();
  DISEASE_KEYS.forEach(key => showSetupValue(PARAM_DEFS.find(p => p.key === key)));
  document.getElementById('modalBtn').addEventListener('click', onDone);
}

// 시작 화면의 값과 +/- 버튼 상태(최소·최대) 표시
function showSetupValue(d) {
  const el = document.getElementById('sv_' + d.key);
  if (!el) return;
  el.textContent = d.fmt(params[d.key]);
  document.querySelector('[data-k="setup_' + d.key + '"][data-dir="-1"]').disabled = setupDone || params[d.key] <= d.min;
  document.querySelector('[data-k="setup_' + d.key + '"][data-dir="1"]').disabled = setupDone || params[d.key] >= d.max;
}

// 시작 화면에서 감염병 변수 변경 (설정 완료 전에만 가능)
function changeDiseaseParam(key, dir) {
  if (setupDone || !DISEASE_KEYS.includes(key)) return;
  const d = PARAM_DEFS.find(p => p.key === key);
  params[key] = stepValue(params[key] + dir * BTN_STEP[key], BTN_STEP[key], d.min, d.max);
  showParam(d); showSetupValue(d); refreshContactLines();
}

function hideModal() { document.getElementById('modal').classList.add('hidden'); }
function modalOpen() { return !document.getElementById('modal').classList.contains('hidden'); }
