"""Run with python -B tests/launcher_audio.py from an extracted copy."""
import http.client
from pathlib import Path
import sys
import threading
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import sky_launcher as launcher


class LaunchAudioTest(unittest.TestCase):
    def test_audio(self):
        build = launcher.Build(launcher.BASE)
        mp3 = (launcher.BASE / 'assets' / 'menu-theme.mp3').read_bytes()
        path = build.prefix + 'assets/menu-theme.mp3'
        self.assertGreater(len(mp3), 1000)
        with launcher.LocalServer(('127.0.0.1', 0), launcher.Files) as server:
            server.build = build
            threading.Thread(target=server.serve_forever, daemon=True).start()
            try:
                def check(target, code, payload, byte_range=None, method='GET'):
                    conn = http.client.HTTPConnection('127.0.0.1', server.server_port, timeout=6)
                    try:
                        headers = {'Range': byte_range} if byte_range else {}
                        conn.request(method, target, headers=headers)
                        r = conn.getresponse()
                        self.assertEqual(r.status, code)
                        if code == 404:
                            return
                        if code != 416:
                            self.assertEqual(r.getheader('Content-Type'), 'audio/mpeg')
                            self.assertEqual(r.getheader('Accept-Ranges'), 'bytes')
                        self.assertEqual(int(r.getheader('Content-Length')), len(payload))
                        self.assertEqual(r.read(), payload if method != 'HEAD' else b'')
                        if byte_range:
                            self.assertTrue(r.getheader('Content-Range').endswith('/' + str(len(mp3))))
                    finally:
                        conn.close()

                check(path, 200, mp3)
                check(path, 200, mp3, method='HEAD')
                check(path, 206, mp3[256:1024], 'bytes=256-1023')
                check(path, 206, mp3[-512:], 'bytes=-512')
                check(path, 206, mp3[400:], 'bytes=400-')
                check(path, 416, b'', 'bytes=%d-' % len(mp3))
                check(build.prefix + 'unknown.mp3', 404, b'')
            finally:
                server.shutdown()


if __name__ == '__main__':
    unittest.main()
