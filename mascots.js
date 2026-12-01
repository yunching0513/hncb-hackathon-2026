import { COMPANIONS, MOODS, portrait, motionButton, getCompanion, setCompanion, toggleMotion, watchMotion } from './companions.js';
let mood = 'idle';
function render() {
  document.querySelector('#moodControls').innerHTML = Object.entries(MOODS).map(([id,label]) => `<button type="button" data-mood="${id}" aria-pressed="${mood === id}">${label}</button>`).join('');
  document.querySelector('#motionControl').innerHTML = motionButton();
  const selected = getCompanion();
  document.querySelector('#studioGrid').innerHTML = COMPANIONS.map(c => `<article class="studio-card">${portrait(c.id, mood)}<h2>${c.name}<span>${c.role}</span></h2><p>${c.story}</p><button type="button" data-companion="${c.id}" aria-pressed="${selected.id === c.id}">${selected.id === c.id ? '已選為我的夥伴 ✓' : `讓${c.name}陪我出發`}</button></article>`).join('');
  document.querySelector('#studioStatus').textContent = `正在示範「${MOODS[mood]}」。這裡只試播角色動作，不會修改你的財務試算資料。`;
}
document.addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button) return;
  const { dataset } = button;
  let focus;
  if (Object.hasOwn(MOODS, dataset.mood)) { mood = dataset.mood; focus = `[data-mood="${mood}"]`; }
  else if (dataset.companion) { setCompanion(dataset.companion); focus = `[data-companion="${dataset.companion}"]`; }
  else if (dataset.crewMotion) { toggleMotion(); focus = '[data-crew-motion]'; }
  else return;
  render(); document.querySelector(focus)?.focus({ preventScroll: true });
});
document.addEventListener('error', e => {
  const img = e.target;
  if (img.dataset?.crewPoster && img.getAttribute('src') !== img.dataset.crewPoster) img.src = img.dataset.crewPoster;
}, true);
watchMotion(render);
render();
