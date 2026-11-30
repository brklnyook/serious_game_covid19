// 감염병 설정 추천값: 시작 화면의 버튼으로 한 번에 적용한다.
// 초기 코로나19의 감염 경과를 참고한 교육용 값이다 (실제 수치를 그대로 옮긴 것이 아니다).
const PRESETS = {
  covid: { pTrans: 0.10, contacts: 4, e1Days: 3, e2Days: 2, severe: 0.05 },
};

// 설정 완료 전에만 적용된다. 입력칸(오른쪽 패널·시작 화면)과 시뮬레이션이 같은 params를 쓰므로 함께 바뀐다.
function applyPreset(name) {
  if (setupDone || !PRESETS[name]) return;
  for (const key of DISEASE_KEYS) {
    params[key] = PRESETS[name][key];
    const d = PARAM_DEFS.find(p => p.key === key);
    showParam(d); showSetupValue(d);
  }
  refreshContactLines();
  if (window.onParamChange) window.onParamChange();
}
