// 存档备份：把本机里所有游戏的进度打成一串“存档码”，换手机、换网址或被浏览器清掉后贴回来。
const OURS = /^dawanji[.-]/;
const PREFIX = 'DWJ1.';

export function pack(storage) {
  const data = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (OURS.test(key)) data[key] = storage.getItem(key);
  }
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(data))) binary += String.fromCharCode(byte);
  return PREFIX + btoa(binary);
}

const isJson = (text) => { try { JSON.parse(text); return true; } catch { return false; } };

/** 存档码解回 { 键: 值 }；不是我们的码就返回 null。微信之类粘贴时插进来的空格换行不要紧。 */
export function unpack(code) {
  const text = String(code).replace(/\s+/g, '');
  if (!text.startsWith(PREFIX)) return null;
  try {
    const bytes = Uint8Array.from(atob(text.slice(PREFIX.length)), (c) => c.charCodeAt(0));
    const data = JSON.parse(new TextDecoder().decode(bytes));
    const entries = Object.entries(data || {}).filter(([k, v]) => OURS.test(k) && typeof v === 'string' && isJson(v));
    return entries.length ? Object.fromEntries(entries) : null;
  } catch {
    return null;
  }
}
