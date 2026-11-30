// 개념 학습: 왼쪽 개념 제목 버튼을 누르면 오른쪽 4:3 칸에 그 개념의 내용이 나온다.
// 개념을 추가하려면 LEARN_CONCEPTS에 항목을 더한다. (지금은 "감염 구획 모형" 하나)
//
// 도식 데이터
//  - boxes : { id, sym(큰 글자), name(작은 글자), tone } — tone: beige(초기·회복) / navy(전파·증상) / slate(입원) / white(최종 결과)
//  - wide  : 가로 도식. cols=격자 열 수, cells/arrows는 격자 위치(r,c), dir=화살표 방향(r,l,u,d), span=차지하는 열 수
//  - tall  : 좁은 화면용 세로 도식. 위에서 아래로 쌓고, 분기는 들여쓴 갈래(branches)로 나눈다
//  - edge  : "출발>도착" 이동 경로 이름 (두 도식이 같은 경로를 그리는지 확인할 때 쓴다)
const LEARN_CONCEPTS = [{
  id: 'compartments',
  title: '감염 구획 모형',
  views: {
    basic: {
      label: '기본 보기',
      desc: '중증 환자에게는 병상, 의료 인력, 장비가 필요합니다. 병상이 부족하면 치료가 늦어져 사망 위험이 높아질 수 있습니다.',
      boxes: {
        start:  { sym: '증상 시작', name: '감염 후 며칠', tone: 'beige' },
        mild:   { sym: '경증', name: '가볍게 앓고 지나감', tone: 'navy' },
        rec:    { sym: '회복', name: '', tone: 'beige' },
        severe: { sym: '중증', name: '병원 치료 필요', tone: 'navy' },
        hosp:   { sym: '입원 치료', name: '병상, 인력, 장비 사용', tone: 'slate' },
        end:    { sym: '회복 또는 사망', name: '', tone: 'white' },
      },
      note: '병상을 받지 못하면 치료가 늦어져 사망 위험 증가',
      wide: {
        cols: '1fr .45fr 1fr .45fr 1fr .45fr 1fr', rows: 'auto 3.4em auto auto',
        cells: [['start', 1, 1], ['mild', 1, 3], ['rec', 1, 7], ['severe', 3, 3], ['hosp', 3, 5], ['end', 3, 7]],
        arrows: [
          { edge: 'start>mild', dir: 'r', r: 1, c: 2 },
          { edge: 'mild>rec', dir: 'r', r: 1, c: 4, span: 3 },
          { edge: 'mild>severe', dir: 'd', r: 2, c: 3, label: '일부' },
          { edge: 'severe>hosp', dir: 'r', r: 3, c: 4 },
          { edge: 'hosp>end', dir: 'r', r: 3, c: 6 },
        ],
        noteAt: { r: 4, c: 4, span: 4 },
      },
      tall: [
        { box: 'start' }, { arrow: 'start>mild' }, { box: 'mild' },
        { branches: [
          { steps: [{ arrow: 'mild>rec' }, { box: 'rec' }] },
          { steps: [{ arrow: 'mild>severe', label: '일부' }, { box: 'severe' }, { arrow: 'severe>hosp' }, { box: 'hosp' }, { note: true },
            { arrow: 'hosp>end' }, { box: 'end' }] },
        ] },
      ],
    },
    detail: {
      label: 'See more',
      desc: '구획 모형은 사람들을 감염과 치료 상태에 따라 나누고, 시간이 지나면서 어떤 상태로 이동할 수 있는지 보여줍니다. 이 모형에서 E1은 감염됐지만 아직 전파할 수 없는 단계이고, E2는 증상이 나타나기 전에도 전파할 수 있는 단계입니다.',
      autoLabel: true,   // 세로 도식의 화살표에 "I1 → I2"처럼 경로 이름을 붙인다
      bigSym: true,      // 기호(S, E1…)를 크게
      boxes: {
        s:  { sym: 'S',  name: '감수성자', tone: 'beige' },
        e1: { sym: 'E1', name: '전파 불가 노출자', tone: 'beige' },
        e2: { sym: 'E2', name: '전파 가능 노출자', tone: 'navy' },
        i1: { sym: 'I1', name: '경증 감염자', tone: 'navy' },
        i2: { sym: 'I2', name: '중증 감염자', tone: 'navy' },
        h:  { sym: 'H',  name: '입원자', tone: 'slate' },
        r:  { sym: 'R',  name: '회복자', tone: 'beige' },
        d:  { sym: 'D',  name: '사망자', tone: 'white' },
      },
      wide: {
        cols: '1fr .45fr 1fr .45fr 1fr .45fr 1fr .45fr 1fr', rows: 'auto 3.4em auto',
        cells: [['s', 1, 1], ['e1', 1, 3], ['e2', 1, 5], ['i1', 1, 7], ['r', 1, 9], ['d', 3, 5], ['i2', 3, 7], ['h', 3, 9]],
        arrows: [
          { edge: 's>e1', dir: 'r', r: 1, c: 2 }, { edge: 'e1>e2', dir: 'r', r: 1, c: 4 },
          { edge: 'e2>i1', dir: 'r', r: 1, c: 6 }, { edge: 'i1>r', dir: 'r', r: 1, c: 8 },
          { edge: 'i1>i2', dir: 'd', r: 2, c: 7 }, { edge: 'h>r', dir: 'u', r: 2, c: 9 },
          { edge: 'i2>h', dir: 'r', r: 3, c: 8 }, { edge: 'i2>d', dir: 'l', r: 3, c: 6 },
        ],
      },
      tall: [
        { box: 's' }, { arrow: 's>e1' }, { box: 'e1' }, { arrow: 'e1>e2' }, { box: 'e2' }, { arrow: 'e2>i1' }, { box: 'i1' },
        { branches: [
          { steps: [{ arrow: 'i1>r' }, { box: 'r' }] },
          { steps: [{ arrow: 'i1>i2' }, { box: 'i2' }, { branches: [
            { steps: [{ arrow: 'i2>h' }, { box: 'h' }, { arrow: 'h>r' }, { box: 'r' }] },
            { steps: [{ arrow: 'i2>d' }, { box: 'd' }] },
          ] }] },
        ] },
      ],
    },
  },
}, {
  id: 'terms',
  title: '감염 단계 별 용어 정리',
  // 기호 칸 색: 진한 남색(navy)은 이 모형에서 다른 사람에게 전파할 수 있는 구획(E2, I1, I2)이다
  terms: [
    { sym: 'S',  name: '감수성자',        en: 'Susceptible',                tone: 'beige',
      desc: '아직 감염되지 않았으며, 병원체에 노출되면 감염될 수 있는 사람입니다.' },
    { sym: 'E1', name: '전파 불가 노출자', en: 'Exposed, latent',            tone: 'beige',
      desc: '감염되었지만 아직 다른 사람에게 전파할 수 없는 단계입니다.' },
    { sym: 'E2', name: '전파 가능 노출자', en: 'Exposed, presymptomatic',    tone: 'navy',
      desc: '아직 증상이 나타나기 전이지만 다른 사람에게 전파할 수 있는 단계입니다.' },
    { sym: 'I1', name: '경증 감염자',      en: 'Infectious, mild',           tone: 'navy',
      desc: '가벼운 증상이 있으며 다른 사람에게 전파할 수 있는 환자입니다.' },
    { sym: 'I2', name: '중증 감염자',      en: 'Infectious, severe',         tone: 'navy',
      desc: '증상이 악화되어 병원 치료가 필요하며, 다른 사람에게 전파할 수 있는 환자입니다.' },
    { sym: 'H',  name: '입원자',          en: 'Hospitalized',               tone: 'slatelight',
      desc: '병상을 배정받아 입원 치료를 받고 있는 중증 환자입니다.' },
    { sym: 'R',  name: '회복자',          en: 'Recovered',                  tone: 'beige',
      desc: '감염에서 회복해 이 모형에서 면역을 얻은 것으로 처리되는 사람입니다.' },
    { sym: 'D',  name: '사망자',          en: 'Dead',                       tone: 'white',
      desc: '감염으로 사망한 사람입니다.' },
  ],
  note: '진한 칸은 이 모형에서 다른 사람에게 전파할 수 있는 구획을 나타냅니다.',
}, {
  id: 'repro',
  title: '재생산수',
  // pages: ◀ ▶ 버튼으로 넘기는 쪽. defs=정의 칸 목록, rt=세로 선으로 나눈 칸들 + 하단 문구
  pages: [
    { defs: [
      { name: '기초감염재생산수 R₀', en: 'Basic reproduction number',
        desc: '모든 사람이 감염될 수 있고 방역 조치가 없는 상황에서, 감염자 한 명이 평균적으로 몇 명에게 감염을 옮기는지 나타내는 값입니다.' },
      { name: '감염재생산지수 Rₜ', en: 'Effective reproduction number',
        desc: '특정 시점에 감염자 한 명이 평균적으로 몇 명에게 감염을 옮기는지 나타내는 값입니다. 그 시점의 집단 면역 수준과 시행 중인 방역 조치가 반영되므로 시간에 따라 달라집니다.' },
    ] },
    { title: 'Rₜ로 보는 유행의 방향',
      cols: [
        { cond: 'Rₜ > 1', text: '신규 감염이 늘어나는 방향' },
        { cond: 'Rₜ = 1', text: '신규 감염이 대체로 유지되는 방향' },
        { cond: 'Rₜ < 1', text: '신규 감염이 줄어드는 방향' },
      ],
      foot: 'Rₜ 값이 감소하는 경우 유행이 커지는 속도는 느려집니다. 1 이상인 Rₜ의 값이 낮아지더라도 여전히 1보다 큰 경우 신규 감염은 늘어나는 방향입니다.' },
  ],
}];

