const characters = [
  ['smalln', '小n', '華南銀行陪伴夥伴', '陪你把每一步的安心，慢慢累積。'],
  ['fangzhou', '方舟', '房子太空船', '懸浮出發，火焰獨立伸縮。'],
  ['tantan', '探探', '居住探勘車', '輪胎持續轉動，遇到風險停下來。'],
  ['huanhuan', '環環', '有家的小星球', '帶著小屋與星環，輕輕飄浮。'],
];
const moods = [['idle','待機'],['happy','開心'],['worried','擔心'],['brake','安心煞車']];
const media = matchMedia('(prefers-reduced-motion: reduce)');
let playing = !media.matches;
const grid = document.querySelector('#grid');
grid.innerHTML = characters.map(([id,name,role,caption]) => `<article class="card"><h2>${name}</h2><p class="role">${role}</p><div class="stage" aria-label="${name}的四種循環表情">${moods.map(([mood,label],i) => `<div class="scene" style="--i:${i}" aria-hidden="true"><img src="assets/companions/${id}-${mood}.${playing?'webp':'png'}" data-asset="${id}-${mood}" alt="" width="320" height="320" decoding="async"><span>${label}</span></div>`).join('')}</div><p class="caption">${caption}</p></article>`).join('');
document.body.classList.toggle('reduced', !playing);
function setPlayback() {
  document.body.classList.toggle('paused', !playing);
  if (playing) document.body.classList.remove('reduced');
  document.querySelector('#play').textContent = playing ? '暫停播放' : '開始播放';
  document.querySelector('#play').setAttribute('aria-pressed', String(playing));
  document.querySelector('#status').textContent = playing ? '正在循環播放 · 每輪12秒' : '已暫停 · 顯示靜態角色';
  grid.querySelectorAll('img').forEach(img => { img.src = `assets/companions/${img.dataset.asset}.${playing?'webp':'png'}`; });
}
document.querySelector('#play').addEventListener('click', () => { playing = !playing; setPlayback(); });
media.addEventListener('change', event => { if (event.matches) { playing = false; setPlayback(); } });
grid.addEventListener('error', event => {
  const image = event.target;
  if (image.tagName === 'IMG' && image.getAttribute('src').endsWith('.webp')) image.src = `assets/companions/${image.dataset.asset}.png`;
}, true);
if (!playing) setPlayback();
