// 像素版界面：画布上的字用像素字体，圆和圆角画成一格一格的。只在像素版里改写画布方法。
import { PIXEL } from './art-mode.js?v=504527c45f';

if (PIXEL) {
  const proto = CanvasRenderingContext2D.prototype;
  const font = Object.getOwnPropertyDescriptor(proto, 'font');
  Object.defineProperty(proto, 'font', { ...font, set(value) { font.set.call(this, value.replace('sans-serif', 'DWPixel, sans-serif')); } });
  // 圆角一律画成直角
  proto.arcTo = function square(x, y) { this.lineTo(x, y); };
  const ellipse = proto.ellipse;
  proto.ellipse = function stepped(x, y, rx, ry, turn, from, to, back) {
    if (turn || from || to < 6.28) return ellipse.call(this, x, y, rx, ry, turn, from, to, back);
    const rows = 10;
    const unit = rx / 5;
    const half = (i) => Math.max(1, Math.round((rx * Math.sqrt(1 - ((i + 0.5) / (rows / 2) - 1) ** 2)) / unit)) * unit;
    const step = (ry * 2) / rows;
    this.moveTo(x - half(0), y - ry);
    for (let i = 0; i < rows; i++) {
      this.lineTo(x + half(i), y - ry + i * step);
      this.lineTo(x + half(i), y - ry + (i + 1) * step);
    }
    for (let i = rows - 1; i >= 0; i--) {
      this.lineTo(x - half(i), y - ry + (i + 1) * step);
      this.lineTo(x - half(i), y - ry + i * step);
    }
    this.closePath();
    return undefined;
  };
}

/** 画布缩小再原样放大，变成像素块；尺寸不变。 */
export function blocky(canvas, factor) {
  const small = document.createElement('canvas');
  small.width = Math.max(1, Math.round(canvas.width / factor));
  small.height = Math.max(1, Math.round(canvas.height / factor));
  small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = canvas.height;
  const c = out.getContext('2d');
  c.imageSmoothingEnabled = false;
  c.drawImage(small, 0, 0, out.width, out.height);
  return out;
}

/** 像素字体下载完之后，重画缓存过的画面。 */
export function whenFontReady(redraw) {
  if (PIXEL && document.fonts) document.fonts.load('12px DWPixel', '大湾鸡').then(redraw).catch(() => {});
}
