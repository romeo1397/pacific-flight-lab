// The chart: land, ships and aircraft seen from above, north (-z) up. The game draws a small one in the corner of the screen
// that follows the player, and a large one that shows everything. Plain 2D canvas: nothing here touches the 3D scene.
const LAND = { x0: -6400, z0: -7600, size: 17600, n: 560 }; // the patch of sea that has land in it (m), and the width of its picture (px)
const FRIEND = '#a9d4ff', FOE = '#ffb07a', FOE_AIR = '#ff8a70', OWN = '#ffffff', INK = '#e9f1f2';
const SHIP = { carrier: [13, 4.2], battleship: [11, 3.6], cruiser: [9, 3], destroyer: [7, 2.4] }; // least length and width on the chart, px
let land = null;

// the picture of the land: colour by height, lit from the north-west. Called again once the islands have loaded
export function chartLand(ground, stacks = [], patch = null) { if (patch) Object.assign(LAND, patch); // patch: another map has its land elsewhere
  const { x0, z0, size, n } = LAND, c = document.createElement('canvas'), g = c.getContext('2d'), im = g.createImageData(n, n), d = size / n;
  c.width = c.height = n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = x0 + (i + .5) * d, z = z0 + (j + .5) * d, h = ground(x, z); if (h < .4) continue;
    const lit = Math.min(1.35, Math.max(.55, 1 + (h - ground(x - d, z - d)) / d * 1.1)), t = Math.min(h / 320, 1), p = (j * n + i) * 4;
    const col = h < 3.2 ? [214, 203, 160] : [96 + 62 * t, 128 - 14 * t, 84 + 12 * t]; // sand, then green going over to rock
    im.data[p] = Math.min(255, col[0] * lit); im.data[p + 1] = Math.min(255, col[1] * lit); im.data[p + 2] = Math.min(255, col[2] * lit); im.data[p + 3] = 255;
  }
  g.putImageData(im, 0, 0); g.fillStyle = '#6c6a5e';
  for (const s of stacks) { g.beginPath(); g.arc((s.x - x0) / d, (s.z - z0) / d, Math.max(1.1, Math.sqrt(s.r2) / 2.2 / d), 0, 7); g.fill(); } // sea stacks are smaller than a dot of the picture
  land = c; return c;
}
export const landBox = () => [LAND.x0, LAND.z0, LAND.x0 + LAND.size, LAND.z0 + LAND.size];

const arrow = (g, x, y, h, r) => { const s = Math.sin(h), c = Math.cos(h); g.beginPath(); g.moveTo(x + s * r * 1.5, y - c * r * 1.5); g.lineTo(x - s * r - c * r * .9, y + c * r - s * r * .9); g.lineTo(x - s * r * .4, y + c * r * .4); g.lineTo(x - s * r + c * r * .9, y + c * r + s * r * .9); g.closePath(); };
const hull = (g, x, y, h, l, w) => { const s = Math.sin(h), c = Math.cos(h), fx = s * l / 2, fy = -c * l / 2, rx = c * w / 2, ry = s * w / 2; g.beginPath(); g.moveTo(x + fx, y + fy); g.lineTo(x + fx * .45 + rx, y + fy * .45 + ry); g.lineTo(x - fx + rx, y - fy + ry); g.lineTo(x - fx - rx, y - fy - ry); g.lineTo(x + fx * .45 - rx, y + fy * .45 - ry); g.closePath(); };
const nice = m => { const p = 10 ** Math.floor(Math.log10(m)), f = m / p; return (f >= 5 ? 5 : f >= 2 ? 2 : 1) * p; };

