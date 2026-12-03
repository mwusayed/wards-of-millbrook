"""P08 audit tool: draw the Millbrook survey (colliders, buildings, routes, keep-out, NPC stops, candidate sites).
Read-only. Run: python3 -I playcanvas/audit/p08/tools/map.py playcanvas/audit/p08"""
import base64, json, sys, os
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle

D = sys.argv[1]
W = json.load(open(os.path.join(D, 'world.json')))
G = json.load(open(os.path.join(D, 'geometry.json')))
R = json.load(open(os.path.join(D, 'registry.json')))
GR = json.load(open(os.path.join(D, 'grids.json')))
GW, GH, CS, X0, Z0 = GR['GW'], GR['GH'], GR['CS'], GR['X0'], GR['Z0']
arr = lambda k: np.frombuffer(base64.b64decode(GR[k]), dtype=np.uint8).reshape(GH, GW)
walk, corridor, keep = arr('walk'), arr('corridor'), arr('keep')

fig, ax = plt.subplots(figsize=(17, 12.5), dpi=110)
ext = [X0, X0 + GW * CS, Z0 + GH * CS, Z0]   # z grows downward on screen so north (-z) is up
rgba = np.zeros((GH, GW, 4))
rgba[keep == 1] = (1.0, 0.85, 0.80, 0.55)        # keep-out for new buildings
rgba[corridor == 1] = (0.55, 0.85, 0.55, 0.9)    # walking routes between hubs
rgba[walk == 1] = (0.25, 0.25, 0.28, 0.85)       # blocked for walkers (bot grid rules)
ax.imshow(rgba, extent=ext, interpolation='nearest', zorder=1)

for b in W['buildings']:
    if not (-44 < (b['minX'] + b['maxX']) / 2 < 44 and -28 < (b['minZ'] + b['maxZ']) / 2 < 34):
        continue
    ax.add_patch(Rectangle((b['minX'], b['minZ']), b['maxX'] - b['minX'], b['maxZ'] - b['minZ'], fill=False, ec='#1f4e9c', lw=1.6, zorder=3))
    ax.text((b['minX'] + b['maxX']) / 2, b['minZ'] - 0.4, f"{b['name']} (roof {b['roofY']} m)", ha='center', va='bottom', fontsize=7.5, color='#1f4e9c', zorder=6)

for it in W['interactables']:
    if -42 <= it['x'] <= 42 and -26 <= it['z'] <= 32:
        ax.plot(it['x'], it['z'], 'D', ms=4, color='#7a3fb0', zorder=5)
        ax.text(it['x'] + 0.3, it['z'] + 0.3, it['id'], fontsize=6, color='#7a3fb0', zorder=6)

for r in R['registry']:
    for s in r['stops']:
        if not (-42 <= s['x'] <= 42 and -26 <= s['z'] <= 32):
            continue
        night = s['from'] >= 18 or (s['from'] <= 2 and s['to'] >= 26)
        col = '#1b6fd1' if night else '#e0801b'
        ax.plot(s['x'], s['z'], 'o', ms=6, color=col, mec='k', mew=0.4, zorder=7)
        ax.text(s['x'] + 0.35, s['z'] - 0.25, f"{r['id']} {s['from']}-{s['to']}", fontsize=6.3, color=col, zorder=8)

for st in G['sites']:
    for k, c in enumerate(st['best'][:1]):
        ax.add_patch(Rectangle((c['minX'], c['minZ']), c['maxX'] - c['minX'], c['maxZ'] - c['minZ'], fill=False, ec='#c2185b', lw=1.4, ls='--', zorder=9))
        ax.text(c['minX'] + 0.2, c['maxZ'] - 0.3, st['id'], fontsize=6.8, color='#c2185b', zorder=10)

for name, (x, z) in GR['hubs'].items():
    ax.plot(x, z, '*', ms=8, color='#0a7d34', zorder=8)

