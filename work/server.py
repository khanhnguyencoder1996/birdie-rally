"""python work/server.py [port] : the project folder over http, able to take many pages at once."""
import http.server, sys, functools
from pathlib import Path
class S(http.server.ThreadingHTTPServer): request_queue_size=256; daemon_threads=True
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
    def end_headers(self): self.send_header('Cache-Control','no-cache'); super().end_headers()
S(('127.0.0.1',int(sys.argv[1]) if len(sys.argv)>1 else 8821),functools.partial(H,directory=str(Path(__file__).resolve().parents[2]))).serve_forever()
