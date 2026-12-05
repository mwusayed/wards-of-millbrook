# Stage B (P11): frame strips from act-shots.cjs output. For each sequence folder, picks frames where the resident's
# step changes (plus the first and last, evenly filled up to the limit) and lays them out in rows, each labelled with
# the game minute and the step or phase. Run: python3 playcanvas/tests/compose-strips.py [shotsDir]
import json, os, sys
from PIL import Image, ImageDraw

D = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/evidence/p11/shots'
W, H, PER_ROW = 480, 270, 4


def label(s):
    parts = []
    for r in s:
        what = r['step'] or r['phase']
        if r.get('chat'):
            what = f"chat {r['chat']}" + (f" ({r['role']})" if r.get('role') else '')
            if r['step']:
                what = r['step']
        parts.append(f"{r['id']}: {what}{' (hidden)' if r['hidden'] else ''}{' (turned)' if r.get('turned') else ''}")
    m = s[0]['m'] % 1440
    return f"{int(m // 60):02d}:{m % 60:04.1f}  " + ' | '.join(parts)


def pick(frames, limit):
    keys = [label(f['s']).split('  ', 1)[1] for f in frames]
    idx = [0] + [i for i in range(1, len(frames)) if keys[i] != keys[i - 1]] + [len(frames) - 1]
    idx = sorted(set(idx))
    while len(idx) < min(limit, len(frames)):          # fill the longest gaps
        gaps = [(idx[k + 1] - idx[k], k) for k in range(len(idx) - 1)]
        g, k = max(gaps)
        if g < 2:
            break
        idx.insert(k + 1, idx[k] + g // 2)
    if len(idx) > limit:                                  # keep the first, the last and evenly spaced changes
        keep = [idx[round(j * (len(idx) - 1) / (limit - 1))] for j in range(limit)]
        idx = sorted(set(keep))
    return idx


for name in sorted(os.listdir(D)):
    folder = os.path.join(D, name)
    log = os.path.join(folder, 'log.json')
    if not os.path.isdir(folder) or not os.path.exists(log):
        continue
    frames = json.load(open(log))
    idx = pick(frames, 8)
    rows = (len(idx) + PER_ROW - 1) // PER_ROW
    sheet = Image.new('RGB', (W * min(PER_ROW, len(idx)), rows * (H + 22)), (20, 20, 20))
    draw = ImageDraw.Draw(sheet)
    for n, i in enumerate(idx):
        im = Image.open(os.path.join(folder, frames[i]['file'])).convert('RGB').resize((W, H))
        x, y = (n % PER_ROW) * W, (n // PER_ROW) * (H + 22)
        sheet.paste(im, (x, y + 22))
        draw.text((x + 6, y + 5), f"{n + 1}. {label(frames[i]['s'])}", fill=(235, 235, 235))
    out = os.path.join(D, f'strip-{name}.png')
    sheet.save(out)
    print(out, [frames[i]['file'] for i in idx])
