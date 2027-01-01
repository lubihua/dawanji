// 首页的 2027 元旦装扮。节过完想换回原样：去掉 index.html 里的 newyear.css 和 newyear.js 两行。
const $ = (s) => document.querySelector(s);
const home = $('#home');
const title = $('#home h1');

const text = (x, y, size, words, cls, font, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="900" text-anchor="middle" font-family="${font}" class="${cls}" ${extra}>${words}</text>`;
const star = (x, y, r) => `<path d="M${x} ${y - r}L${x + r * 0.28} ${y - r * 0.28}L${x + r} ${y}L${x + r * 0.28} ${y + r * 0.28}L${x} ${y + r}L${x - r * 0.28} ${y + r * 0.28}L${x - r} ${y}L${x - r * 0.28} ${y - r * 0.28}Z" fill="#ffe89a"/>`;

/** 横幅位置上的主视觉；画风切换时重画，大湾鸡和字体跟着换。 */
function hero(pixel) {
  const font = `${pixel ? 'DWPixel, ' : ''}ui-rounded, 'PingFang SC', 'Microsoft YaHei', sans-serif`;
  const head = (n) => `${pixel ? 'pixel/' : ''}heads/${String(n).padStart(2, '0')}.webp?v=1e4d837acf`;
  const words = (x, y, size, value, cls, extra) => text(x, y, size, value, cls, font, extra);
  // 戴派对帽的大湾鸡
  const chick = (n, x, y, size, hat, tilt) => `<g transform="rotate(${tilt} ${x + size / 2} ${y + size / 2})"><image href="${head(n)}" x="${x}" y="${y}" width="${size}" height="${size}"/>
    <path d="M${x + size * 0.3} ${y + size * 0.2}L${x + size * 0.52} ${y - size * 0.2}L${x + size * 0.72} ${y + size * 0.2}Q${x + size * 0.51} ${y + size * 0.27} ${x + size * 0.3} ${y + size * 0.2}Z" fill="${hat}" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>
    <circle cx="${x + size * 0.52}" cy="${y - size * 0.21}" r="${size * 0.065}" fill="#ffe34d" stroke="#fff" stroke-width="4"/></g>`;
  const rays = [...Array(18)].map((_, i) => {
    const a = (i / 18) * Math.PI * 2;
    return `<path d="M600 230L${600 + Math.cos(a) * 700} ${230 + Math.sin(a) * 700}L${600 + Math.cos(a + 0.12) * 700} ${230 + Math.sin(a + 0.12) * 700}Z" fill="#ffd23f" opacity=".09"/>`;
  }).join('');
  return `<svg class="ny-hero" viewBox="0 0 1200 595" role="img" aria-label="2027 元旦快乐 大湾鸡嘉年华">
    <defs><linearGradient id="ny-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7c2"/><stop offset=".55" stop-color="#ffd23f"/><stop offset="1" stop-color="#f29b12"/></linearGradient>
    <radialGradient id="ny-red" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="#ff4b3e"/><stop offset="1" stop-color="#b30f24"/></radialGradient>
    <clipPath id="ny-frame"><rect x="8" y="8" width="1184" height="579" rx="48"/></clipPath></defs>
    <rect x="8" y="8" width="1184" height="579" rx="48" fill="url(#ny-red)"/>
    <g clip-path="url(#ny-frame)">${rays}</g>
    <rect x="8" y="8" width="1184" height="579" rx="48" fill="none" stroke="url(#ny-gold)" stroke-width="16"/>
    <rect x="38" y="38" width="1124" height="519" rx="30" fill="none" stroke="#ffd23f" stroke-width="3" stroke-dasharray="2 14" stroke-linecap="round"/>
    ${words(600, 118, 66, '大湾鸡嘉年华', 'ny-cream')}
    ${words(600, 325, 230, '2027', 'ny-gold', 'letter-spacing="6"')}
    ${words(600, 440, 104, '元旦快乐', 'ny-gold', 'letter-spacing="22"')}
    ${chick(10, 62, 320, 220, '#ffb020', -10)}${chick(19, 918, 320, 220, '#2fbf5c', 10)}
    ${star(190, 150, 30)}${star(1000, 130, 40)}${star(1085, 240, 20)}${star(120, 270, 18)}
    ${words(600, 520, 44, '新年新气象 · 天天都好玩', 'ny-cream')}
  </svg>`;
}

let drawn = null;
function draw() {
  const pixel = document.body.classList.contains('pixel');
  if (pixel === drawn) return;
  drawn = pixel;
  title.querySelector('.ny-hero')?.remove();
  title.insertAdjacentHTML('beforeend', hero(pixel));
  title.classList.add('ny-on');
}
draw();
new MutationObserver(draw).observe(document.body, { attributes: true, attributeFilter: ['class'] });

// 背景装饰放在首页外面；进游戏时装饰和红底一起撤掉
const decor = document.createElement('div');
decor.className = 'ny-decor';
decor.setAttribute('aria-hidden', 'true');
home.after(decor);
const add = (cls, html = '') => {
  const el = document.createElement('div');
  el.className = cls;
  el.innerHTML = html;
  decor.append(el);
  return el;
};
const lantern = (word) => `<svg viewBox="0 0 100 190"><path d="M50 0V30" stroke="#ffd23f" stroke-width="3"/><rect x="28" y="28" width="44" height="12" rx="3" fill="#ffd23f"/><ellipse cx="50" cy="84" rx="46" ry="46" fill="#f3262f" stroke="#ffd23f" stroke-width="3"/><ellipse cx="50" cy="84" rx="24" ry="46" fill="none" stroke="#ffd23f" stroke-width="2" opacity=".7"/><rect x="28" y="128" width="44" height="12" rx="3" fill="#ffd23f"/><path d="M38 140v40M50 140v48M62 140v40" stroke="#ffd23f" stroke-width="4"/>${text(50, 98, 40, word, 'ny-gold-flat', "'PingFang SC', 'Microsoft YaHei', sans-serif")}</svg>`;
add('ny-lantern l1', lantern('元'));
add('ny-lantern l2', lantern('旦'));
const rand = (a, b) => a + Math.random() * (b - a);
for (let i = 0; i < 22; i++) {
  const coin = add('ny-fall');
  coin.style.left = `${rand(0, 100)}%`;
  coin.style.background = ['#ffd23f', '#ffe89a', '#f29b12'][i % 3];
  coin.style.animationDuration = `${rand(6, 13)}s`;
  coin.style.animationDelay = `${-rand(0, 13)}s`;
}

const dress = () => document.body.classList.toggle('ny', !home.hidden);
dress();
new MutationObserver(dress).observe(home, { attributes: true, attributeFilter: ['hidden'] });
