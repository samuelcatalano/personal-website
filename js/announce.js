import { announcementLines } from './announcement-lines.js';

// English uses the browser's Daniel voice when available. Portuguese uses the baked Cadu recordings.
export const voiceSupported = (lang = 'en') => lang === 'pt' ? typeof Audio !== 'undefined'
  : typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';
const ENGLISH = 'en-GB';
let current = Promise.resolve();
let finishCurrent, recording;
// The ride can wait for the current line. A stalled or replaced line also settles.
export const whenDone = () => current;
export const isAnnouncing = () => !!(recording && !recording.paused && !recording.ended) || !!globalThis.speechSynthesis?.speaking;
export function hush() {
  finishCurrent?.();
  try {
    if (voiceSupported() && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel();
  } catch { /* nothing speaking */ }
}
function playRecording(cue, rate) {
  const media = new Audio(`./assets/audio/cadu/${cue}.mp3`);
  media.playbackRate = rate / 0.95;
  recording = media;
  current = new Promise((resolve) => {
    const events = new AbortController(), options = { once: true, signal: events.signal };
    const finish = () => {
      if (recording !== media) return;
      clearTimeout(timeout);
      events.abort();
      media.pause();
      recording = finishCurrent = null;
      resolve();
    };
    let timeout = setTimeout(finish, 5000);
    finishCurrent = finish;
    media.addEventListener('playing', () => {
      clearTimeout(timeout);
      timeout = setTimeout(finish, 25000);
    }, options);
    media.addEventListener('ended', finish, options);
    media.addEventListener('error', finish, options);
    try { media.play().catch(finish); } catch { finish(); }
  });
}

export function speak(cue, lang, rate = 0.95) {
  const text = announcementLines[lang]?.[cue];
  if (!text || !voiceSupported(lang)) return;
  hush(); // a new stop replaces the one still being read
  try {
    if (lang === 'pt') return playRecording(cue, rate);
    const synth = speechSynthesis;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = ENGLISH; u.rate = rate;
    const voices = synth.getVoices().filter(voice => voice.lang.replace('_', '-') === ENGLISH);
    u.voice = voices.find(voice => voice.name === 'Daniel') || voices[0] || null;
    current = new Promise((resolve) => {
      let timeout;
      const wake = setTimeout(() => {
        // Chrome can report an utterance as speaking without ever starting it.
        // Wake that utterance in place so it keeps the visitor's original voice.
        try { if (synth.speaking || synth.pending) { synth.pause(); synth.resume(); } } catch { /* continue to the timeout */ }
      }, 750);
      const finish = () => {
        clearTimeout(wake);
        clearTimeout(timeout);
        if (finishCurrent === finish) finishCurrent = null;
        resolve();
      };
      finishCurrent = finish;
      timeout = setTimeout(hush, 3500);
      u.onstart = () => {
        if (finishCurrent !== finish) return;
        clearTimeout(wake);
        clearTimeout(timeout);
        timeout = setTimeout(hush, 25000);
      };
      u.onend = u.onerror = finish;
    });
    if (synth.paused) synth.resume();
    synth.speak(u);
  } catch { hush(); }
}
// The English language-switch preview waits until the browser lists an English voice.
export const hasVoice = (lang) => voiceSupported(lang) && (lang === 'pt' || speechSynthesis.getVoices().some(v => v.lang.toLowerCase().startsWith('en')));
