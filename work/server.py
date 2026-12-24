"""python work/server.py [port] : the project folder over http, able to take many pages at once. Files are kept in memory (looked at again when they change): every test page asks for 60 MB, and the disk was busy with nothing else."""
import http.server, sys, functools, io, os, threading
from pathlib import Path
CACHE = {}; LOCK = threading.Lock(); MOST = 1_800_000_000
def read(path):
    st = os.stat(path); k = (st.st_mtime_ns, st.st_size); c = CACHE.get(path)
    if c and c[0] == k: return c[1], st
    with LOCK:
        c = CACHE.get(path)
        if c and c[0] == k: return c[1], st
        with open(path, 'rb') as f: b = f.read()
        CACHE.pop(path, None)
        while CACHE and sum(len(v[1]) for v in CACHE.values()) + len(b) > MOST: CACHE.pop(next(iter(CACHE)))
        CACHE[path] = (k, b)
    return b, st
class S(http.server.ThreadingHTTPServer): request_queue_size = 256; daemon_threads = True
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-cache'); super().end_headers()
    def send_head(self):
        path = self.translate_path(self.path)
        if not os.path.isfile(path): return super().send_head()
        try: b, st = read(path)
        except OSError: self.send_error(404, 'File not found'); return None
        self.send_response(200); self.send_header('Content-type', self.guess_type(path)); self.send_header('Content-Length', str(len(b))); self.send_header('Last-Modified', self.date_time_string(st.st_mtime)); self.end_headers(); return io.BytesIO(b)
S(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 8821), functools.partial(H, directory=str(Path(__file__).resolve().parents[2]))).serve_forever()