const LEARN = { concept: LEARN_CONCEPTS[0].id, view: 'basic', page: 0 };   // 처음에는 첫 개념의 기본 보기
const learnEl = id => document.getElementById(id);

function learnBox(v, id) {
  const b = v.boxes[id];
  return '<div class="vbox tone-' + b.tone + (v.bigSym ? ' big' : '') + '" data-box="' + id + '"><b class="vsym">' + b.sym + '</b>' +
    (b.name ? '<span class="vname">' + b.name + '</span>' : '') + '</div>';
}

// 가로 도식: 격자 위에 상자와 화살표를 놓는다
function learnWide(v) {
  const w = v.wide;
  let s = '<div class="viz vizWide" style="grid-template-columns:' + w.cols + ';grid-template-rows:' + w.rows + '">';
  for (const [id, r, c] of w.cells) s += '<div class="vcell" style="grid-row:' + r + ';grid-column:' + c + '">' + learnBox(v, id) + '</div>';
  for (const a of w.arrows) {
    s += '<div class="varr ' + a.dir + '" data-edge="' + a.edge + '" style="grid-row:' + a.r + ';grid-column:' + a.c + (a.span ? ' / span ' + a.span : '') + '">' +
      (a.label ? '<span class="vlabel">' + a.label + '</span>' : '') + '</div>';
  }
  if (w.noteAt) s += '<p class="vnote" style="grid-row:' + w.noteAt.r + ';grid-column:' + w.noteAt.c + ' / span ' + w.noteAt.span + '">' + v.note + '</p>';
  return s + '</div>';
}

