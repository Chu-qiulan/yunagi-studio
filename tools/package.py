"""Build a small, reproducible offline download without local projects."""
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from pathlib import Path

root = Path(__file__).resolve().parents[1]
package = root / 'downloads/Yunagi-Studio-0.1.zip'
package.parent.mkdir(exist_ok=True)
with ZipFile(package, 'w') as out:
    for entry in ('index.html', 'examples/Maple.yunagi', 'LICENSE', 'NOTICE.md',
                  'licenses/CC0-1.0.txt', 'licenses/three.txt', 'licenses/fflate.txt', 'Start.txt'):
        info = ZipInfo(entry, (2026, 1, 1, 0, 0, 0))
        out.writestr(info, (root / entry).read_bytes(), compress_type=ZIP_DEFLATED)
with ZipFile(package) as check:
    assert check.testzip() is None
print(package.name, package.stat().st_size)
