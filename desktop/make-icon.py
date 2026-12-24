# The icon of Wards of Millbrook: a stone house with its lamp lit, under a ward crystal. Drawn here, from nothing outside this file.
#   python3 make-icon.py <outdir>     writes icon.ico (16 to 256), icon.png (512) and the SVGs. Small sizes have their own simpler drawing.
import subprocess, sys, os, io
from PIL import Image
OUT = sys.argv[1] if len(sys.argv) > 1 else '.'
DEFS = '''<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#24364f"/><stop offset=".62" stop-color="#1b2230"/><stop offset="1" stop-color="#17130e"/></linearGradient>
<radialGradient id="halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#9fd8ff" stop-opacity=".85"/><stop offset=".45" stop-color="#5fa8ff" stop-opacity=".28"/><stop offset="1" stop-color="#5fa8ff" stop-opacity="0"/></radialGradient>
<radialGradient id="lamp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffcf72" stop-opacity=".75"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
<linearGradient id="roof" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b4553a"/><stop offset=".5" stop-color="#9c4530"/><stop offset=".5" stop-color="#7a3324"/><stop offset="1" stop-color="#692b1f"/></linearGradient>
<linearGradient id="wall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9c9a4"/><stop offset="1" stop-color="#a8966f"/></linearGradient>
<clipPath id="tile"><rect x="8" y="8" width="240" height="240" rx="50"/></clipPath></defs>'''
def crystal(cx, cy, w, h):  # an eight-sided ward stone, lit from the left
    l, r, t, b, m = cx - w, cx + w, cy - h, cy + h, cy - h * .06
    return (f'<polygon points="{cx},{t} {l},{m} {cx - w * .18},{m + h * .16}" fill="#e6f6ff"/><polygon points="{cx},{t} {cx - w * .18},{m + h * .16} {r},{m}" fill="#a9dcff"/>'
            f'<polygon points="{l},{m} {cx - w * .18},{m + h * .16} {cx},{b}" fill="#7cc0f5"/><polygon points="{r},{m} {cx - w * .18},{m + h * .16} {cx},{b}" fill="#4a8fd0"/>')
BIG = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">{DEFS}<g clip-path="url(#tile)"><rect width="256" height="256" fill="url(#sky)"/>
<circle cx="128" cy="140" r="93" fill="none" stroke="#8fd0ff" stroke-opacity=".5" stroke-width="4"/><circle cx="128" cy="140" r="93" fill="none" stroke="#c9ebff" stroke-width="7" stroke-dasharray="3 45.7" stroke-dashoffset="1.5"/>
<path d="M0 214 Q70 197 128 200 T256 212 V256 H0 Z" fill="#2c3a22"/><path d="M0 226 Q80 212 140 214 T256 226 V256 H0 Z" fill="#202b19"/>
<circle cx="128" cy="58" r="62" fill="url(#halo)"/>
<rect x="167" y="108" width="17" height="40" fill="#8b7a5a"/><rect x="164" y="103" width="23" height="9" fill="#a8966f"/>
<rect x="74" y="142" width="108" height="72" fill="url(#wall)"/><g stroke="#8f7f5d" stroke-width="2.5" stroke-opacity=".6"><path d="M74 160H97M160 160H182M74 178H92M164 178H182M74 196H97M160 196H182M86 142V160M170 160V178M84 178V196M172 196V214" fill="none"/></g>
<polygon points="128,92 56,152 66,162 128,111 190,162 200,152" fill="#3a1710"/><polygon points="128,88 54,150 74,150 182,150 202,150" fill="url(#roof)"/><path d="M128 88 L54 150 M128 88 L202 150" stroke="#e0a24a" stroke-width="5" stroke-linecap="round" fill="none"/>
<circle cx="128" cy="184" r="52" fill="url(#lamp)"/><path d="M108 214 V180 a20 20 0 0 1 40 0 V214 Z" fill="#4a2c17"/><path d="M113 214 V181 a15 15 0 0 1 30 0 V214 Z" fill="#ffc65c"/><path d="M128 166 V214 M113 190 H143" stroke="#7a4a1e" stroke-width="4"/>
{crystal(128, 58, 18, 31)}</g><rect x="8" y="8" width="240" height="240" rx="50" fill="none" stroke="#c8963f" stroke-width="7"/><rect x="14" y="14" width="228" height="228" rx="44" fill="none" stroke="#5c421c" stroke-width="2.5"/></svg>'''
MID = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">{DEFS}<g clip-path="url(#tile)"><rect width="256" height="256" fill="url(#sky)"/><rect y="216" width="256" height="40" fill="#2c3a22"/><circle cx="128" cy="62" r="66" fill="url(#halo)"/>
<rect x="60" y="150" width="136" height="70" fill="#d3c39c"/><polygon points="128,92 34,164 222,164" fill="#a84a33"/><path d="M128 92 L34 164 M128 92 L222 164" stroke="#eab457" stroke-width="10" stroke-linecap="round" fill="none"/><path d="M102 220 V190 a26 26 0 0 1 52 0 V220 Z" fill="#ffc65c"/>
{crystal(128, 56, 25, 38)}</g><rect x="9" y="9" width="238" height="238" rx="50" fill="none" stroke="#d6a34a" stroke-width="12"/></svg>'''
SMALL = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect x="0" y="0" width="16" height="16" rx="3" fill="#1d2a3d"/><polygon points="8,1 10,3.5 8,6 6,3.5" fill="#a9dcff"/><polygon points="8,1 6,3.5 8,6" fill="#e6f6ff"/><polygon points="8,6 1.5,11 14.5,11" fill="#c95a3c"/><rect x="3" y="11" width="10" height="4" fill="#e0d0a8"/><rect x="6" y="11" width="4" height="4" fill="#ffc03f"/></svg>'''
def draw(svg, n): return Image.open(io.BytesIO(subprocess.run(['rsvg-convert', '-w', str(n), '-h', str(n)], input=svg.encode(), stdout=subprocess.PIPE, check=True).stdout)).convert('RGBA')
os.makedirs(OUT, exist_ok=True); open(f'{OUT}/icon.svg', 'w').write(BIG)
pics = {n: draw(SMALL if n <= 24 else MID if n <= 48 else BIG, n) for n in (16, 20, 24, 32, 40, 48, 64, 96, 128, 256)}
pics[256].save(f'{OUT}/icon.ico', sizes=[(n, n) for n in pics], append_images=[p for n, p in pics.items() if n != 256]); draw(BIG, 512).save(f'{OUT}/icon.png')
sheet = Image.new('RGB', (1010, 560), '#f3f3f3'); sheet.paste(Image.new('RGB', (1010, 280), '#202020'), (0, 280)); 
for row in (0, 280):
    x = 14
    for n in (256, 128, 96, 64, 48, 40, 32, 24, 20, 16): sheet.paste(pics[n], (x, row + 140 - n // 2), pics[n]); x += n + 26
sheet.save('/tmp/icon-sheet.png') if len(sys.argv) > 2 else None
print({i.size for i in [Image.open(f'{OUT}/icon.ico')]}, sorted(Image.open(f'{OUT}/icon.ico').info['sizes']))
