from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
import webbrowser

folder = Path(__file__).resolve().parent / "public"
with ThreadingHTTPServer(('127.0.0.1', 8765), partial(SimpleHTTPRequestHandler, directory=str(folder))) as server:
    url = f'http://127.0.0.1:{server.server_port}/index.html'
    print(f'nAVigo: {url}\nLascia aperta questa finestra. Ctrl+C per chiudere.', flush=True)
    webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
