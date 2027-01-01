// 主页选的画风，所有游戏共用。
export const readArt = () => {
  try { return JSON.parse(localStorage.getItem('dawanji.art')) === 'pixel'; } catch { return false; }
};
export const PIXEL = readArt();
export const ART = PIXEL ? 'pixel/' : '';
