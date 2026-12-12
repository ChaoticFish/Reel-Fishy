import sys
from PIL import Image, ImageChops
d, a, b = sys.argv[1:4]
out = []
for st in ('rest', 'share', 'speed', 'end'):
    x = Image.open(f'{d}{a}-{st}.png').convert('RGB'); y = Image.open(f'{d}{b}-{st}.png').convert('RGB')
    if x.size != y.size: out.append(f'{st}: size {x.size} vs {y.size}'); continue
    df = ImageChops.difference(x, y); bb = df.getbbox()
    if bb:
        n = sum(1 for p in df.getdata() if p != (0, 0, 0)); mx = max(e[1] for e in df.getextrema())
        out.append(f'{st}: {n} px, max {mx}' if '--count' in sys.argv else f'{st}: differs in {bb}')
print('same' if not out else '; '.join(out))
