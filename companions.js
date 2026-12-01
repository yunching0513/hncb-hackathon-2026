// Approved original mascots, animated offline with FFmpeg + libwebp.
// Only mascot/motion preferences are saved; financial inputs stay in memory.
export const COMPANIONS = [
  { id: 'smalln', name: '小n', role: '華南銀行陪伴夥伴', story: '把每一步的安心，陪你一起累積。' },
  { id: 'fangzhou', name: '方舟', role: '房子太空船', story: '帶著生活的底氣，慢慢飛向下一站。' },
  { id: 'tantan', name: '探探', role: '居住探勘車', story: '查行情、看通勤，陪你腳踏實地找個家。' },
  { id: 'huanhuan', name: '環環', role: '有家的小星球', story: '照顧一點點日常，一起讓家更安穩。' },
];
export const MOODS = { idle: '待機', happy: '開心', worried: '擔心', brake: '安心煞車' };
const KEY = 'housing-navigator.companion';
const MOTION_KEY = 'housing-navigator.motion';
const memory = {};
const read = key => { try { return localStorage.getItem(key) ?? memory[key]; } catch { return memory[key]; } };
const write = (key, value) => { memory[key] = value; try { localStorage.setItem(key, value); } catch { /* Private browsing still works. */ } };
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const getCompanion = () => COMPANIONS.find(c => c.id === read(KEY)) || COMPANIONS[0];
export function setCompanion(id) { if (COMPANIONS.some(c => c.id === id)) write(KEY, id); }
export const motionEnabled = () => !reducedMotion() && read(MOTION_KEY) !== 'off';
export function toggleMotion() { write(MOTION_KEY, motionEnabled() ? 'off' : 'on'); }
export function watchMotion(callback) {
  if (typeof matchMedia === 'function') matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', callback);
}
export function asset(id, mood = 'idle', animated = motionEnabled()) {
  const safeId = COMPANIONS.some(c => c.id === id) ? id : COMPANIONS[0].id;
  const safeMood = Object.hasOwn(MOODS, mood) ? mood : 'idle';
  return `assets/companions/${safeId}-${safeMood}.${animated ? 'webp' : 'png'}`;
}
export function portrait(id, mood = 'idle', { animated = motionEnabled(), lazy = false } = {}) {
  const c = COMPANIONS.find(c => c.id === id) || COMPANIONS[0];
  return `<img class="crew-image" src="${asset(c.id, mood, animated)}" data-crew-poster="${asset(c.id, mood, false)}" width="320" height="320" alt="${c.name}：${MOODS[mood] || MOODS.idle}" decoding="async" ${lazy ? 'loading="lazy"' : ''}>`;
}
export function motionButton() {
  return `<button type="button" class="crew-motion" data-crew-motion="toggle" aria-pressed="${motionEnabled()}" ${reducedMotion() ? 'disabled' : ''}>${reducedMotion() ? '已依系統設定減少動態' : motionEnabled() ? '暫停動畫' : '播放動畫'}</button>`;
}
export function chooser() {
  const current = getCompanion();
  return `<div class="crew-choices" role="group" aria-label="選擇陪伴角色">${COMPANIONS.map(c => `<button type="button" class="crew-choice" data-companion="${c.id}" aria-pressed="${c.id === current.id}" aria-label="選擇${c.name}">${portrait(c.id, 'idle', { animated: false, lazy: true })}<span>${c.name}</span></button>`).join('')}</div>`;
}
export function welcome() {
  const current = getCompanion();
  return `<div class="crew-welcome-head"><div><div class="crew-eyebrow">一位夥伴，一起出發</div><h2>選一位陪你安居的夥伴</h2><p>從租得穩到安心成家，按自己的步調前進。</p></div>${motionButton()}</div>
    <div class="crew-cards" role="group" aria-label="選擇陪伴角色">${COMPANIONS.map(c => `<button type="button" class="crew-card" data-companion="${c.id}" aria-pressed="${c.id === current.id}" aria-label="選擇${c.name}">${portrait(c.id, 'idle', { lazy: true })}<span class="crew-card-name">${c.name}<small>${c.role}</small></span><span class="crew-story">${c.story}</span><span class="crew-pick">${c.id === current.id ? '已選擇，陪你出發 ✓' : '選擇這位夥伴 →'}</span></button>`).join('')}</div><a class="crew-lab-link" href="mascots.html">看看全部表情與動作 →</a>`;
}
export function panel({ mood = 'idle', message = '一起找到適合你的下一站。', level = 1, expanded = false } = {}) {
  const c = getCompanion();
  return `<div class="crew-panel ${expanded ? 'crew-expanded' : ''}" data-mood="${mood}"><div class="crew-stage">${portrait(c.id, mood)}<span class="crew-ground" aria-hidden="true"></span></div><div class="crew-message"><div class="crew-meta"><b>${c.name}</b><span>${MOODS[mood]}</span>${expanded ? `<span class="crew-level">Lv.${Math.max(1, Math.min(3, Number(level) || 1))}</span>` : ''}</div><p>${message}</p>${expanded ? chooser() : ''}</div><div class="crew-panel-control">${motionButton()}</div></div>`;
}
// Context is deterministic. Expressions do not change eligibility or scores.
export function scene(context = {}) {
  const { screen, overBudget, noListings, affordable, repairHigh, reward, eventKind } = context;
  if (screen === 'ask') return { mood: 'idle', message: '慢慢回答就好，還不確定的題目可以先跳過。' };
  if (screen === 'link') return { mood: 'idle', message: '自己填寫或體驗模擬帶入，都可以。' };
  if (reward) return { mood: 'happy', message: '又完成了一小步，為住得安穩累積底氣！' };
  if (screen === 'map' && noListings) return { mood: 'brake', message: '先停一下，目前沒有符合安心預算與通勤的物件。可以試試調整條件。' };
  if (screen === 'tools' && affordable === false) return { mood: 'brake', message: '先踩煞車：這個物件超出目前的安心負擔線，一起看看原因。' };
  if (overBudget || repairHigh || eventKind === '逆風') return { mood: 'worried', message: '生活可能有點吃緊，先留些餘裕，我們一起看看能調整的地方。' };
  if (eventKind && eventKind !== '逆風') return { mood: 'happy', message: '遇到一點好消息，繼續按自己的步調前進。' };
  if (screen === 'game') return { mood: 'idle', message: '每個小任務都算數，我們一步一步來。' };
  return { mood: 'idle', message: screen === 'map' ? '先看預算，再看通勤，一起找合適的家。' : '這是規劃的起點，接下來我們一起看。' };
}
