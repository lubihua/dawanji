import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { NAMES, nameOf } from '../names.js';

test('22 只都有名字，不重复', () => {
  assert.equal(NAMES.length, 23);
  assert.equal(new Set(NAMES.slice(1)).size, 22);
  assert.ok(NAMES.slice(1).every(Boolean));
  assert.equal(nameOf(10), '功夫');
  assert.equal(nameOf(0), '');
});

test('各游戏里的 names.js 内容一致', (t) => {
  const mine = readFileSync(new URL('../names.js', import.meta.url), 'utf8');
  for (const name of ['run', 'snake', 'chase', 'parkour', 'dance', 'ludo', 'food', 'td', 'kart', 'sling']) {
    // 公开仓库里各游戏是子目录，本地是并列目录
    const other = [`../../dawanji-${name}/names.js`, `../${name}/names.js`].map((p) => new URL(p, import.meta.url)).find((u) => existsSync(u));
    if (!other) t.diagnostic(`没有 ${name}，跳过`);
    else assert.equal(readFileSync(other, 'utf8'), mine, name);
  }
});
