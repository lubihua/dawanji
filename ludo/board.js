// 棋盘几何：15×15 的格子。第 0 家在左上，其余三家是顺时针转 90° 得到的。
import { HANGAR, READY, DONE, LAST_OUTER, cellOf } from './game.js?v=fe827cd682';

export const SIZE = 15;
const rotate = ([x, y], times) => {
  let p = [x, y];
  for (let i = 0; i < times; i++) p = [SIZE - p[1], p[0]];
  return p;
};
// 第 0 家那一段外圈（13 格），其余各段旋转得到
const ARM = [[1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0], [7, 0], [8, 0]];
export const CELLS = [0, 1, 2, 3].flatMap((k) => ARM.map(([x, y]) => rotate([x + 0.5, y + 0.5], k)));
/** 外圈第 n 格归哪一家的颜色（踩到自己的颜色就跳）。 */
export const colorOfCell = (n) => (n + 2) % 4;
export const home = (player, step) => rotate([1.5 + step, 7.5], player); // step 0..4
export const readySpot = (player) => rotate([1.5, 5.4], player);
export const hangarSpot = (player, i) => rotate([[1.7, 1.7], [3.7, 1.7], [1.7, 3.7], [3.7, 3.7]][i], player);
export const corner = (player) => rotate([3, 3], player);

/** 一架飞机在棋盘上的坐标（格为单位）。到达的回机场停着。 */
export function spot(player, pos, i) {
  if (pos === HANGAR || pos === DONE) return hangarSpot(player, i);
  if (pos === READY) return readySpot(player);
  if (pos <= LAST_OUTER) return CELLS[cellOf(player, pos)];
  return home(player, pos - LAST_OUTER - 1);
}
