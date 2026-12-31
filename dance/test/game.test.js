import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onsets, tempo, makeChart } from '../chart.js';
import { createGame, hit, update, grade } from '../game.js';
import { practice, RATE } from '../practice.js';
import { jasmine, notes, BPM } from '../jasmine.js';

/** 只有鼓点的测试音轨。 */
function clicks(bpm, first, seconds = 40, rate = 22050) {
  const out = new Float32Array(rate * seconds);
  for (let t = first; t < seconds - 0.2; t += 60 / bpm) {
    const start = Math.floor(t * rate);
    for (let i = 0; i < rate * 0.08; i++) out[start + i] = Math.sin(2 * Math.PI * 80 * (i / rate)) * Math.exp((-i / rate) * 40);
  }
  return out;
}

test('认得出速度和拍子位置', () => {
  for (const [bpm, first] of [[92, 0.3], [120, 0.5], [128, 0.11], [150, 0.25]]) {
    const found = tempo(onsets(clicks(bpm, first), 22050), 22050);
    assert.ok(Math.abs(found.bpm - bpm) < 0.3, `${bpm} 认成 ${found.bpm}`);
    const beat = 60 / bpm;
    const off = ((found.offset - first) % beat + beat) % beat;
    assert.ok(Math.min(off, beat - off) < 0.04, `${bpm} 拍子差 ${Math.min(off, beat - off)}`);
  }
});

test('整首歌从头到尾都对得上拍', () => {
  const { notes } = makeChart(clicks(128, 0.4, 180), 22050, 'normal');
  const beat = 60 / 128;
  for (const note of notes) {
    const off = ((note.time - 0.4) % beat + beat) % beat;
    assert.ok(Math.min(off, beat - off) < 0.06, `${note.time} 偏了`);
  }
});

test('难度越高箭头越多，简单只踩单个', () => {
  const song = practice(124, 220);
  const [easy, normal, hard] = ['easy', 'normal', 'hard'].map((level) => makeChart(song, RATE, level).notes);
  assert.ok(easy.length > 20 && easy.length < normal.length && normal.length < hard.length, [easy.length, normal.length, hard.length].join());
  assert.equal(new Set(easy.map((n) => n.time)).size, easy.length);
  for (const n of hard) assert.ok(n.lane >= 0 && n.lane <= 3);
});

test('没有声音的文件不出箭头', () => {
  assert.equal(makeChart(new Float32Array(22050 * 20), 22050).notes.length, 0);
});

test('按得越准分越高，漏掉扣血', () => {
  const g = createGame([{ time: 2, lane: 0 }, { time: 3, lane: 1 }, { time: 4, lane: 2 }, { time: 5, lane: 3 }]);
  assert.equal(hit(g, 0, 2.02), '完美');
  assert.equal(hit(g, 0, 2.03), null); // 同一个箭头不能踩两次
  assert.equal(hit(g, 2, 3.0), null); // 按错方向
  assert.equal(hit(g, 1, 3.1), '很棒');
  assert.equal(hit(g, 2, 3.86), '还行');
  assert.equal(update(g, 5.5, 100), 1);
  assert.equal(g.count.漏了, 1);
  assert.equal(g.combo, 0);
  assert.equal(g.best, 3);
});

test('全踩准是 S，一直不按会结束', () => {
  const notes = Array.from({ length: 30 }, (_, i) => ({ time: 2 + i, lane: i % 4 }));
  const good = createGame(notes);
  for (const n of notes) { hit(good, n.lane, n.time); update(good, n.time, 100); }
  update(good, 40, 100);
  assert.equal(good.over, 'win');
  assert.equal(grade(good), 'S');
  const idle = createGame(notes);
  for (let t = 0; t < 40; t += 0.05) update(idle, t, 100);
  assert.equal(idle.over, 'lose');
  assert.equal(grade(idle), 'D');
});

test('《茉莉花》每个小节都是四拍，节拍认得出来', () => {
  const total = notes().reduce((sum, n) => sum + n.beats, 0);
  assert.equal(total % 4, 0);
  assert.ok(notes().every((n) => Number.isFinite(n.freq) && n.beats > 0));
  const song = jasmine();
  assert.ok(song.every((v) => Math.abs(v) < 1.6));
  const chart = makeChart(song, RATE, 'normal');
  assert.ok(Math.abs(chart.bpm - BPM) < 0.3, `认成 ${chart.bpm}`);
  assert.ok(chart.notes.length > 40);
});
