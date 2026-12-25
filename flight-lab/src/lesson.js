// The flying lesson: a first flight in which the game says one thing at a time and waits until the player has done it.
// It is offered once, to a browser that has not flown here before, and can be flown again from the menu (main.js: learn, teach).
// Nothing here knows the game: each frame main.js hands over what the player is doing, and a step says whether that was it.
//   s: { dt, turned: how far the aim moved this frame (radians), throttle 0..1, firing, looking (C held), view (0 behind, 1 cockpit, 2 gun),
//        dropped: a bomb of his is falling, watching: X held while it falls }
// m is the step's own memory, empty when the step begins.
export const STEPS = [
  { text: 'Move the mouse. The aircraft flies to the white circle by itself.', done: (s, m) => (m.a = (m.a ?? 0) + s.turned) > .9 },
  { text: 'Hold Ctrl to close the throttle. Then hold Shift to open it again.', done: (s, m) => { if (s.throttle < .6) m.low = true; return !!m.low && s.throttle > .95; } },
  { text: 'Left click: fire the guns.', done: (s, m) => (m.t = (m.t ?? 0) + (s.firing ? s.dt : 0)) > .5 },
  { text: 'Hold C and move the mouse: look around. Let go to look ahead again.', done: (s, m) => { if (s.looking) m.t = (m.t ?? 0) + s.dt; return m.t > .8 && !s.looking; } },
  { text: 'V changes the seat: the cockpit, the rear gun, and behind the aircraft again. Press it until you are back.', done: (s, m) => { if (s.view !== 0) m.left = true; return !!m.left && s.view === 0; } },
  { text: 'The enemy carrier is ahead, under the orange mark. Dive at her and press Space to drop the bomb.', done: s => s.dropped },
  { text: 'Hold X to watch the bomb fall.', done: (s, m) => (m.t = (m.t ?? 0) + (s.watching ? s.dt : 0)) > 1 || (m.w = (m.w ?? 0) + s.dt) > 9 },
];
export const END = 'That is the whole of it. Esc opens the menu: missions, 27 aircraft, the legends and two players. M: chart. Enter after going down: back in the air.';
const REST = .9, STAY = 14; // seconds: "Good" between two steps, and how long the last words stay

export class Lesson {
  constructor() { this.i = -1; this.m = {}; this.rest = 0; this.end = 0; }
  get on() { return this.i >= 0; }
  get done() { return this.i >= STEPS.length; } // the steps are behind him: the last words are up
  start() { this.i = 0; this.m = {}; this.rest = 0; this.end = 0; }
  stop() { this.i = -1; }
  // one frame. True once, when the last step has just been done
  step(s) { if (!this.on) return false; if (this.done) { if ((this.end += s.dt) > STAY) this.stop(); return false; }
    if (this.rest > 0) { this.rest -= s.dt; return false; } if (!STEPS[this.i].done(s, this.m)) return false; this.i++; this.m = {}; this.rest = REST; return this.done; }
  // what the screen says: [which step, the words]
  get say() { return !this.on ? null : this.done ? ['', END] : this.rest > 0 && this.i > 0 ? [`${this.i} / ${STEPS.length}`, 'Good.'] : [`${this.i + 1} / ${STEPS.length}`, STEPS[this.i].text]; }
}
