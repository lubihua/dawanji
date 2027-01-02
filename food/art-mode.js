// 主页选的画风，所有游戏共用。
export const readArt = () => {
  try { return JSON.parse(localStorage.getItem('dawanji.art')) === 'pixel'; } catch { return false; }
};
export const PIXEL = readArt();
export const ART = PIXEL ? 'pixel/' : '';

// 进度保护（每个游戏开页时读一次存档）：这个游戏的存档被别的页面改过，回到旧页面时重新载入，
// 免得旧进度盖掉新的。自己存档不会触发，玩到一半切出去再回来也不受影响。
if (typeof window !== 'undefined') {
  const game = location.pathname.replace(/\/[^/]*$/, '').split('/').pop().replace(/^dawanji-/, '');
  const mine = (key) => key === `dawanji.${game}` || key.startsWith(`dawanji-${game}.`) || key.startsWith(`dawanji.${game}.`);
  const dump = () => {
    try { return Object.keys(localStorage).filter(mine).sort().map((k) => `${k}=${localStorage.getItem(k)}`).join('\n'); } catch { return ''; }
  };
  let stale = false;
  let left = null;
  const refresh = () => { if (stale && !document.hidden) location.reload(); };
  addEventListener('storage', (e) => { if (e.key === null || mine(e.key)) stale = true; });
  addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', refresh);
  // “后退”恢复的页面收不到上面的通知，离开时记一份，回来比一比。晚一拍登记，排在游戏自己的离开处理后面
  setTimeout(() => addEventListener('pagehide', () => { left = dump(); }), 0);
  addEventListener('pageshow', (e) => { if (e.persisted && left !== null && dump() !== left) location.reload(); });
}
