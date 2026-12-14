"""Loopback-only server. Map just the PMX its ten images and local theme."""
import os
import sys
import threading
import webbrowser
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit, unquote
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
DEFAULT = Path.home() / "Downloads" / "【模之屋】雷电将军_by_原神_535ff740fe45cbd49822311479d93d94"
MODEL = Path(os.environ.get("RAIDEN_DIR", DEFAULT)).expanduser()
FILES = ["raiden_shogun_theme_arrangement.mid", "雷电将军.pmx", "skin.bmp", "hair.bmp", "toon_defo.bmp",
         "sph/hair_s.bmp", "sph/s1.bmp"] + [
    "tex/" + name + ".png" for name in ("面", "发", "衣", "肌", "sph")
]


class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        key = unquote(urlsplit(path).path)
        if key.startswith("/model/") and key[7:] in FILES:
            return str(MODEL / key[7:])
        if key == "/model/score" and (MODEL / "raiden_theme.mp3").is_file(): return str(MODEL / "raiden_theme.mp3")
        if key == "/model/score": return str(MODEL / "raiden_shogun_theme_arrangement.mid")
        return super().translate_path(path)

    def send_head(self):
        if self.headers.get("Host", "").split(":")[0] not in ("localhost", "127.0.0.1"):
            self.send_error(403)
            return None
        return super().send_head()

    def end_headers(self):
        if all((MODEL / name).is_file() for name in FILES):
            self.send_header("X-Violet-Local", "1")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, *args):
        pass


def main():
    os.chdir(ROOT / "docs")
    if not all((MODEL / name).is_file() for name in FILES):
        print("未找到完整原始目录，请在页面选择自用密钥。")
    port = int(os.getenv("PORT", "5168"))
    for n in range(32):
        url = "http://127.0.0.1:%d/" % (port + n)
        try:
            server = ThreadingHTTPServer(("127.0.0.1", port + n), Handler)
            break
        except OSError:
            if "--no-open" not in sys.argv:
                try:
                    with urlopen(url, timeout=.4) as r:
                        if r.read(32768) == Path("index.html").read_bytes():
                            webbrowser.open(url)
                            return
                except OSError:
                    pass
    else:
        raise OSError("端口不可用")
    print("紫电骑行", url, "  按 Control+C 退出", flush=True)
    if "--no-open" not in sys.argv:
        threading.Timer(.4, webbrowser.open, [url]).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
