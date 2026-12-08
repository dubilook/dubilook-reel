# Small viewing sheets of an audit folder: 8 evenly spaced stills per variant, 3 variants per image.
# Usage: python scripts/audit-views.py out/review/h08/rtl
import glob, os, sys
from PIL import Image
d = sys.argv[1]
tags = sorted(set(os.path.basename(f).rsplit('-', 1)[0] for f in glob.glob(d + '/frames/*.jpg')))
def row(tag):
    fs = sorted(glob.glob(f'{d}/frames/{tag}-[0-9]*.jpg')); n = len(fs)
    ims = [Image.open(fs[round(i * (n - 1) / 7)]) for i in range(8)]
    w, h = ims[0].size; r = Image.new('RGB', (w * 8, h), '#222')
    for i, im in enumerate(ims): r.paste(im, (i * w, 0))
    return r
for k in range(0, len(tags), 3):
    rows = [row(t) for t in tags[k:k + 3]]
    im = Image.new('RGB', (rows[0].width, sum(r.height for r in rows))); y = 0
    for r in rows: im.paste(r, (0, y)); y += r.height
    im.save(f'{d}/view-{k // 3:02d}.jpg', quality=85); print(f'view-{k // 3:02d}', tags[k:k + 3], im.size)
