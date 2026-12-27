#!/usr/bin/env python3
# The game on this machine only:       python3 tools/serve.py [port]         then open http://localhost:8950
# For a second player on your network:  python3 tools/serve.py --lan [port]   he opens the address it prints
#
# Unlike `python3 -m http.server` it tells the browser to keep no copy of any file. The files change while the game is being
# worked on, and a browser that mixes an old main.js with a new aircraft.js plays a game that never existed.
#
# --lan lets other machines on the same network or VPN load the game from here (this folder, read only) and gives the two
# players a table to leave their connection codes on (/room), so that nobody has to copy and paste them: one presses
# "Host a duel", the other "Join a duel". The game itself still runs directly between the two browsers. Nothing leaves
# your network, and without --lan nothing but this machine can reach the server at all.
#
# --rooms gives this server the rooms the game's site on the internet has (functions/api): /api/net and /api/room.
# It is there to try that way of connecting on one machine. --root=dist serves the folder tools/web.py makes instead of this one.
import functools, http.server, json, os, re, secrets, socket, subprocess, sys, time

LAN = '--lan' in sys.argv
ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
PORT = int(ARGS[0]) if ARGS else 8950
ROOMS_ON = '--rooms' in sys.argv
STUN = '--stun' in sys.argv  # with --rooms: name the site's STUN servers too, so the menu's line about this network can be tried at home (it asks those servers)
ROOT = next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--root=')), '')
SHOTS = next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--shots=')), '')  # a folder: the page may save pictures of its canvas there (POST /shot/name.jpg), for the README and the like
ROOM = {'n': 0, 'offer': None, 'answer': None, 't': 0.0}  # one table: the host's code, the answer to it, when it was laid
ROOMS = {}  # --rooms: name -> {'key', 'offer', 'answer', 't'}
LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
CODE = r'[A-Za-z0-9_-]{1,12000}'
KEEP = 900  # seconds a waiting code stays on the table


