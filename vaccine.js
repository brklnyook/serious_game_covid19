// 백신(예방접종) 정책: 켜 둔 주마다 인구의 일정 비율이 접종받고, 접종 1주 뒤부터 감염 확률이 줄어든다.
// 게임용 값은 VACCINE에서 바꾼다.
const VACCINE = {
  weeklyShare: 0.10,   // 한 주에 접종받는 비율 (전체 인구 기준: 300명이면 30명)
  delayDays: 7,        // 접종 후 효과가 생기기까지 (1주)
  transFactor: 0.50,   // 효과가 생긴 사람의 접촉당 감염 확률에 곱하는 값 (50% 감소)
};
policy.vaccine = { on: false };

const vaccinatedCount = () => agents.filter(a => a.vacDay >= 0).length;
const vaccineRate = () => vaccinatedCount() / CONFIG.population;

// 접종 후 1주가 지난 사람만 감염 확률이 줄어든다 (다른 정책을 반영한 확률에 곱한다)
function vaccineFactor(a) {
  return a.vacDay >= 0 && stats.day - a.vacDay >= VACCINE.delayDays ? VACCINE.transFactor : 1;
}

// 주 시작에 호출: 접종받은 적 없는 생존자 중 무작위로 뽑아 접종한다
function vaccinateWeek() {
  if (!policy.vaccine.on) return;
  const pool = agents.filter(a => a.vacDay < 0 && a.state !== 'D');
  const n = Math.min(pool.length, Math.round(CONFIG.population * VACCINE.weeklyShare));
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(Math.random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
    pool[i].vacDay = stats.day;
  }
}

function vaccineHtml() {
  return '<div class="ctl"><label class="switch"><span>백신(예방접종) <em class="code">Vaccination</em></span>' +
    '<input type="checkbox" id="p_vaccine_on"></label>' +
    '<small>켜면 한 주에 인구의 ' + Math.round(VACCINE.weeklyShare * 100) + '% 접종 · 접종 1주 후부터 접촉당 감염 확률 ' +
    Math.round((1 - VACCINE.transFactor) * 100) + '% 감소 · 한 턴 ' + fmtMoney(COSTS.policyPerWeek.vaccine) + '</small>' +
    '<div class="vacLine" id="vacLine"></div></div>';
}

function renderVaccine() {
  const n = vaccinatedCount();
  const line = document.getElementById('vacLine');
  line.textContent = '현재 접종률 ' + fmtPct(n / CONFIG.population) + ' (' + n + '/' + CONFIG.population + '명)';
  line.classList.toggle('active', n > 0);
}

function setupVaccine() {
  const on = document.getElementById('p_vaccine_on');
  on.addEventListener('change', () => { policy.vaccine.on = on.checked; });
  renderVaccine();
}