ax.set_xlim(-43, 43); ax.set_ylim(33, -27)
ax.set_aspect('equal'); ax.grid(alpha=0.2)
ax.set_title('Millbrook survey (P08, read-only): dark = blocked for walkers, green = routes between hubs (stars), pink = keep-out for new building,\n'
             'blue frames = roofed shells, orange/blue dots = day/night NPC stops, purple = interactables, dashed = best candidate site per U2 proposal', fontsize=9)
ax.set_xlabel('x (m)'); ax.set_ylabel('z (m), north is up')
fig.tight_layout()
out = os.path.join(D, 'millbrook-survey.png')
fig.savefig(out)
print(out)

# ---- zoomed panels: one per U2 site, best three candidates (dashed) over the same layers
panels = [('Bakery (pilot)', (6, 24, 2, 17), []), ('Tankard / Sera store', (-32, -8, 4, 24), ['tankard_annex', 'tankard_annex_small', 'tankard_rooms_detached', 'inn_stable']),
          ('Counting House', (4, 24, -24, -2), ['counting_annex']), ('Chapel (Maren cell, Yara cottage)', (-24, -0, -26, -8), ['maren_cell', 'yara_cottage']),
          ('South Gate (barracks)', (-12, 12, 12, 33), ['watch_barracks']), ('Smithy (Dorran cottage)', (18, 42, 8, 24), ['dorran_cottage']),
          ('West wall (Fenn cottage)', (-42, -18, -26, -8), ['fenn_cottage']), ('Square (Petch cottage)', (-14, 6, -20, 0), ['petch_cottage']),
          ("Aldric's Spire", (-42, -24, 14, 32), [])]
fig2, axs = plt.subplots(3, 3, figsize=(18, 17), dpi=100)
sites = {s['id']: s for s in G['sites']}
for ax2, (title, (x0, x1, z0, z1), ids) in zip(axs.flat, panels):
    ax2.imshow(rgba, extent=ext, interpolation='nearest', zorder=1)
    for b in W['buildings']:
        ax2.add_patch(Rectangle((b['minX'], b['minZ']), b['maxX'] - b['minX'], b['maxZ'] - b['minZ'], fill=False, ec='#1f4e9c', lw=1.6, zorder=3))
    for it in W['interactables']:
        if x0 <= it['x'] <= x1 and z0 <= it['z'] <= z1:
            ax2.plot(it['x'], it['z'], 'D', ms=5, color='#7a3fb0', zorder=5); ax2.text(it['x'] + 0.2, it['z'] + 0.2, it['id'], fontsize=7, color='#7a3fb0', zorder=6)
    for r in R['registry']:
        for s in r['stops']:
            if x0 <= s['x'] <= x1 and z0 <= s['z'] <= z1:
                night = s['from'] >= 18 or (s['from'] <= 2 and s['to'] >= 26)
                col = '#1b6fd1' if night else '#e0801b'
                ax2.plot(s['x'], s['z'], 'o', ms=7, color=col, mec='k', mew=0.4, zorder=7); ax2.text(s['x'] + 0.25, s['z'] - 0.2, f"{r['id']} {s['from']}-{s['to']}", fontsize=7, color=col, zorder=8)
    for sid in ids:
        st = sites[sid]
        for k, c in enumerate(st['best'][:3]):
            ax2.add_patch(Rectangle((c['minX'], c['minZ']), c['maxX'] - c['minX'], c['maxZ'] - c['minZ'], fill=False, ec='#c2185b', lw=1.5 if k == 0 else 0.8, ls='--', zorder=9))
        lab = st['best'][0] if st['best'] else None
        ax2.text(x0 + 0.4, z1 - 0.6 - 1.1 * ids.index(sid), f"{sid}: {st['candidates']} candidate(s)", fontsize=8, color='#c2185b', zorder=10, bbox=dict(fc='white', ec='none', alpha=0.8))
    ax2.set_xlim(x0, x1); ax2.set_ylim(z1, z0); ax2.set_aspect('equal'); ax2.grid(alpha=0.25); ax2.set_title(title, fontsize=10)