def addresses():
    """This machine's addresses on the networks it is part of (IPv4, not loopback), the default route's first."""
    found = []
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(('10.255.255.255', 1))  # nothing is sent: this only asks which address would be used
        found.append(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    for cmd in (['ifconfig'], ['ip', '-4', 'addr']):
        try:
            out = subprocess.run(cmd, capture_output=True, text=True, timeout=3).stdout
        except (OSError, subprocess.SubprocessError):
            continue
        found += re.findall(r'inet (?:addr:)?(\d+\.\d+\.\d+\.\d+)', out)
    seen = []
    for a in found:
        if not a.startswith(('127.', '169.254.', '0.')) and a not in seen:
            seen.append(a)
    seen.sort(key=lambda a: not a.startswith('192.168.'))  # the home network first: that is where the other player most likely is
    return seen[:4]


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *args):
        pass

    def say(self, o, code=200):
        body = json.dumps(o).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def api(self, method):
        """The rooms of functions/api/[[path]].js, with the same answers."""
        parts = self.path.split('?')[0].strip('/').split('/')[1:]
        if parts == ['net'] and method == 'GET':
            return self.say({'rooms': True, 'you': self.client_address[0], 'ice': [{'urls': ['stun:stun.cloudflare.com:3478', 'stun:stun.miwifi.com:3478', 'stun:stun.chat.bilibili.com:3478']}] if STUN else []})
        if not parts or parts[0] != 'room' or len(parts) > 2:
            return self.say({'error': 'not found'}, 404)
        now = time.time()
        o = {}
        if method in ('POST', 'PUT'):
            try:
                size = int(self.headers.get('Content-Length', '0'))
                if not 0 < size <= 16384:
                    raise ValueError('size')
                o = json.loads(self.rfile.read(size))
                if not isinstance(o, dict):
                    raise ValueError('body')
            except ValueError:
                return self.say({'error': 'bad request'}, 400)
        good = lambda c: isinstance(c, str) and re.fullmatch(CODE, c)
        if len(parts) == 1:
            if method != 'POST':
                return self.say({'error': 'method'}, 405)
            if not good(o.get('offer')):
                return self.say({'error': 'bad request'}, 400)
            for k in [k for k, r in ROOMS.items() if now - r['t'] > KEEP]:
                del ROOMS[k]
            name = ''.join(secrets.choice(LETTERS) for _ in range(6))
            key = ''.join(secrets.choice(LETTERS) for _ in range(24))
            ROOMS[name] = {'key': key, 'offer': o['offer'], 'answer': None, 't': now}
            return self.say({'id': name, 'key': key})
        name = parts[1].upper()
        if method == 'PUT':  # the host opens his room again under the same name, with a new code
            key = self.headers.get('X-Room-Key') or ''
            if not re.fullmatch('[A-HJ-NP-Z2-9]{24}', key) or not re.fullmatch('[A-HJ-NP-Z2-9]{6}', name) or not good(o.get('offer')):
                return self.say({'error': 'bad request'}, 400)
            old = ROOMS.get(name)
            if old and now - old['t'] <= KEEP and old['key'] != key:
                return self.say({'error': 'not yours'}, 403)
            ROOMS[name] = {'key': key, 'offer': o['offer'], 'answer': None, 't': now}
            return self.say({'ok': True})
        room = ROOMS.get(name)
        if not room or now - room['t'] > KEEP:
            return self.say({'error': 'no such room'}, 404)
        mine = self.headers.get('X-Room-Key') == room['key']
        if method == 'GET':
            if mine:
                return self.say({'answer': room['answer']})
            return self.say({'error': 'taken'}, 409) if room['answer'] else self.say({'offer': room['offer']})
        if method == 'POST':
            if not good(o.get('answer')):
                return self.say({'error': 'bad request'}, 400)
            if room['answer']:
                return self.say({'error': 'taken'}, 409)
            room['answer'] = o['answer']
            return self.say({'ok': True})
        if method == 'DELETE':
            if not mine:
                return self.say({'error': 'not yours'}, 403)
            del ROOMS[name]
            return self.say({'ok': True})
        return self.say({'error': 'method'}, 405)

    def do_DELETE(self):
        if ROOMS_ON and self.path.startswith('/api/'):
            return self.api('DELETE')
        return self.say({'error': 'not found'}, 404)

    def do_PUT(self):
        if ROOMS_ON and self.path.startswith('/api/'):
            return self.api('PUT')
        return self.say({'error': 'not found'}, 404)

    def do_GET(self):
        path = self.path.split('?')[0]
        if path.startswith('/api/'):
            return self.api('GET') if ROOMS_ON else self.say({'error': 'not found'}, 404)
        if path == '/lan':  # who the browser is as seen from here, and whether there is a table
            return self.say({'you': self.client_address[0], 'here': addresses(), 'port': PORT, 'room': LAN})
        if path == '/room':
            if not LAN:
                return self.say({'error': 'no room'}, 404)
            if ROOM['offer'] and time.time() - ROOM['t'] > KEEP:
                ROOM['offer'] = ROOM['answer'] = None
            return self.say({'n': ROOM['n'], 'offer': ROOM['offer'], 'answer': ROOM['answer']})
        return super().do_GET()

    def do_POST(self):
        if ROOMS_ON and self.path.startswith('/api/'):
            return self.api('POST')
        shot = re.fullmatch(r'/shot/([a-z0-9-]{1,40}\.(?:jpg|png))', self.path.split('?')[0]) if SHOTS else None
        if shot:  # this machine only (the server listens on nothing else without --lan), a plain name, a picture's size
            size = int(self.headers.get('Content-Length', '0') or 0)
            if LAN or not 0 < size <= 12 * 1024 * 1024:
                return self.say({'error': 'bad request'}, 400)
            os.makedirs(SHOTS, exist_ok=True)
            with open(os.path.join(SHOTS, shot.group(1)), 'wb') as f:
                f.write(self.rfile.read(size))
            return self.say({'ok': True, 'bytes': size})
        if self.path.split('?')[0] != '/room' or not LAN:
            return self.say({'error': 'no room'}, 404)
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= 16384:
                raise ValueError('size')
            o = json.loads(self.rfile.read(size))
            kind, code = o['kind'], o.get('code')
            if code is not None and not (isinstance(code, str) and re.fullmatch(r'[A-Za-z0-9_-]{1,12000}', code)):
                raise ValueError('code')
        except (ValueError, KeyError, TypeError):
            return self.say({'error': 'bad request'}, 400)
        if kind == 'offer' and code:  # a new host: whatever lay there is cleared
            ROOM.update(n=ROOM['n'] + 1, offer=code, answer=None, t=time.time())
        elif kind == 'answer' and code and o.get('n') == ROOM['n'] and ROOM['offer'] and not ROOM['answer']:
            ROOM['answer'] = code
        elif kind == 'clear' and o.get('n') == ROOM['n']:
            ROOM['offer'] = ROOM['answer'] = None
        else:
            return self.say({'error': 'too late', 'n': ROOM['n']}, 409)
        return self.say({'n': ROOM['n']})


root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', ROOT)
print(f'Pacific Flight Lab: http://localhost:{PORT}', flush=True)
if LAN:
    for a in addresses():
        print(f'  for the other player: http://{a}:{PORT}', flush=True)
    print('  Anyone on your network can load the game from this machine while this runs. Ctrl+C stops it.', flush=True)
http.server.ThreadingHTTPServer(('0.0.0.0' if LAN else '127.0.0.1', PORT), functools.partial(Handler, directory=root)).serve_forever()
