#!/usr/bin/env python3
"""Relais de la boîte noire pour Raspberry Pi.

- Sert la page de la boîte en HTTPS (le casque exige HTTPS pour la VR).
- Surveille le dépôt GitHub chaque seconde (git ls-remote, très léger) et récupère
  les changements dès qu'il y en a.
- Prévient le casque instantanément par /events (Server-Sent Events), sans attendre
  une relecture.

Python 3 standard uniquement. Lancé par le service installé par installer.sh.
"""
import json
import os
import ssl
import subprocess
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

REPO_DIR = os.path.abspath(os.environ.get('BOITE_DIR', os.path.join(os.path.dirname(__file__), '..')))
PORT = int(os.environ.get('BOITE_PORT', '8443'))
CERT = os.environ.get('BOITE_CERT', os.path.join(REPO_DIR, 'pi', 'cert.pem'))
KEY = os.environ.get('BOITE_KEY', os.path.join(REPO_DIR, 'pi', 'key.pem'))
INTERVAL = float(os.environ.get('BOITE_INTERVAL', '1'))

state_lock = threading.Condition()
state = {'text': '', 'version': 0}


def git(*args):
    return subprocess.run(['git', '-C', REPO_DIR, *args], capture_output=True, text=True, timeout=30)


def read_state():
    try:
        with open(os.path.join(REPO_DIR, 'state.json'), encoding='utf-8') as f:
            text = f.read()
        json.loads(text)
        return text
    except (OSError, ValueError):
        return None


def publish(text):
    with state_lock:
        if text and text != state['text']:
            state['text'] = text
            state['version'] += 1
            state_lock.notify_all()
            print(time.strftime('%H:%M:%S'), 'nouvel état :', text.replace('\n', ' ')[:120], flush=True)


def watcher():
    publish(read_state())
    last = git('rev-parse', 'HEAD').stdout.strip()
    while True:
        try:
            out = git('ls-remote', 'origin', 'refs/heads/main').stdout.split()
            remote = out[0] if out else ''
            if remote and remote != last:
                if git('fetch', '-q', '--depth', '1', 'origin', 'main').returncode == 0:
                    git('reset', '-q', '--hard', 'FETCH_HEAD')
                    last = remote
                    publish(read_state())
        except Exception as e:  # le réseau peut flancher : on continue
            print('surveillance :', e, file=sys.stderr, flush=True)
        time.sleep(INTERVAL)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=REPO_DIR, **kw)

    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_GET(self):
        path = self.path.split('?')[0]
        if path == '/events':
            return self.events()
        if path.startswith('/.git') or path.startswith('/pi/'):
            self.send_error(404)
            return
        return super().do_GET()

    def events(self):
        self.send_response(200)
        self.send_header('Content-Type', 'text/event-stream')
        self.send_header('Connection', 'keep-alive')
        self.end_headers()
        seen = -1
        try:
            while True:
                with state_lock:
                    if state['version'] == seen:
                        state_lock.wait(timeout=15)
                    version, text = state['version'], state['text']
                if version != seen:
                    seen = version
                    payload = ''.join(f'data: {line}\n' for line in text.splitlines())
                    self.wfile.write((payload + '\n').encode('utf-8'))
                else:
                    self.wfile.write(b': ping\n\n')
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, ssl.SSLError, OSError):
            return


def main():
    threading.Thread(target=watcher, daemon=True).start()
    httpd = ThreadingHTTPServer(('0.0.0.0', PORT), Handler)
    httpd.daemon_threads = True
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.load_cert_chain(CERT, KEY)
    httpd.socket = ctx.wrap_socket(httpd.socket, server_side=True)
    print(f'Boîte noire servie sur https://0.0.0.0:{PORT}/ depuis {REPO_DIR}', flush=True)
    httpd.serve_forever()


if __name__ == '__main__':
    main()
