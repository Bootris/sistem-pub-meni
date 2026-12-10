import segno, re, sys, cairosvg, io
import cv2, numpy as np
from PIL import Image
URL = sys.argv[1]; OUT = sys.argv[2]
DARK, LIGHT = '#1f140a', '#f5deb1'
BORDER = 4
qr = segno.make(URL, error='h')
mat = [list(r) for r in qr.matrix]
n = len(mat); S = n + 2 * BORDER
# moduli kao jedna putanja, red po red
d = []
for y, row in enumerate(mat):
    x = 0
    while x < n:
        if row[x]:
            x0 = x
            while x < n and row[x]: x += 1
            d.append(f'M{x0+BORDER} {y+BORDER}h{x-x0}v1h-{x-x0}z')
        else:
            x += 1
# vektorski logo: sadržaj bez spoljnog <svg>, isečen u krug ploče
logo = open(__import__('os').path.join(__import__('os').path.dirname(__file__), '..', 'assets', 'logo-print.svg'), encoding='utf-8').read()
inner = logo[logo.index('>', logo.index('<svg')) + 1: logo.rindex('</svg>')]
LCX, LCY, LR = 621, 624, 570          # krug ploče u koordinatama loga (1254 x 1254)
logo_d = S * 0.24                      # prečnik loga u jedinicama QR koda
disc_d = logo_d * 1.18                 # krem prsten oko loga
c = S / 2
sc = logo_d / (2 * LR)
svg = f'''<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="60mm" height="60mm" viewBox="0 0 {S} {S}">
<title>Sistem Pub meni QR kod</title>
<defs><clipPath id="ploca"><circle cx="{LCX}" cy="{LCY}" r="{LR}"/></clipPath></defs>
<rect width="{S}" height="{S}" fill="{LIGHT}"/>
<path fill="{DARK}" d="{''.join(d)}"/>
<circle cx="{c}" cy="{c}" r="{disc_d/2:.4f}" fill="{LIGHT}"/>
<g transform="translate({c - LCX*sc:.4f} {c - LCY*sc:.4f}) scale({sc:.6f})" clip-path="url(#ploca)">
{inner}
</g>
</svg>'''
open(OUT + 'qr-sistem-pub.svg', 'w', encoding='utf-8').write(svg)
cairosvg.svg2pdf(bytestring=svg.encode(), write_to=OUT + 'qr-sistem-pub.pdf')
png = cairosvg.svg2png(bytestring=svg.encode(), output_width=2460, output_height=2460)
Image.open(io.BytesIO(png)).convert('RGB').save(OUT + 'qr-sistem-pub.png', dpi=(600, 600))
det = cv2.QRCodeDetector()
for px in (2460, 600, 220):
    a = np.array(Image.open(OUT + 'qr-sistem-pub.png').convert('RGB').resize((px, px), Image.LANCZOS))
    v, _, _ = det.detectAndDecode(cv2.cvtColor(a, cv2.COLOR_RGB2BGR))
    print(px, 'px ->', repr(v))
