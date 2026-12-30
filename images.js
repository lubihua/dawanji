// 手机网络不稳时图片容易下载失败。这里负责自动重试和提前下载。

const RETRIES = 3;

function retry(img) {
  const count = Number(img.dataset.retry ?? 0);
  if (count >= RETRIES) return;
  img.dataset.retry = count + 1;
  const url = new URL(img.src);
  setTimeout(() => {
    // 期间换了图就不用管了
    if (img.src !== url.href) return;
    url.searchParams.set('retry', count + 1);
    img.src = url.href;
  }, 800 * 2 ** count);
}

export function watchImages() {
  // error 事件不冒泡，要在捕获阶段听
  document.addEventListener('error', (event) => {
    if (event.target instanceof HTMLImageElement) retry(event.target);
  }, true);
  // 脚本执行前就已经失败的图
  for (const img of document.images) {
    if (img.getAttribute('src') && img.complete && !img.naturalWidth) retry(img);
  }
}

const preloaded = new Map();

/** 提前下载，进游戏时直接用缓存。 */
export function preload(urls) {
  for (const url of urls) {
    if (preloaded.has(url)) continue;
    const img = new Image();
    img.onerror = () => preloaded.delete(url); // 下次再试
    img.src = url;
    preloaded.set(url, img);
  }
}
