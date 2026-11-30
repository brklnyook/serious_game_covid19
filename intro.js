// 시작 화면(타이틀): 페이지를 처음 열 때만 보인다. 문구는 아래 INTRO에서 바꾼다.
// 다음 화면으로 넘어가는 것은 버튼을 클릭할 때뿐이다 (Enter 키 등 단축키로는 넘어가지 않는다).
const INTRO = {
  title: 'Lower the Peak',
  subtitle: 'Flattening the Curve',
  goal: '모두가 감염되기까지 얼마나 오래 버틸 수 있을까요?',   // 플레이 목표
  subGoal: '제한된 예산으로 확산을 늦추고, 병상 부족과 사망을 줄이세요.',   // 보조 목표
  startLabel: 'Start',
  learnLabel: '개념 학습',
  learnTitle: '개념 학습',
  backLabel: '돌아가기',
  playLabel: '플레이 시작',   // 개념 학습 화면에서도 게임을 시작할 수 있다
};

const introEl = id => document.getElementById(id);
// 시작 화면이 떠 있는 동안 뒤쪽 게임 화면은 마우스·키보드로 조작되지 않게 막는다
const INTRO_BEHIND = ['.layout', '#trendToggle', '#trendSidebar'];

function setIntroBlocked(blocked) {
  INTRO_BEHIND.forEach(sel => {
    const el = document.querySelector(sel);
    if (!el) return;
    if (blocked) el.setAttribute('inert', ''); else el.removeAttribute('inert');
  });
}

function showIntroView(learn) {   // learn=true면 개념 학습 화면, false면 시작 화면
  introEl('introMain').classList.toggle('hidden', learn);
  introEl('introLearnView').classList.toggle('hidden', !learn);
  if (learn) resetLearn();   // 열 때마다 첫 개념의 기본 보기로 시작
}

function showIntro() {
  introEl('introTitle').textContent = INTRO.title;
  introEl('introSub').textContent = INTRO.subtitle;
  introEl('introGoal').textContent = INTRO.goal;
  introEl('introSubGoal').textContent = INTRO.subGoal;
  introEl('introStart').textContent = INTRO.startLabel;
  introEl('introLearn').textContent = INTRO.learnLabel;
  introEl('introLearnTitle').textContent = INTRO.learnTitle;
  introEl('introBack').textContent = INTRO.backLabel;
  introEl('introPlay').textContent = INTRO.playLabel;
  showIntroView(false);
  introEl('intro').classList.remove('hidden');
  setIntroBlocked(true);
}

function hideIntro() {
  introEl('intro').classList.add('hidden');
  setIntroBlocked(false);
}

function setupIntro() {
  introEl('introStart').addEventListener('click', hideIntro);               // Start: 감염병 설정 창으로
  introEl('introLearn').addEventListener('click', () => showIntroView(true));   // 개념 학습: 아직 게임으로 넘어가지 않는다
  introEl('introBack').addEventListener('click', () => showIntroView(false));
  introEl('introPlay').addEventListener('click', hideIntro);   // 플레이 시작: Start와 같이 감염병 설정 창으로 (두 보기에서 모두 사용)
  setupLearn();
}
