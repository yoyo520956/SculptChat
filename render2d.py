import json, sys, math
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.collections import PolyCollection

parts = json.load(open('/tmp/char_parts.json'))

W, H = 700, 1000
yaw = float(sys.argv[2]) if len(sys.argv) > 2 else 0.0  # 度
pitch = float(sys.argv[3]) if len(sys.argv) > 3 else 0.0

def rot(p):
    a = math.radians(yaw); b = math.radians(pitch)
    x, y, z = p
    x2 = x * math.cos(a) + z * math.sin(a)
    z2 = -x * math.sin(a) + z * math.cos(a)
    y2 = y * math.cos(b) - z2 * math.sin(b)
    z3 = y * math.sin(b) + z2 * math.cos(b)
    return [x2, y2, z3]

tris = []
for p in parts:
    V = np.array([rot(v) for v in p['positions']], dtype=float)
    F = np.array(p['indices'], dtype=int)
    if len(F) == 0:
        continue
    base = np.array(matplotlib.colors.to_rgb(p.get('color', '#999999')))
    for f in F:
        a, b, c = V[f[0]], V[f[1]], V[f[2]]
        n = np.cross(b - a, c - a)
        ln = np.linalg.norm(n)
        if ln < 1e-12:
            continue
        n = n / ln
        if n[2] <= 0:      # 背面剔除（相机在 +z）
            continue
        light = np.array([0.35, 0.55, 0.75]); light /= np.linalg.norm(light)
        sh = max(0.0, float(n @ light))
        col = np.clip(base * (0.42 + 0.72 * sh) + 0.06, 0, 1)
        depth = (a[2] + b[2] + c[2]) / 3.0
        tris.append((depth, np.array([a[:2], b[:2], c[:2]]), col))

tris.sort(key=lambda t: t[0])
polys = [t[1] for t in tris]
cols = [t[2] for t in tris]

fig, ax = plt.subplots(figsize=(W / 100, H / 100), dpi=100)
ax.add_collection(PolyCollection(polys, facecolors=cols, edgecolors='none', antialiased=False))
ax.set_xlim(-0.62, 0.62)
ax.set_ylim(-0.05, 1.95)
ax.set_aspect('equal')
ax.axis('off')
fig.patch.set_facecolor('#22262b')
ax.set_facecolor('#22262b')
plt.subplots_adjust(0, 0, 1, 1)
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/char2d.png'
plt.savefig(out, dpi=100)
print('saved', out, len(polys), 'tris')
