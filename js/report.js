// 플레이 목표 표시(좌측 상단 "한 번이라도 감염된 인원")와 게임이 끝날 때의 최종 결과 화면(Final Report).
// 한 번이라도 감염된 인원 = stats.totalInfected. 회복자는 면역이라 다시 감염되지 않으므로 같은 사람이 두 번 세어지지 않는다.

function updateGoalHud() {
  const el = document.getElementById('goalHud');
  if (el) el.innerHTML = '한 번이라도 감염된 인원 <b>' + stats.totalInfected + ' / ' + CONFIG.population + '명</b>';
}

// 최종 결과 창: 가장 크게 헤드라인, 아래에 결과 지표 네 가지
function showReport(buttonText, onClick) {
  const all = stats.endReason === 'all';
  const headline = all ? '전체 인구 감염까지 <b>' + stats.day + '일</b>'
    : '확산 차단 성공!<br>미감염 <b>' + (CONFIG.population - stats.totalInfected) + '명</b> 보호';
  const sub = all ? '모든 사람이 감염되었습니다 (' + CONFIG.population + ' / ' + CONFIG.population + '명)'
    : '감염자가 모두 사라져 유행이 끝났습니다 (' + stats.day + '일 경과)';
  const rows = [
    ['최대 동시 감염자', stats.peakCur + '명'],
    ['최대 병상 대기 인원', stats.peakWaiting + '명'],
    ['누적 사망자', stats.counts.D + '명'],
    ['최종 예산 잔액', fmtMoney(budget.balance)],
  ];
  const fb = reportFeedback(all);
  const list = (items, empty) => '<ul>' + (items.length ? items : [empty]).map(t => '<li>' + t + '</li>').join('') + '</ul>';
  const m = document.getElementById('modal');
  m.classList.remove('setup'); m.classList.add('report');
  m.innerHTML = '<h2 class="reportHead">' + headline + '</h2><p class="reportSub">' + sub + '</p>' +
    '<dl class="reportRows">' + rows.map(r => '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>').join('') + '</dl>' +
    '<button id="reportMoreBtn" class="reportMoreBtn" aria-expanded="false" aria-controls="reportMore">Show more ▾</button>' +
    '<div id="reportMore" class="reportMore" hidden>' +
    (all ? '' : '<p class="reportExcellent">EXCELLENT!</p>') +
    '<h3>잘한 점</h3>' + list(fb.good, '이번 판 기록에서 표시할 잘한 점이 없습니다.') +
    '<h3>다음 판에서 보완할 점</h3>' + list(fb.todo, '이번 판 기록에서 보완할 점이 없습니다.') + '</div>' +
    '<button id="modalBtn">' + buttonText + '</button>';
  positionModal();
  document.getElementById('modalBtn').addEventListener('click', onClick);
  document.getElementById('reportMoreBtn').addEventListener('click', toggleReportMore);
}

// Show more ▾ / Show less ▴
function toggleReportMore() {
  const btn = document.getElementById('reportMoreBtn'), box = document.getElementById('reportMore');
  const open = box.hidden;   // 닫혀 있으면 연다
  box.hidden = !open;
  btn.setAttribute('aria-expanded', String(open));
  btn.textContent = open ? 'Show less ▴' : 'Show more ▾';
  positionModal();
}

// 실제 플레이 기록에 해당하는 피드백만 만든다. 중요도 순으로 각 영역 최대 3개.
//  - 잘한 점: 확산 차단 > 사망 없음 > 병상 대기 없음 > 적자 없음
//  - 보완할 점: 사망 > 병상 대기(증설 시점) > 적자
function reportFeedback(all) {
  const good = [], todo = [];
  const pop = CONFIG.population, left = pop - stats.totalInfected, bal = budget.balance, deaths = stats.counts.D;
  if (!all) good.push('끝까지 감염되지 않은 사람이 <b>' + left + '명</b> (전체의 <b>' + fmtPct(left / pop) + '</b>)입니다. 확산을 막아 지켜 냈습니다.');
  if (deaths === 0) good.push('종료 시점까지 사망자가 한 명도 없었습니다.');
  else todo.push('누적 사망자가 <b>' + deaths + '명</b>입니다. 중증(I2) 환자와 병상 기록을 돌아보세요. 이번 판 최대 동시 감염자는 ' +
    stats.peakCur + '명, 최대 병상 대기는 ' + stats.peakWaiting + '명이었습니다.');
  if (stats.firstWaitWeek === null) good.push('병상 대기가 한 번도 생기지 않았습니다.');
  else {
    let t = '병상 대기가 <b>' + stats.firstWaitWeek + '주차</b>에 처음 생겼고, 최대 동시 대기 인원은 <b>' + stats.peakWaiting + '명</b>이었습니다.';
    if (stats.firstBedWeek === null) t += ' 병상을 늘리지 않았습니다. 다음 판에는 대기가 생기기 전에 병상을 늘려 보세요.';
    else if (stats.firstBedWeek > stats.firstWaitWeek) t += ' 병상 증설은 ' + stats.firstBedWeek + '주차로 첫 대기 이후였습니다. 다음 판에는 더 일찍 증설해 보세요.';
    todo.push(t);
  }
  if (stats.firstDeficitWeek === null) good.push('예산이 한 번도 마이너스가 되지 않았습니다.');
  else {
    let t = '예산이 <b>' + stats.firstDeficitWeek + '주차</b>에 처음 마이너스가 되었습니다.';
    t += bal < 0 ? ' 최종 잔액도 마이너스로, <b>' + fmtMoney(-bal) + '</b>이 부족했습니다.'
      : ' 이후 잔액이 다시 플러스로 돌아와 최종 <b>' + fmtMoney(bal) + '</b>로 회복했습니다.';
    todo.push(t);
  }
  return { good: good.slice(0, 3), todo: todo.slice(0, 3) };
}
