# cuts the head, neck and collar out of the photos (the shirt goes): polygon to remove, in photo pixels
from work import S
from PIL import Image, ImageDraw, ImageFilter
import numpy as np, os
os.makedirs(S + '/head', exist_ok=True)
B = 1600
cut = {'17': [], '2': [(440, B), (470, 1290), (505, 1238), (640, 1165), (780, 1105), (900, 1062), (1038, 1036), (1060, 1000), (B, 1000), (B, B)], '16': [(-9, 985), (243, 985), (262, 1003), (420, 1022), (560, 1066), (700, 1135), (800, 1200), (850, 1290), (880, B), (-9, B)], '8': [(-9, 1000), (268, 1000), (330, 1048), (470, 1130), (620, 1195), (760, 1226), (870, 1212), (905, 1160), (925, 1075), (B, 1050), (B, B), (-9, B)], '9': [(-9, 1030), (385, 1030), (392, 1090), (430, 1160), (520, 1208), (640, 1213), (780, 1160), (900, 1080), (985, 1012), (1010, 975), (B, 975), (B, B), (-9, B)], '13': [(-9, 240), (470, 240), (520, 246), (600, 246), (655, 240), (B, 240), (B, B), (-9, B)]}
for n, poly in cut.items():
    im = Image.open(f'{S}/photos/{n}.webp').convert('RGBA')
    if poly:
        m = Image.new('L', im.size, 255)
        ImageDraw.Draw(m).polygon(poly, fill=0)
        m = m.filter(ImageFilter.GaussianBlur(1.2))
        a = np.asarray(im).copy()
        a[..., 3] = (a[..., 3].astype(float) * np.asarray(m) / 255).astype(np.uint8)
        im = Image.fromarray(a, 'RGBA')
    if n == '13':
        im = im.crop((380, 0, 720, 300)).resize((1360, 1200), Image.LANCZOS)
    im.save(f'{S}/head/{n}.png')
