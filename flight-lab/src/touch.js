// The flight on a touch screen. The page holds the controls (index.html, #touch); this file makes them work, and it changes
// nothing of the game: the stick and a finger dragged over the picture turn the same direction the mouse turns (steer), the
// fire button is the left mouse button, the slider sets the throttle, and every other button presses the key the keyboard
// would press (data-key: the handler in main.js cannot tell the two apart). So whatever a key does it does here too.
//
// touch.on: are the controls shown. It starts true on a device with nothing but a touch screen (a phone, a tablet), turns true
// at the first finger on the picture of any other device, and false again at the first click of a real mouse.
// touch.frame(dt): once a picture while he flies. The stick is a rate: held over, the direction keeps turning.
// The layout is the one most flying games for phones have: stick at the bottom left, guns and weapons at the bottom right.
export const touch = { on: false, frame() { } };

const RATE = 1100, DRAG = 2, DEAD = .1; // stick held right over: so many "mouse pixels" a second; a finger's drag counts double; the slack in the stick's middle

export function initTouch(o) { // o: { steer(dx, dy), mouse, throttle(v), resume(), halt(), state() }
  const $ = s => document.querySelector(s), root = $('#touch'); if (!root || typeof PointerEvent === 'undefined') return;
  const stickEl = $('#tstick'), knob = stickEl.firstElementChild, thrEl = $('#tthr'), fill = thrEl.firstElementChild, fire = $('#tfire'), drop = $('#tdrop'), down = $('#tdown');
  const held = new Map(), stick = { x: 0, y: 0 }; // held: what each finger on the glass is doing
  const set = on => { if (touch.on === on) return; touch.on = on; document.body.classList.toggle('touch', on); root.hidden = !on; if (!on) letGo(); };
  const key = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true }));
  const letGo = () => { for (const h of held.values()) end(h); held.clear(); };
  const end = h => { if (h.k === 'stick') { stick.x = stick.y = 0; knob.style.transform = ''; } else if (h.k === 'fire') { o.mouse.fire = false; fire.classList.remove('held'); } else if (h.k === 'key') { key('keyup', h.code); h.el.classList.remove('held'); } };
  const lean = e => { const r = stickEl.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; knob.style.transform = `translate(${x * R * .62}px,${y * R * .62}px)`; };
  const gas = e => { const r = thrEl.getBoundingClientRect(); o.throttle(Math.min(1, Math.max(0, (r.bottom - e.clientY) / r.height)) * 1.1); };

  root.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return set(false); /* a mouse after all: the controls go, and the click is the game's as ever */
    e.preventDefault(); /* no mouse events made up from this finger: they would fire the guns */ const s = o.state(); if (s.halt) return o.resume();
    const t = e.target, b = t.closest?.('[data-key]'); let h;
    if (b) { if (b.disabled) return; h = { k: 'key', code: b.dataset.key, el: b }; b.classList.add('held'); key('keydown', h.code); }
    else if (t.closest?.('#tfire')) { h = { k: 'fire' }; o.mouse.fire = true; fire.classList.add('held'); }
    else if (t.closest?.('#tstick')) { if ([...held.values()].some(x => x.k === 'stick')) return; h = { k: 'stick' }; lean(e); }
    else if (t.closest?.('#tthr')) { h = { k: 'thr' }; gas(e); }
    else h = { k: 'aim', x: e.clientX, y: e.clientY };
    held.set(e.pointerId, h); try { root.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ }
  });
  root.addEventListener('pointermove', e => { const h = held.get(e.pointerId); if (!h) return; e.preventDefault();
    if (h.k === 'stick') lean(e); else if (h.k === 'thr') gas(e); else if (h.k === 'aim') { o.steer((e.clientX - h.x) * DRAG, (e.clientY - h.y) * DRAG); h.x = e.clientX; h.y = e.clientY; } });
  const up = e => { const h = held.get(e.pointerId); if (!h) return; held.delete(e.pointerId); end(h); };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up); root.addEventListener('lostpointercapture', up);
  for (const t of ['touchstart', 'touchmove']) root.addEventListener(t, e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); // no scrolling, no zoom, no long-press menu while he flies
  root.addEventListener('contextmenu', e => e.preventDefault());
  // the first finger on the picture of a machine that has a mouse too (a laptop with a touch screen) brings the controls
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !touch.on && document.body.classList.contains('flying')) set(true); }, true);
  addEventListener('blur', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
  // held upright there is no room to fly: the page says so (#turn, by its style sheet), and a game for one waits (touch.frame)
  const tall = () => innerHeight > innerWidth && innerWidth < 600; // a phone held upright; a tablet has room either way

  let label = '', shown = '';
  touch.frame = dt => { if (!touch.on) return; const s = o.state(), a = s.spec; if (!a) return;
    if (!s.halt && (Math.abs(stick.x) > DEAD || Math.abs(stick.y) > DEAD)) { const f = v => Math.abs(v) < DEAD ? 0 : Math.sign(v) * ((Math.abs(v) - DEAD) / (1 - DEAD)) ** 1.5; o.steer(f(stick.x) * RATE * dt, f(stick.y) * RATE * dt); }
    fill.style.height = `${Math.min(1, s.thr / 1.1) * 100}%`; thrEl.classList.toggle('wep', s.thr > 1.005);
    const l = a.rocket ? 'Rocket' : a.missiles ? 'Missile' : 'Drop'; if (l !== label) drop.textContent = label = l; /* the page's language is put on by i18n.js as the text changes */
    const is = { sight: !!a.sight, flares: !!a.flares, airbrake: !!a.airbrake, flaps: !a.noFlap, gear: !a.noGear && !a.fixedGear, wheels: !a.noGear && (s.ground || s.gear) }, sig = Object.values(is).join() + s.down;
    if (sig !== shown) { shown = sig; for (const b of root.querySelectorAll('[data-if]')) b.hidden = !is[b.dataset.if]; down.hidden = !s.down; }
    if (tall() && !s.halt) { letGo(); o.halt(); } };
  touch.stop = letGo; set(!!o.phone);
}
