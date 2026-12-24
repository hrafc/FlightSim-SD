"""Start the extracted Road Traffic build on a verified loopback server."""
import errno
import re
import hashlib
import http.client
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import shutil
import socket
import sys
import threading
import time
from urllib.parse import urlsplit
import webbrowser

BASE = Path(__file__).resolve().parent
VERSION = '1.18.0'
DEFAULT_PORT = 8000
PORTS = (DEFAULT_PORT, 18120, 18121, 18122, 18123)
TYPES = {'.mp3': 'audio/mpeg', '.js': 'text/javascript; charset=utf-8', '.html': 'text/html; charset=utf-8',
         '.css': 'text/css; charset=utf-8', '.json': 'application/json',
         '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg',
         '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream'}
# The server only exposes the game runtime, even when placed in a shared folder.
RUNTIME = {
    'aircraft.js': 0,
    'roads.js': 0,
    'assets/a37b.glb': 551624,
    'assets/motorpool.glb': 5818600,
    'gear.js': 0,
    'gear-parts.js': 0,
    'hangar.js': 0,
    'bay-floor.js': 0,
    'assets/airbase.webp': 64910,
    'assets/airport-regional.glb': 6642112,
    'assets/b2.glb': 17809932,
    'assets/carrier.webp': 87658,
    'assets/concorde.glb': 14844208,
    'assets/cover.webp': 196766,
    'assets/earth.jpg': 23348,
    'assets/mig29.glb': 3902220,
    'assets/typhoon.glb': 583172,
    'assets/f15ex.glb': 8562472,
    'assets/f35a.glb': 10741060,
    'assets/f14.glb': 10986372,
    'assets/f22.glb': 5877300,
    'assets/gripen.glb': 6210592,
    'assets/hawk.glb': 1534940,
    'assets/icon-192.png': 5120,
    'assets/icon-512.png': 14318,
    'assets/icon.svg': 387,
    'assets/meadow.jpg': 105168,
    'assets/rafale.glb': 24087120,
    'assets/region0.webp': 12866,
    'assets/region1.webp': 12738,
    'assets/region2.webp': 12890,
    'assets/region3.webp': 10666,
    'assets/region4.webp': 15426,
    'assets/region5.webp': 15794,
    'assets/relief.bin': 3557400,
    'assets/sr71.glb': 11080420,
    'assets/su27.glb': 1929544,
    'assets/su37.glb': 2161304,
    'assets/su57.glb': 8471328,
    'assets/town.glb': 2136772,
    'assets/treetops.webp': 57024,
    'assets/type-004.glb': 4568632,
    'assets/woodland.glb': 1403140,
    'audio.js': 0,
    'assets/menu-theme.mp3': 0,
    'impact.js': 0,
    'wreckage.js': 0,
    'assets/turbulence.webp': 105826,
    'cockpit.js': 0,
    'combat.js': 0,
    'departures.js': 0,
    'districts.js': 0,
    'effects.js': 0,
    'exhaust.js': 0,
    'game.js': 0,
    'index.html': 0,
    'islands.js': 0,
    'manifest.json': 0,
    'scenery.js': 0,
    'style.css': 0,
    'surfaces.js': 0,
    'sw.js': 0,
    'traffic.js': 0,
    'tvc.js': 0,
    'vendor/three.module.js': 1272972,
    'world.js': 0,
}


class Build:
    def __init__(self, base):
        self.base = base.resolve()
        if not (base / 'index.html').is_file():
            raise ValueError('Extract both launcher files next to the Road Traffic index.html.')
        self.page = (base / 'index.html').read_bytes()
        if ('CURRENT AIRFRAME / V' + VERSION).encode() not in self.page:
            raise ValueError('This is the wrong game folder. Open the extracted Road Traffic v1.18.0 folder.')
        digest = hashlib.sha256(self.page)
        for name, size in RUNTIME.items():
            f = base / name
            if not f.is_file() or f.stat().st_size == 0:
                raise ValueError('Missing game file: ' + name + '. Extract the complete ZIP first.')
            if size and f.stat().st_size != size:
                raise ValueError('Wrong or incomplete asset: ' + name + '. Re-extract the full ZIP.')
            if not size:
                digest.update(f.read_bytes())
        self.prefix = '/sky-local-' + VERSION + '-' + digest.hexdigest()[:14] + '/'
        self.path = self.prefix + 'index.html'
        # Distinguish two extracted copies without putting a Windows path in the URL.
        self.identity = hashlib.sha256((str(self.base) + self.prefix).encode()).hexdigest()


