// 大湾鸡图鉴：22 只的全身图和名字。点首页的“图鉴”打开。
import { NAMES } from './names.js?v=a0ddebadf8';

const box = document.querySelector('#gallery');
const grid = box.querySelector('ul');

function close() {
  box.hidden = true;
}
function open() {
  const art = document.body.classList.contains('pixel') ? 'pixel/' : '';
  grid.textContent = '';
  NAMES.slice(1).forEach((name, i) => {
    const li = document.createElement('li');
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.alt = '';
    img.src = `${art}gallery/${String(i + 1).padStart(2, '0')}.webp?v=a0ddebadf8`;
    const label = document.createElement('b');
    label.textContent = name;
    li.append(img, label);
    grid.append(li);
  });
  box.hidden = false;
  grid.scrollTop = 0;
}

document.querySelector('#gallery-open').addEventListener('click', open);
box.querySelector('button').addEventListener('click', close);
box.addEventListener('click', (e) => { if (e.target === box) close(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
addEventListener('hashchange', close);
