import test from 'node:test';
import assert from 'node:assert/strict';
import { pack, unpack } from '../backup.js';

const fake = (data) => ({ length: Object.keys(data).length, key: (i) => Object.keys(data)[i], getItem: (k) => data[k] });

test('存档码来回转换不丢东西，只带本站游戏的数据', () => {
  const data = {
    'dawanji.sling': JSON.stringify({ stars: [3, 2], note: '大湾鸡'.repeat(20000) }),
    'dawanji-food.progress': '{"gz":4}',
    'dawanji.progress': '{"1":{"stars":3}}',
    other: '"x"',
  };
  const code = pack(fake(data));
  const back = unpack(`${code.slice(0, 30)}\n  ${code.slice(30)} `);
  delete data.other;
  assert.deepEqual(back, data);
});

test('乱贴的内容认得出来', () => {
  const wrap = (v) => `DWJ1.${Buffer.from(JSON.stringify(v)).toString('base64')}`;
  for (const bad of ['', 'abc', 'DWJ1.***', 'DWJ1.aGVsbG8=', wrap(null), wrap({}), wrap({ token: '"1"' }), wrap({ 'dawanji.x': 'not json' })]) assert.equal(unpack(bad), null, bad);
});