class Files(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def do_GET(self):
        self.send_game(True)

    def do_HEAD(self):
        self.send_game(False)

    def send_game(self, send_body):
        b = self.server.build
        path = urlsplit(self.path).path
        if path in ('/', '/index.html'):
            self.send_response(302)
            self.send_header('Location', b.path)
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            return
        if not path.startswith(b.prefix):
            self.send_error(404)
            return
        name = path[len(b.prefix):] or 'index.html'
        if name not in RUNTIME:
            self.send_error(404)
            return
        f = b.base / name
        try:
            stream = f.open('rb')
        except OSError:
            self.send_error(404)
            return
        with stream:
            size = os.fstat(stream.fileno()).st_size
            first, last = 0, size - 1
            media = f.suffix == '.mp3'
            requested = self.headers.get('Range', '') if media and send_body else ''
            match = re.fullmatch(r'bytes=(\d{0,16})-(\d{0,16})', requested)
            if match:
                start, end = match.groups()
                if start:
                    first = int(start)
                    if end:
                        last = min(last, int(end))
                else:
                    first = max(0, size - int(end or '0'))
                if first > last:
                    self.send_response(416)
                    self.send_header('Content-Range', 'bytes */%d' % size)
                    self.send_header('Content-Length', '0')
                    self.end_headers()
                    return
            self.send_response(206 if match else 200)
            if media:
                self.send_header('Accept-Ranges', 'bytes')
            if match:
                self.send_header('Content-Range', 'bytes %d-%d/%d' % (first, last, size))
            self.send_header('Content-Type', TYPES[f.suffix])
            self.send_header('Content-Length', str(last - first + 1))
            self.send_header('Cache-Control', 'no-store')
            self.send_header('X-Sky-Copy', b.identity)
            self.end_headers()
            if send_body:
                try:
                    if match:
                        stream.seek(first)
                        self.wfile.write(stream.read(last - first + 1))
                    else:
                        shutil.copyfileobj(stream, self.wfile, length=128 * 1024)
                except (ConnectionError, socket.timeout):
                    pass


class LocalServer(ThreadingHTTPServer):
    # Prevent a second Windows process from claiming a listener that is in use.
    allow_reuse_address = os.name != 'nt'
    allow_reuse_port = False

    def server_bind(self):
        if self.address_family == socket.AF_INET6:
            self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 1)
        if os.name == 'nt':
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        else:
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        # No DNS lookup or external interfaces are needed for this launcher.
        self.socket.bind(self.server_address)
        self.server_address = self.socket.getsockname()
        self.server_name, self.server_port = self.server_address[:2]


class LocalServer6(LocalServer):
    address_family = socket.AF_INET6


def matches(host, port, build):
    conn = http.client.HTTPConnection(host, port, timeout=1.2)
    try:
        conn.request('GET', build.path)
        r = conn.getresponse()
        return (r.status == 200 and r.getheader('X-Sky-Copy') == build.identity
                and r.read(len(build.page) + 1) == build.page)
    except (OSError, http.client.HTTPException):
        return False
    finally:
        conn.close()


def listeners():
    result = [('127.0.0.1', LocalServer)]
    if socket.has_ipv6:
        try:
            with socket.socket(socket.AF_INET6, socket.SOCK_STREAM) as check:
                check.bind(('::1', 0))
        except OSError as e:
            if e.errno not in (errno.EADDRNOTAVAIL, errno.EAFNOSUPPORT, errno.EPROTONOSUPPORT, 10049, 10047):
                raise
        else:
            result.append(('::1', LocalServer6))
    return result


def stop(servers):
    for server in servers:
        if getattr(server, 'running', False):
            server.shutdown()
        server.server_close()


def launch(build, ports=PORTS):
    hosts = listeners()
    for port in ports:
        servers = []
        try:
            for host, cls in hosts:
                srv = cls((host, port), Files)
                srv.build = build
                servers.append(srv)
        except OSError:
            stop(servers)
            if all(matches(h, port, build) for h, cls in hosts):
                return port, []  # Same extracted game is already running.
            print('Port %d is unavailable. Checking another port.' % port, flush=True)
            continue
        try:
            for srv in servers:
                threading.Thread(target=srv.serve_forever, daemon=True).start()
                srv.running = True
            if all(matches(h, port, build) for h, cls in hosts):
                return port, servers
        except BaseException:
            stop(servers)
            raise
        stop(servers)
    raise RuntimeError('No verified port available. Close older game servers and try again.')


def main():
    print('SKY DOMINANCE  /  ROAD TRAFFIC  /  V' + VERSION)
    print('Game folder:', BASE, flush=True)
    b = Build(BASE)
    port, servers = launch(b)
    try:
        address = 'http://localhost:%d%s' % (port, b.path)
        print('Verified game:', address, flush=True)
        if port != DEFAULT_PORT:
            print('Port 8000 is busy. This port has a separate browser save.')
            print('For your usual save, close older SKY DOMINANCE servers and run START-WINDOWS again.')
        if servers:
            print('Keep this window open while playing. Press Ctrl+C here to stop.', flush=True)
        else:
            print('Reopening your running copy.', flush=True)
        if '--no-browser' not in sys.argv:
            try:
                if os.name == 'nt':
                    os.startfile(address)
                else:
                    webbrowser.open(address)
            except OSError:
                print('Open the verified game address above in your browser.')
        if servers:
            while True:
                time.sleep(1)
    finally:
        stop(servers)


if __name__ == '__main__':
    try:
        main()
    except KeyboardInterrupt:
        pass
    except (OSError, ValueError, RuntimeError) as error:
        print('Could not launch:', error)
        sys.exit(1)
