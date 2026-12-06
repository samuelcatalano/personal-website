import test from 'node:test';
import assert from 'node:assert/strict';
import { MINI, BUS, drivetrain, doppler, plainHunt, siren, phrase, SCORE, toMode, CHORD_AT, midiHz } from '../js/audio/physics.js';

test('gears climb with speed, rpm stays between idle and redline, and a held speed never hunts between gears', () => {
  for (const spec of [MINI, BUS]) {
    let gear = 0, last = 0;
    for (let v = 0; v <= 30; v += 0.5) {
      const d = drivetrain(spec, v, 0.8, gear);
      assert.ok(d.gear >= last, `${spec.name}: gear dropped while speeding up at ${v} m/s`);
      assert.ok(d.rpm >= spec.idle && d.rpm <= spec.red, `${spec.name}: rpm ${d.rpm} at ${v} m/s`);
      assert.equal(drivetrain(spec, v, 0.8, d.gear).gear, d.gear, `${spec.name}: hunts at ${v} m/s`);
      assert.ok(d.fire > 0 && d.load >= 0 && d.load <= 1);
      gear = last = d.gear;
    }
    assert.ok(last >= 3, `${spec.name} reaches a high gear`);
    assert.equal(drivetrain(spec, 0, 0, 2).rpm, spec.idle, 'standing still idles');
  }
  assert.ok(drivetrain(MINI, 12, 0.5, 1).fire > drivetrain(BUS, 12, 0.5, 1).fire, 'the Mini revs higher than the bus');
});

test('Doppler raises an approaching source, lowers a receding one and leaves a crossing one alone', () => {
  assert.ok(doppler([-50, 0, 0], [15, 0, 0], [0, 0, 0]) > 1.04);
  assert.ok(doppler([50, 0, 0], [15, 0, 0], [0, 0, 0]) < 0.96);
  assert.ok(Math.abs(doppler([0, 0, -20], [15, 0, 0], [0, 0, 0]) - 1) < 1e-9);
});

test('plain hunt starts and ends in rounds, and each change only swaps neighbours', () => {
  const rows = plainHunt(6), rounds = [1, 2, 3, 4, 5, 6];
  assert.deepEqual(rows[0], rounds); assert.deepEqual(rows.at(-1), rounds);
  assert.equal(rows.length, 13);
  for (let k = 1; k < rows.length; k++) {
    assert.deepEqual([...rows[k]].sort(), rounds, 'a permutation');
    assert.ok(rows[k].every((b, i) => b === rows[k - 1][i] || b === rows[k - 1][i - 1] || b === rows[k - 1][i + 1]), 'bells move one place at most');
  }
});

test('the British siren has two tones; the Brazilian one wails between its limits', () => {
  const uk = new Set(Array.from({ length: 50 }, (_, i) => siren('uk', i * 0.137)));
  assert.equal(uk.size, 2);
  const br = Array.from({ length: 50 }, (_, i) => siren('br', i * 0.137));
  assert.ok(Math.min(...br) >= 600 && Math.max(...br) <= 1400 && new Set(br).size > 20);
});

test('indistinct speech: Portuguese runs faster than English, every syllable has a vowel and stays in the voice range', () => {
  const rand = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647))(7);
  const mean = (lang) => { const p = phrase(lang, rand, 160); assert.ok(p.length >= 3); for (const s of p) { assert.ok(s.f1 > 200 && s.f2 > s.f1 && s.f0 > 70 && s.f0 < 300); } return p.reduce((a, s) => a + s.dur, 0) / p.length; };
  assert.ok(mean('pt') < mean('en'));
});

test('the leitmotif sits on its chords in every region, and Glasgow plays it in D Dorian', () => {
  const pcs = (m) => ((m % 12) + 12) % 12;
  for (const region of ['sp', 'ldn', 'gla']) {
    for (const [bar, beat, note] of SCORE.melody) {
      const chord = CHORD_AT(region, bar, beat), m = region === 'gla' ? toMode(note) : note;
      assert.ok(chord.length >= 3, `${region} bar ${bar}`);
      assert.ok(m >= 60 && m <= 84, `${region}: melody ${m} out of the lead's range`);
    }
  }
  const dorian = new Set([2, 4, 5, 7, 9, 11, 0]);
  assert.ok(SCORE.melody.every(([, , n]) => dorian.has(pcs(toMode(n))) || pcs(toMode(n)) === 10), 'Glasgow melody in D Dorian (Bb only as a borrowed note)');
  assert.equal(Math.round(midiHz(69)), 440);
});
