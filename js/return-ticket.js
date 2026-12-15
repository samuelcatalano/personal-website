// The return ticket comes alive when the bus stops at the last stop: the line runs through the visited stops, then the city stamps land.
// A part plays only when it has more to show than the last time, so a redraw never repeats it. It holds its first frame (.wait) until the
// bus has stopped and the part is in view in the panel, then plays (.play). The motion itself is in style.css, for desktop with full
// motion only: everywhere else the classes style nothing and the ticket is drawn finished.

const PARTS = ['.route-strip', '.passport'];

export function createTicketShow(panel, body, Observer = globalThis.IntersectionObserver) {
  let shown = {}, docked = false, view = null; // shown: how many stops or stamps each part had when it last played
  const find = (part) => body.querySelector(`.ticket.return ${part}`);
  const lit = (part) => find(part)?.querySelectorAll('.seen, .got').length ?? 0;
  const due = (part) => lit(part) > (shown[part] ?? 0);
  const next = () => {
    view?.disconnect(); view = null;
    const part = docked && PARTS.find(due);
    if (!part) return;
    const el = find(part), mine = view = new Observer((entries) => {
      if (view !== mine || !entries.some((e) => e.isIntersecting)) return; // a replaced observer can still deliver a queued report
      view.disconnect(); view = null;
      shown[part] = lit(part);
      el.classList.replace('wait', 'play');
      Promise.allSettled(el.getAnimations({ subtree: true }).map((a) => a.finished)).then(next);
    }, { root: panel, threshold: 1 });
    view.observe(el);
  };
  return {
    mount() { // after every redraw of the panel
      if (!find(PARTS[0])) docked = false; // another section: the ticket waits for the bus again
      for (const part of PARTS.filter(due)) find(part).classList.add('wait');
      next();
    },
    dock() { docked = true; next(); }, // the bus has stopped at the last stop
    reset() { shown = {}; docked = false; next(); }, // "Start the route again"
  };
}
