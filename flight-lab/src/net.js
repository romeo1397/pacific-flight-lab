// Two players, each flying on his own machine, joined directly: WebRTC data channels, peer to peer, over UDP.
// There is no server of ours. To find each other the two exchange one code each way by any means they like (chat, mail):
// the host makes a code, the other answers with his, the host pastes that in. On one network, or over a VPN, nothing else is asked.
// Across the internet each machine has to learn its public address from a STUN server: only when the player switches that on.
// When two machines on one network or VPN still do not find each other, each player types his own address there (see `address`);
// the game's own server (tools/serve.py) tells the page that address, so with it nobody has to type. Started with --lan the server also
// keeps a table (`Room`) the two leave their codes on: one presses Host, the other Join, and nothing is copied by hand.
// On the game's site on the internet the same is done with rooms (`Lobby`): the host gets a link, the other player opens it.
// Two channels: 'ev' is reliable and ordered (events as JSON: a hit, a kill, hello), 'st' is neither (the newest state wins, an old one is thrown away).
export const STUN = ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'];
const now = () => performance.now();
export const pack = async o => { const raw = new TextEncoder().encode(JSON.stringify(o)); let bytes = raw; if (typeof CompressionStream !== 'undefined') bytes = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  let s = ''; for (const b of bytes) s += String.fromCharCode(b); return (bytes === raw ? 'J' : 'Z') + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const open = async code => { code = code.trim().replace(/\s+/g, ''); const kind = code[0], bin = atob(code.slice(1).replace(/-/g, '+').replace(/_/g, '/')), bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  if (kind === 'J') return JSON.parse(new TextDecoder().decode(bytes)); if (kind !== 'Z') throw new Error('This is not a connection code'); return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()); };
export const GLOBAL6 = /^[23][0-9a-f]{3}:/i; // an IPv6 address the whole internet can reach (2000::/3)
const PING = 1, PONG = 2, STATE = 3, AIR = 4, HIDDEN = / [0-9a-f-]{20,}\.local /i; // HIDDEN: the made-up name a browser puts where this machine's address would be
export const unpack = async code => { try { const o = await open(code); if (typeof o?.s !== 'string') throw 0; return o; } catch { throw new Error('This is not a connection code, or part of it is missing'); } };
export const named = (sdp, address, beside) => !address.length && !beside ? sdp : sdp.split('\r\n').flatMap(l => !HIDDEN.test(l) ? [l] : [...(address.length ? address.map(a => l.replace(HIDDEN, ` ${a} `)) : [l]), ...(beside ? [l.replace(HIDDEN, ` ${beside} `)] : [])]).join('\r\n'); // the code's lines, with real addresses where the browser wrote made-up names
export class Link {
  // on: { open(), close(why), event(type, data), state(DataView, offset in bytes), air(DataView, offset) }
  // address: this machine's address on the network or VPN the two share. Browsers hide it behind a made-up .local name, which the other machine
  // can often not look up (another system, a VPN); given here, it is put back into the code. Several (a LAN and a VPN, say) may be given:
  // each is offered, and the one the other machine can reach is the one that connects.
  // ice: the servers to ask, when the game's site names them (Lobby); otherwise `stun` says whether the two above are asked
  // beside: this machine's IPv6 address, as the game's site saw it (Lobby.you): offered beside the made-up names, which stay, since on one network they are the shortest way
  constructor({ stun = false, ice = null, address = '', beside = '', on = {} } = {}) { this.on = on; this.beside = GLOBAL6.test(beside) ? beside : ''; this.address = (Array.isArray(address) ? address : String(address).split(/[\s,]+/)).map(a => a.trim()).filter(a => /^[0-9a-f.:]+$/i.test(a)).slice(0, 4); this.pc = new RTCPeerConnection({ iceServers: ice?.length ? ice : stun ? [{ urls: STUN }] : [] }); this.ev = this.st = null; this.open = false; this.host = false; this.rtt = 0; this.six = false; this.best = 1e9; this.offset = 0; this.lastIn = 0; this.timer = null;
    // 'disconnected' is often a gap of a few seconds that mends itself (a burst of lost packets, a network that changes): only one that lasts ends the game
    this.pc.onconnectionstatechange = () => { const s = this.pc.connectionState; clearTimeout(this.gap); if (s === 'failed' || s === 'closed') this.drop(s === 'failed' && !this.open ? 'The two machines could not reach each other' : 'Connection lost'); else if (s === 'disconnected') this.gap = setTimeout(() => this.drop('Connection lost'), 10000); };
    this.pc.ondatachannel = e => this.wire(e.channel); }
  wire(ch) { ch.binaryType = 'arraybuffer'; if (ch.label === 'ev') { this.ev = ch; ch.onmessage = e => { this.lastIn = now(); const m = JSON.parse(e.data); this.on.event?.(m[0], m[1]); }; } else { this.st = ch; ch.onmessage = e => this.got(e.data); }
    ch.onopen = () => { if (this.ev?.readyState === 'open' && this.st?.readyState === 'open' && !this.open) { this.open = true; this.lastIn = now(); this.timer = setInterval(() => this.beat(), 500); this.beat(); this.on.open?.(); } }; ch.onclose = () => this.drop('The other player left'); }
  // all of this machine's addresses have to be in the code: wait until they are found (a few seconds at most)
  async sdp() { const pc = this.pc; if (pc.iceGatheringState !== 'complete') await new Promise(done => { const t = setTimeout(done, 4000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); } }); }); return pack({ t: pc.localDescription.type, s: named(pc.localDescription.sdp, this.address, this.beside) }); }
  async offer() { this.host = true; this.wire(this.pc.createDataChannel('ev')); this.wire(this.pc.createDataChannel('st', { ordered: false, maxRetransmits: 0 })); await this.pc.setLocalDescription(await this.pc.createOffer()); return this.sdp(); } // the host's code
  async answer(code) { const o = await unpack(code); if (o.t !== 'offer') throw new Error('This is not a host\'s code'); await this.pc.setRemoteDescription({ type: 'offer', sdp: o.s }); await this.pc.setLocalDescription(await this.pc.createAnswer()); return this.sdp(); } // the other player's code, made from the host's
  async accept(code) { const o = await unpack(code); if (o.t !== 'answer') throw new Error('This is not an answer to your code'); await this.pc.setRemoteDescription({ type: 'answer', sdp: o.s }); } // the host takes the answer
  send(type, data) { if (this.open && this.ev.readyState === 'open') this.ev.send(JSON.stringify([type, data])); }
  // the state of this player's aircraft: buf is an ArrayBuffer whose first byte is left free for the kind of packet
  state(buf) { if (this.open && this.st.readyState === 'open' && this.st.bufferedAmount < 16384) { new DataView(buf).setUint8(0, STATE); this.st.send(buf); } }
  // the other aircraft the host flies (the AI): the same channel, another kind
  air(buf) { if (this.open && this.st.readyState === 'open' && this.st.bufferedAmount < 16384) { new DataView(buf).setUint8(0, AIR); this.st.send(buf); } }
  // Which way the packets go: 'direct' between the two machines, or 'relay' through a TURN server ('' while unknown). Read from the pair of addresses the connection chose.
  async route() { try { const st = await this.pc.getStats(); let pair = null; st.forEach(r => { if (r.type === 'transport' && r.selectedCandidatePairId) pair = st.get(r.selectedCandidatePairId); }); if (!pair) st.forEach(r => { if (r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded') pair ??= r; }); const a = st.get(pair?.localCandidateId), b = st.get(pair?.remoteCandidateId), k = !a ? '' : a.candidateType === 'relay' && a.relayProtocol && a.relayProtocol !== 'udp' ? 'slow' : a.candidateType === 'relay' || b?.candidateType === 'relay' ? 'relay' : 'direct'; this.six = k === 'direct' && [a.address, b?.address].some(x => typeof x === 'string' && x.includes(':')); return k; } catch { return ''; } } /* 'slow': this machine reaches the relay over TCP. six: the direct way is over IPv6 */
  beat() { if (!this.open) return; if (now() - this.lastIn > 15000) return this.drop('Connection lost'); const b = new ArrayBuffer(9), v = new DataView(b); v.setUint8(0, PING); v.setFloat64(1, now()); if (this.st.readyState === 'open') this.st.send(b); }
  got(buf) { const v = new DataView(buf), k = v.getUint8(0); this.lastIn = now();
    if (k === PING) { const b = new ArrayBuffer(17), o = new DataView(b); o.setUint8(0, PONG); o.setFloat64(1, v.getFloat64(1)); o.setFloat64(9, now()); if (this.st.readyState === 'open') this.st.send(b); }
    else if (k === PONG) { const rtt = now() - v.getFloat64(1); this.rtt += (rtt - this.rtt) * (this.rtt ? .2 : 1); if (rtt <= this.best * 1.15) { this.best = Math.min(this.best, rtt); this.offset = v.getFloat64(9) + rtt / 2 - now(); } } // his clock minus ours, from the quickest answers
    else if (k === STATE) this.on.state?.(v, 1); else if (k === AIR) this.on.air?.(v, 1); }
  get theirNow() { return now() + this.offset; } // what his clock shows at this moment
  drop(why) { if (this.closed) return; this.closed = true; this.open = false; clearInterval(this.timer); clearTimeout(this.gap); try { this.pc.close(); } catch { /* already closed */ } this.on.close?.(why); }
  close() { this.send('bye'); this.drop('You left'); }
}
// Where a remote aircraft is now, from the states that came in: a little in the past, between two of them; ahead of the newest only for a moment.
export class Track {
  constructor(delay = 90) { this.delay = delay; this.list = []; }
  push(s) { const l = this.list; if (l.length && s.t <= l[l.length - 1].t) return; l.push(s); if (l.length > 30) l.shift(); }
  // t: his clock, in ms. Returns [older, newer, part of the way between them], or [newest, null, seconds past it]
  at(t) { const l = this.list; t -= this.delay; if (!l.length) return null; for (let i = l.length - 1; i > 0; i--) if (l[i - 1].t <= t && t <= l[i].t) return [l[i - 1], l[i], (t - l[i - 1].t) / Math.max(l[i].t - l[i - 1].t, 1e-3)]; const n = l[l.length - 1]; return t > n.t ? [n, null, Math.min((t - n.t) / 1000, .3)] : [l[0], null, 0]; }
  get age() { const l = this.list; return l.length ? l[l.length - 1].t : -1e9; }
}
// The table on the game's own server (tools/serve.py --lan) where two players on one network leave their codes for each other.
// find() asks the server who we are; without such a server it answers null and the game falls back to copying codes by hand.
const local = a => !a || a === '::1' || a.startsWith('127.') || a === 'localhost';
const gone = () => Object.assign(new Error('The wait was given up'), { left: true }); // what a wait ends with when the player went on to something else: no message for anyone
export class Room {
  static async find(base = '') { try { const r = await fetch(`${base}/lan`, { cache: 'no-store' }); if (!r.ok) return null; const o = await r.json(); if (typeof o?.you !== 'string') return null; return new Room(base, o); } catch { return null; } }
  constructor(base, o) { this.base = base; this.open = !!o.room; this.here = (o.here ?? []).filter(a => typeof a === 'string'); this.port = o.port; this.n = 0; this.stop = null;
    this.address = local(o.you) ? this.here : [o.you]; } // on the server's own machine: its addresses; on another: the one it reached the server from
  get url() { return this.here.map(a => `http://${a}:${this.port}`).join(' or '); } // what the other player opens: one address for each network this machine is on
  async ask(body) { const r = await fetch(`${this.base}/room`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' }); const o = await r.json().catch(() => ({})); if (!r.ok) throw new Error(o.error === 'too late' ? 'Someone else answered first, or the host started again' : 'The table on the server did not answer'); return o; }
  // every second until `done(table)` says it has what it came for (returns something truthy), or leave() is called, or `limit` seconds have passed
  wait(done, limit = 900) { this.leave(); let on = true; this.stop = () => { on = false; }; return new Promise((yes, no) => { const t0 = Date.now(), look = async () => { if (!on) return no(gone()); try { const got = await done(await this.ask()); if (got) return yes(got); } catch (e) { if (e.left) return no(e); /* the server was busy: try again */ } if (Date.now() - t0 > limit * 1000) return no(new Error('Nobody came')); setTimeout(look, 1000); }; look(); }); }
  async host(code) { this.n = (await this.ask({ kind: 'offer', code })).n; return this.wait(t => t.n !== this.n ? Promise.reject(gone()) : t.answer); } // lays the host's code down; the answer when it comes
  guest() { return this.wait(t => t.offer && !t.answer ? (this.n = t.n, t.offer) : null); } // the host's code, as soon as one lies there unanswered
  answer(code) { return this.ask({ kind: 'answer', code, n: this.n }); }
  leave(clear = false) { this.stop?.(); this.stop = null; if (clear && this.n) this.ask({ kind: 'clear', n: this.n }).catch(() => { }); }
}
// The rooms of the game's site on the internet (functions/api, or tools/serve.py --rooms to try it at home). The host's code is left there under a short name;
// the link with that name goes to the other player by any means; his page reads the code and leaves its answer. find() answers null where there are no rooms.
// Does the relay work over UDP from this machine? Two connections on this page, both forced through the relay with the servers given, send each other one message.
// Through some VPNs the checks pass and the handshake then never ends: only a message that came back counts.
export function relayWorks(ice, ms = 6000) { if (typeof RTCPeerConnection === 'undefined') return Promise.resolve(false); let a, b; try { a = new RTCPeerConnection({ iceServers: ice, iceTransportPolicy: 'relay' }); b = new RTCPeerConnection({ iceServers: ice, iceTransportPolicy: 'relay' }); } catch { a?.close(); return Promise.resolve(false); }
  return new Promise(done => { const end = ok => { clearTimeout(t); a.close(); b.close(); done(ok); }, t = setTimeout(() => end(false), ms); a.onicecandidate = e => { if (e.candidate) b.addIceCandidate(e.candidate).catch(() => { }); }; b.onicecandidate = e => { if (e.candidate) a.addIceCandidate(e.candidate).catch(() => { }); };
    const ch = a.createDataChannel('probe'); ch.onopen = () => ch.send('1'); ch.onmessage = () => end(true); b.ondatachannel = e => { e.channel.onmessage = m => e.channel.send(m.data); };
    (async () => { await a.setLocalDescription(await a.createOffer()); await b.setRemoteDescription(a.localDescription); await b.setLocalDescription(await b.createAnswer()); await a.setRemoteDescription(b.localDescription); })().catch(() => end(false)); }); }
// What kind of network this machine is on, read from the addresses a throwaway connection finds with the STUN servers given.
// v6: it has an address any machine can reach (2000::/3): two such machines are joined directly, with no router to get through.
// v4: 'many' = the router showed another public port to each server (a strict router, or an address the operator shares out): direct over IPv4 seldom works;
// 'one' = a public address came back and nothing showed it to change (with a single answer there is no telling); '' = none came back.
export function kindOf(lines) { let v6 = false; const ports = new Map(); for (const l of lines) { const m = /candidate:\S+ \d+ (\S+) \d+ (\S+) (\d+) typ (\S+)/i.exec(l); if (!m || m[1].toLowerCase() !== 'udp') continue; const a = m[2];
    if (a.includes(':')) { if (GLOBAL6.test(a)) v6 = true; } else if (m[4] === 'srflx') { if (!ports.has(a)) ports.set(a, new Set()); ports.get(a).add(m[3]); } } const n = [...ports.values()]; return { v6, v4: !n.length ? '' : n.some(s => s.size > 1) ? 'many' : 'one' }; }
export function survey(ice, ms = 3500) { const none = { v6: false, v4: '' }; if (typeof RTCPeerConnection === 'undefined') return Promise.resolve(none); let pc; try { pc = new RTCPeerConnection({ iceServers: ice }); } catch { return Promise.resolve(none); }
  return new Promise(done => { const lines = []; let over = false; const end = () => { if (over) return; over = true; clearTimeout(t); try { pc.close(); } catch { /* closed already */ } done(kindOf(lines)); }, t = setTimeout(end, ms);
    pc.onicecandidate = e => { if (e.candidate) lines.push(e.candidate.candidate); else end(); }; pc.createDataChannel('x'); pc.createOffer().then(o => pc.setLocalDescription(o)).catch(end); }); }
export class Lobby {
  static async find(base = '') { try { const r = await fetch(`${base}/api/net`, { cache: 'no-store' }); if (!r.ok) return null; const o = await r.json(); return o?.rooms ? new Lobby(base, o) : null; } catch { return null; } }
  static id(text) { const s = String(text ?? '').trim(), m = /[?&]room=([A-Za-z0-9]{6})(?![A-Za-z0-9])/.exec(s) ?? /^([A-Za-z0-9]{6})$/.exec(s); return m ? m[1].toUpperCase() : ''; } // the room's name: out of a link, or typed by itself
  // ready: settled once this machine knows whether the relay works over UDP from here (six seconds at most); until then, and if it does not, the relay is used over TCP only
  // you: this machine's IPv6 address as the site saw it, when the page came over IPv6. A browser hides its own addresses behind made-up names, and a STUN server that would
  // tell them may not be reachable over IPv6: given to Link as `address`, it goes into the code, and two machines that both have IPv6 are joined directly. net: see survey
  constructor(base, o) { this.base = base; this.ice = Array.isArray(o.ice) ? o.ice : []; this.id = this.key = ''; this.stop = null; const udp = Array.isArray(o.udp) ? o.udp.filter(u => typeof u === 'string') : [], relay = this.ice.find(s => s?.username); this.udp = null; this.you = typeof o.you === 'string' && GLOBAL6.test(o.you) ? o.you : ''; this.net = null; const stun = this.ice.filter(s => s && !s.username);
    const look = stun.length ? survey(stun).then(n => { this.net = { v6: n.v6 || !!this.you, v4: n.v4 }; }, () => { }) : Promise.resolve();
    this.ready = Promise.all([look, relay && udp.length ? relayWorks([{ ...relay, urls: udp }]).then(ok => { this.udp = ok; if (ok) this.ice = this.ice.map(s => s === relay ? { ...s, urls: [...udp, ...s.urls] } : s); }, () => { }) : 0]).then(() => { }); }
  async ask(id, { method = 'GET', body, key } = {}) { let r; const headers = {}; if (body) headers['Content-Type'] = 'application/json'; if (key) headers['X-Room-Key'] = key;
    try { r = await fetch(`${this.base}/api/room${id ? '/' + id : ''}`, { method, headers, cache: 'no-store', body: body ? JSON.stringify(body) : undefined }); } catch { throw new Error('The game\'s site did not answer'); }
    const o = await r.json().catch(() => ({})); if (r.ok) return o; throw Object.assign(new Error(r.status === 404 ? 'This room is no longer open: ask the host for a new link' : r.status === 409 ? 'Someone else has already joined this room' : 'The game\'s site did not answer'), { status: r.status }); }
  url(id = this.id) { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('room', id); return u.href; } // what the host sends
  async host(code) { this.leave(true); const o = await this.ask('', { method: 'POST', body: { offer: code } }); this.id = o.id; this.key = o.key; return o.id; } // opens a room for the host's code
  // the answer, when it comes: asked for every second at first, then less often; ends when leave() is called or the room has run out
  answered() { this.stop?.(); let on = true, n = 0; this.stop = () => { on = false; }; const id = this.id, key = this.key; return new Promise((yes, no) => { const look = async () => { if (!on) return no(gone());
    try { const o = await this.ask(id, { key }); if (!on) return no(gone()); if (o.answer) return yes(o.answer); } catch (e) { if (e.status === 404) return no(new Error('Nobody came')); /* the site was busy: try again */ } setTimeout(look, Math.min(1000 + 25 * n++, 3000)); }; look(); }); }
  async offer(id) { return (await this.ask(id)).offer; } // the host's code, for the player who opened the link
  // A room keeps its name for as long as the two play. When the link is lost (a page loaded again by mistake, a line that dropped) the host lays a new code under the same name
  // and the other player's page, which asks for it every second and a half, answers it: the two are joined again and nobody sends a link.
  async reopen(id, key, code) { this.stop?.(); this.stop = null; this.id = id; this.key = key; await this.ask(id, { method: 'PUT', body: { offer: code }, key }); }
  again(id, limit = 300) { this.stop?.(); let on = true; this.stop = () => { on = false; }; return new Promise((yes, no) => { const t0 = Date.now(), look = async () => { if (!on) return no(gone());
    try { const o = await this.ask(id); if (!on) return no(gone()); if (o.offer) return yes(o.offer); } catch { /* answered already, or run out: the host has not laid his new code down yet */ } if (Date.now() - t0 > limit * 1000) return no(new Error('The host did not come back')); setTimeout(look, 1500); }; look(); }); }
  answer(id, code) { return this.ask(id, { method: 'POST', body: { answer: code } }); }
  leave(clear = false) { this.stop?.(); this.stop = null; if (clear && this.id) { this.ask(this.id, { method: 'DELETE', key: this.key }).catch(() => { }); this.id = this.key = ''; } }
}
