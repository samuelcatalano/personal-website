import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { hush, isAnnouncing, speak, whenDone } from '../js/announce.js';
import { announcementLines } from '../js/announcement-lines.js';

test('Daniel is preferred in English and resumed in place if he stalls', async (t) => {
  const voice = { lang: 'en-GB', name: 'Daniel' };
  const events = [];
  let line;
  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) { this.text = text; }
  };
  globalThis.speechSynthesis = {
    speaking: false, pending: false, paused: false,
    getVoices: () => [{ lang: 'en-GB', name: 'Other British voice' }, voice],
    speak(utterance) { line = utterance; this.speaking = true; events.push('speak'); },
    pause() { this.paused = true; events.push('pause'); },
    resume() {
      this.paused = false;
      events.push('resume');
      line.onstart();
      this.speaking = false;
      line.onend();
    },
    cancel() { events.push('cancel'); },
  };
  t.after(() => { delete globalThis.speechSynthesis; delete globalThis.SpeechSynthesisUtterance; });

  speak('ready', 'en');
  await whenDone();

  assert.deepEqual(events, ['speak', 'pause', 'resume']);
  assert.equal(line.text, 'Ready to depart.');
  assert.equal(line.voice, voice);
});

test('every Portuguese cue has a Cadu recording', () => {
  const recorded = readdirSync(new URL('../assets/audio/cadu/', import.meta.url));
  assert.deepEqual(recorded.sort(), Object.keys(announcementLines.pt).map(cue => `${cue}.mp3`).sort());
});

test('a replaced recording cannot finish or mute the next Portuguese cue', async (t) => {
  const clips = [];
  globalThis.Audio = class extends EventTarget {
    constructor(src) { super(); this.src = src; this.paused = true; clips.push(this); }
    play() {
      this.paused = false;
      return new Promise((resolve, reject) => { this.rejectPlay = reject; });
    }
    pause() { this.paused = true; }
  };
  t.after(() => { hush(); delete globalThis.Audio; });

  speak('ready', 'pt');
  const ready = whenDone();
  speak('calling-evening-N83', 'pt', 0.85);
  await ready;
  clips[0].rejectPlay();
  await Promise.resolve();
  assert.equal(clips[0].src, './assets/audio/cadu/ready.mp3');
  assert.equal(clips[0].paused, true);
  assert.equal(clips[1].src, './assets/audio/cadu/calling-evening-N83.mp3');
  assert.equal(clips[1].playbackRate, 0.85 / 0.95);
  assert.equal(isAnnouncing(), true);

  clips[1].dispatchEvent(new Event('ended'));
  await whenDone();
  assert.equal(isAnnouncing(), false);
});
