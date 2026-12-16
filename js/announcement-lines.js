import { i18n, stops } from './content.js';

export function greetingCue(hour, route) {
  const period = hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'evening';
  return `calling-${period}-${route}`;
}

function linesFor(lang) {
  const copy = i18n[lang], t = copy.ui, { sp, ldn, gla } = t.cities;
  const lines = {
    ready: t.intro.loaded,
    start: t.speakStart,
    rain: t.speakRain,
    language: t.speakLang,
    voice: t.voice,
    end: t.speakEnd,
    'end-night': t.speakEndNight,
  };
  for (const [hour, greeting] of [[8, t.greetMorning], [14, t.greetAfternoon], [20, t.greetEvening]]) {
    for (const route of ['83', 'N83']) {
      const calling = t.speakCalling.replace('{route}', route).replace('{a}', sp).replace('{b}', ldn).replace('{c}', gla);
      lines[greetingCue(hour, route)] = `${greeting} ${calling}`;
    }
  }
  for (const { id, section } of stops) {
    if (section !== 'journey') continue;
    const { title, role, dates, place } = copy.stops[id];
    const change = id === 'move' || id === 'glasgow' ? ` ${t.speakChange.replace('{place}', place)}` : '';
    const arrival = t.speak.replace('{title}', title);
    if (change) lines[`preview-${id}`] = arrival;
    lines[`stop-${id}`] = arrival + change;
    lines[`tour-${id}`] = t.speakTour.replace('{title}', title).replace('{role}', role)
      .replace('{dates}', dates.replace(/\s[–-]\s/, ` ${t.dateTo} `)) + change;
  }
  return lines;
}

export const announcementLines = { en: linesFor('en'), pt: linesFor('pt') };