// 세로 도식: 좁은 화면에서 위에서 아래로 읽는다. 분기는 들여쓴 갈래로 나눈다.
function learnTall(v) {
  const steps = list => list.map(st => {
    if (st.box) return learnBox(v, st.box);
    if (st.arrow) {
      const [from, to] = st.arrow.split('>');
      const label = st.label || (v.autoLabel ? v.boxes[from].sym + ' → ' + v.boxes[to].sym : '');
      return '<div class="vtarr" data-edge="' + st.arrow + '">' + (label ? '<span class="vlabel">' + label + '</span>' : '') + '</div>';
    }
    if (st.note) return '<p class="vnote">' + v.note + '</p>';
    return '<div class="vbranches">' + st.branches.map(b => '<div class="vbranch">' + steps(b.steps) + '</div>').join('') + '</div>';
  }).join('');
  return '<div class="viz vizTall">' + steps(v.tall) + '</div>';
}

// 용어 목록: 줄마다 테두리 칸 하나. 왼쪽 기호 칸(색으로 구분) + 한국어 용어(영문명)와 설명을 한 줄로 이어서 쓴다.
function learnTerms(c) {
  return '<div class="terms">' + c.terms.map(t =>
    '<div class="termRow" data-term="' + t.sym + '"><b class="termSym tone-' + t.tone + '">' + t.sym + '</b>' +
    '<p class="termLine"><b class="termName">' + t.name + '</b> <span class="termEn">(' + t.en + ')</span> ' +
    '<span class="termDesc">' + t.desc + '</span></p></div>').join('') + '</div>' +
    '<p class="termNote">' + c.note + '</p>';
}