fig2.suptitle('U2 home sites: dashed = best three free rectangles (route buffer 1.5 m, solid margin 0.8 m, stop/interactable clearance kept); empty = none found', fontsize=11)
fig2.tight_layout()
out2 = os.path.join(D, 'millbrook-sites.png')
fig2.savefig(out2)
print(out2)

# ---- the pilot layout (proposal): Bram's bakery interior, furniture and activity anchors
PL = json.load(open(os.path.join(D, 'data-plan.json')))['pilot']
fig3, ax3 = plt.subplots(figsize=(9, 8), dpi=110)
sh, I = PL['shell'], PL['interior']
ax3.add_patch(Rectangle((sh['minX'] - 0.15, sh['minZ'] - 0.15), sh['maxX'] - sh['minX'] + 0.3, sh['maxZ'] - sh['minZ'] + 0.3, fc='#555', ec='none', zorder=1))
ax3.add_patch(Rectangle((I['minX'], I['minZ']), I['maxX'] - I['minX'], I['maxZ'] - I['minZ'], fc='#f4efe6', ec='none', zorder=2))
g = PL['door']['gap']; ax3.add_patch(Rectangle((sh['minX'] - 0.2, g['z0']), 0.4, g['z1'] - g['z0'], fc='#f4efe6', ec='#0a7d34', lw=1.5, zorder=3))
ax3.text(sh['minX'] - 0.3, (g['z0'] + g['z1']) / 2, 'new doorway', ha='right', va='center', fontsize=8, color='#0a7d34')
cols = {'bed': '#9fc5e8', 'table': '#d9b38c', 'dough_table': '#d9b38c', 'oven': '#b45f06', 'chest': '#a67c52', 'basin': '#76a5af', 'privy_seat': '#999'}
for b in PL['furniture']:
    ax3.add_patch(Rectangle((b['minX'], b['minZ']), b['maxX'] - b['minX'], b['maxZ'] - b['minZ'], fc=cols.get(b['id'], '#666'), ec='k', lw=0.6, zorder=4))
    if not b['id'].startswith('privy_wall'):
        ax3.text((b['minX'] + b['maxX']) / 2, (b['minZ'] + b['maxZ']) / 2, b['id'].replace('_', ' '), ha='center', va='center', fontsize=7, zorder=5)
pd = PL['privyDoor']; ax3.plot([pd['x0'], pd['x1']], [pd['z'], pd['z']], color='#c2185b', lw=3, zorder=5); ax3.text(pd['x1'] + 0.05, pd['z'] - 0.15, 'privy door', fontsize=7, color='#c2185b')
import math
for a in PL['anchors']:
    ax3.plot(a['x'], a['z'], 'o', ms=7, color='#1b6fd1', mec='k', zorder=6)
    ax3.arrow(a['x'], a['z'], -math.sin(a['yaw']) * 0.35, -math.cos(a['yaw']) * 0.35, head_width=0.1, color='#1b6fd1', zorder=6)
    if 'approach' in a:
        ax3.plot(a['approach']['x'], a['approach']['z'], 'x', ms=6, color='#e0801b', zorder=6)
    ax3.text(a['x'] + 0.1, a['z'] + 0.28, a['id'].replace('hh_bakery.', ''), fontsize=7, color='#1b6fd1', zorder=7)
for k in ('outside', 'threshold', 'inside'):
    p = PL['door'][k]; ax3.plot(p['x'], p['z'], 's', ms=5, color='#0a7d34', zorder=6)
ax3.set_xlim(sh['minX'] - 2, sh['maxX'] + 0.6); ax3.set_ylim(sh['maxZ'] + 0.6, sh['minZ'] - 0.6); ax3.set_aspect('equal'); ax3.grid(alpha=0.25)
ax3.set_title("Pilot proposal: Bram's bakery interior (blue = activity anchors with facing, orange x = approach points,\ngreen = door outside/threshold/inside). Not built; validated by tools/validate-plan.cjs", fontsize=9)
fig3.tight_layout(); out3 = os.path.join(D, 'pilot-bakery-layout.png'); fig3.savefig(out3); print(out3)