// o: { x, y, size: the square on the screen (px). at: [x, z] of its middle, span: metres across. me, nation, units: aircraft, fleet: ships.
//      big: names, grid and scale. marks: [{ x, z, text, color }]. state(ship): a word about it, or nothing. seen(unit): is this enemy aircraft known? }
export function drawChart(g, o) {
  const { x, y, size, span, big } = o, k = size / span, cx = o.at[0], cz = o.at[1], X = wx => x + size / 2 + (wx - cx) * k, Z = wz => y + size / 2 + (wz - cz) * k;
  const inside = (px, py, m = 0) => px > x - m && px < x + size + m && py > y - m && py < y + size + m, edge = (px, py) => [Math.min(Math.max(px, x + 7), x + size - 7), Math.min(Math.max(py, y + 7), y + size - 7)];
  g.save(); g.shadowBlur = 0; g.shadowColor = 'transparent'; g.lineJoin = 'round';
  g.beginPath(); g.roundRect(x, y, size, size, big ? 10 : 8); g.fillStyle = big ? 'rgba(8,24,34,.86)' : 'rgba(8,24,34,.62)'; g.fill(); g.save(); g.clip();
  // grid: every 5 km on the large chart, rings of 2 km round the player on the small one
  g.lineWidth = 1; g.strokeStyle = 'rgba(190,220,230,.13)';
  if (big) { const step = nice(span / 7); g.beginPath(); for (let gx = Math.ceil((cx - span / 2) / step) * step; gx < cx + span / 2; gx += step) { g.moveTo(X(gx), y); g.lineTo(X(gx), y + size); } for (let gz = Math.ceil((cz - span / 2) / step) * step; gz < cz + span / 2; gz += step) { g.moveTo(x, Z(gz)); g.lineTo(x + size, Z(gz)); } g.stroke(); }
  else { const step = nice(span / 5); for (let r = step; r < span * .75; r += step) { g.beginPath(); g.arc(X(o.me.ac.pos.x), Z(o.me.ac.pos.z), r * k, 0, 7); g.stroke(); } }
  if (land) { g.imageSmoothingEnabled = true; g.globalAlpha = .92; g.drawImage(land, X(LAND.x0), Z(LAND.z0), LAND.size * k, LAND.size * k); g.globalAlpha = 1; }
  g.strokeStyle = '#f1ead2'; g.lineWidth = Math.max(1.5, 48 * k); g.beginPath(); g.moveTo(X(0), Z(-760)); g.lineTo(X(0), Z(760)); g.stroke(); // the airfield's runway
  g.font = `600 ${big ? 12 : 10}px "Avenir Next",sans-serif`; g.textBaseline = 'middle';
  const text = (t, px, py, col, align = 'left') => { g.textAlign = align; g.lineWidth = 3; g.strokeStyle = 'rgba(4,14,20,.8)'; g.strokeText(t, px, py); g.fillStyle = col; g.fillText(t, px, py); };
  if (big) text('Airfield', X(0) + 8, Z(0), INK);
  // ships
  const names = []; for (const s of o.fleet) { const px = X(s.pos.x), py = Z(s.pos.z), col = s.nation === o.nation ? FRIEND : FOE, [ml, mw] = SHIP[s.info.type] ?? SHIP.destroyer, far = !inside(px, py);
    if (far) { if (big || s.info.type !== 'carrier' || s.gone) continue; const [ex, ey] = edge(px, py); g.fillStyle = col; g.beginPath(); g.arc(ex, ey, 3, 0, 7); g.fill(); continue; } // a carrier off the small chart: a dot on its edge, the way to it
    if (s.gone) { g.strokeStyle = col; g.globalAlpha = .55; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px - 3, py - 3); g.lineTo(px + 3, py + 3); g.moveTo(px + 3, py - 3); g.lineTo(px - 3, py + 3); g.stroke(); g.globalAlpha = 1; continue; }
    const word = o.state?.(s); hull(g, px, py, s.head, Math.max(s.info.L * k, ml * (big ? 1 : .8)), Math.max(s.info.B * k, mw * (big ? 1 : .8))); g.fillStyle = col; g.fill();
    if (word) { g.strokeStyle = '#ff5a36'; g.lineWidth = 1.5; g.stroke(); }
    if (big && (s.info.type === 'carrier' || s.info.type === 'battleship' || s.ox === 0 && s.oz === 0)) names.push([s.ox === 0 && s.oz === 0 ? 0 : 1, s, px, py, col, word]); }
  // names: the guide of each group first, with the group's name under hers; another big ship only where there is room for her name
  const taken = []; for (const [, s, px, py, col, word] of names.sort((a, b) => a[0] - b[0])) { const guide = s.ox === 0 && s.oz === 0, t = `${s.info.name}${word ? '  ' + word : ''}`, box = [px + 6, py - 8, px + 14 + g.measureText(t).width, py + (guide && s.group ? 21 : 8)];
    if (taken.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue; taken.push(box); text(t, px + 10, py, col);
    if (guide && s.group) { g.font = '500 10px "Avenir Next",sans-serif'; g.globalAlpha = .75; text(s.group, px + 10, py + 13, col); g.globalAlpha = 1; g.font = '600 12px "Avenir Next",sans-serif'; } }
  for (const m of o.marks ?? []) { const px = X(m.x), py = Z(m.z); if (!inside(px, py)) continue; g.strokeStyle = m.color ?? INK; g.lineWidth = 1.5; g.beginPath(); g.arc(px, py, 6, 0, 7); g.stroke(); if (big && m.text) text(m.text, px + 10, py, m.color ?? INK); }
  // aircraft: the player's own last, on top
  for (const u of o.units) { if (u === o.me || u.dead || u.down || u.ac.crashed || u.ghost && (u.away || u.hidden)) continue; /* the other player, while he is not flying */ const own = u.ac.spec.nation === o.nation; if (!own && o.seen && !o.seen(u)) continue; const px = X(u.ac.pos.x), py = Z(u.ac.pos.z); if (!inside(px, py)) continue; const mate = own && u.ghost && !u.shade; arrow(g, px, py, Math.atan2(u.ac.fwd.x, -u.ac.fwd.z), mate ? big ? 6.5 : 5.5 : big ? 5 : 4.2); g.fillStyle = mate ? '#8dffa8' : own ? FRIEND : FOE_AIR; g.fill(); if (mate) { g.strokeStyle = '#0b1a24'; g.lineWidth = 1; g.stroke(); } } /* the other player on his side: as large as his own mark, and green */
  { const a = o.me.ac, [px, py] = edge(X(a.pos.x), Z(a.pos.z)), h = Math.atan2(a.fwd.x, -a.fwd.z); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.sin(h) * size, py - Math.cos(h) * size); g.stroke(); arrow(g, px, py, h, big ? 6.5 : 5.5); g.fillStyle = OWN; g.fill(); g.strokeStyle = 'rgba(4,14,20,.9)'; g.lineWidth = 1; g.stroke(); }
  g.restore(); g.strokeStyle = 'rgba(200,225,232,.4)'; g.lineWidth = 1; g.beginPath(); g.roundRect(x + .5, y + .5, size - 1, size - 1, big ? 10 : 8); g.stroke();
  // north, and how far a stretch of the chart is
  const bar = nice(span / 4), bx = x + 12, by = y + size - 12; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(bx, by - 4); g.lineTo(bx, by); g.lineTo(bx + bar * k, by); g.lineTo(bx + bar * k, by - 4); g.stroke(); text(`${bar / 1000} km`, bx + bar * k + 6, by - 3, INK); text('N', x + size - 14, y + 14, INK, 'center');
  if (big) text('M: close the chart', x + size - 12, y + size - 14, 'rgba(233,241,242,.7)', 'right');
  g.restore();
}