// 쪽 형식 개념: 쪽 내용 + ◀ 1 / 2 ▶ 전환 버튼
function learnPages(c) {
  const p = c.pages[LEARN.page], last = c.pages.length - 1;
  let body;
  if (p.defs) {
    body = '<div class="terms defs">' + p.defs.map(d =>
      '<div class="termRow defRow"><p class="termLine"><b class="termName">' + d.name + '</b> <span class="termEn">| ' + d.en + '</span> ' +
      '<span class="termDesc">' + d.desc + '</span></p></div>').join('') + '</div>';
  } else {
    body = '<h4 class="rtTitle">' + p.title + '</h4><div class="rtCols">' + p.cols.map(k =>
      '<div class="rtCol"><b class="rtCond">' + k.cond + '</b><span class="rtText">→ ' + k.text + '</span></div>').join('') + '</div>' +
      '<p class="termNote">' + p.foot + '</p>';
  }
  return body + '<div class="learnToggle pager" role="group" aria-label="쪽 전환">' +
    '<button data-page="-1" aria-label="이전" ' + (LEARN.page === 0 ? 'disabled' : '') + '>◀</button>' +
    '<span class="pageNum">' + (LEARN.page + 1) + ' / ' + (last + 1) + '</span>' +
    '<button data-page="1" aria-label="다음" ' + (LEARN.page === last ? 'disabled' : '') + '>▶</button></div>';
}

function renderLearn() {
  const concept = LEARN_CONCEPTS.find(c => c.id === LEARN.concept);
  learnEl('learnList').innerHTML = LEARN_CONCEPTS.map(c =>
    '<button class="learnItem' + (c.id === LEARN.concept ? ' on' : '') + '" data-concept="' + c.id + '" aria-current="' + (c.id === LEARN.concept) + '">' + c.title + '</button>').join('');
  // 제목은 맨 위, 그 아래 본문은 남은 칸의 세로 가운데에 놓는다
  if (concept.pages) {
    learnEl('learnViewer').innerHTML = '<h3>' + concept.title + '</h3><div class="learnBody">' + learnPages(concept) + '</div>';
    return;
  }
  if (concept.terms) {   // 용어 정리: 보기 전환 없이 목록과 안내 문구
    learnEl('learnViewer').innerHTML = '<h3>' + concept.title + '</h3><div class="learnBody">' + learnTerms(concept) + '</div>';
    return;
  }
  const v = concept.views[LEARN.view];   // 도식: 도식 → 설명 → 보기 전환 버튼
  learnEl('learnViewer').innerHTML = '<h3>' + concept.title + '</h3><div class="learnBody">' +
    learnWide(v) + learnTall(v) + '<p class="learnDesc">' + v.desc + '</p>' +
    '<div class="learnToggle" role="group" aria-label="보기 전환">' + Object.entries(concept.views).map(([key, view]) =>
      '<button data-view="' + key + '" aria-pressed="' + (key === LEARN.view) + '" class="' + (key === LEARN.view ? 'on' : '') + '">' + view.label + '</button>').join('') + '</div></div>';
}

// 개념 학습 화면을 열 때마다 첫 개념의 기본 보기로 시작한다
function resetLearn() {
  LEARN.concept = LEARN_CONCEPTS[0].id; LEARN.view = 'basic'; LEARN.page = 0;
  renderLearn();
}

function setupLearn() {
  learnEl('learnList').addEventListener('click', e => {   // 왼쪽 개념 제목 버튼
    const b = e.target && e.target.closest ? e.target.closest('[data-concept]') : null;
    if (!b) return;
    if (b.dataset.concept !== LEARN.concept) { LEARN.view = 'basic'; LEARN.page = 0; }   // 다른 개념으로 바꿀 때만 처음으로 돌아간다
    LEARN.concept = b.dataset.concept; renderLearn();
  });
  learnEl('learnViewer').addEventListener('click', e => { // 기본 보기 / See more 전환, ◀ ▶ 쪽 전환
    const pg = e.target && e.target.closest ? e.target.closest('[data-page]') : null;
    if (pg) {
      const c = LEARN_CONCEPTS.find(x => x.id === LEARN.concept);
      LEARN.page = Math.max(0, Math.min(c.pages.length - 1, LEARN.page + Number(pg.dataset.page)));
      renderLearn();
      const next = document.querySelector('#learnViewer [data-page]:not([disabled])');
      if (next && next.focus) next.focus();
      return;
    }
    const b = e.target && e.target.closest ? e.target.closest('[data-view]') : null;
    if (!b) return;
    LEARN.view = b.dataset.view; renderLearn();
    const again = document.querySelector('#learnViewer [data-view="' + LEARN.view + '"]');
    if (again && again.focus) again.focus();
  });
}
