"""Compare the exact data served by the local build with the source files."""
import hashlib
import os
from urllib.parse import quote
from urllib.request import urlopen
from serve import MODEL, FILES, ROOT

url = "http://127.0.0.1:" + os.getenv("PORT", "5168") + "/"
assert urlopen(url).read() == (ROOT / "docs" / "index.html").read_bytes()
for file in FILES:
    original = (MODEL / file).read_bytes()
    served = urlopen(url + "model/" + quote(file)).read()
    assert served == original, file
    print(hashlib.sha256(original).hexdigest(), file)
print("本地构建与 12 个源文件逐字节核对通过")
