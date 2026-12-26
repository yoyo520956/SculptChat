import json, sys
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection

parts = json.load(open('/tmp/char_parts.json'))
fig = plt.figure(figsize=(9, 6), dpi=110)
ax = fig.add_subplot(111, projection='3d')

for p in parts:
    V = np.array(p['positions'], dtype=float)
    F = np.array(p['indices'], dtype=int)
    if len(F) == 0:
        continue
    c = p.get('color', '#999999')
    tris = V[F]
    pc = Poly3DCollection(tris, alpha=min(1.0, p.get('opacity', 1.0)),
                          facecolor=c, edgecolor='none')
    # 简单光照：按面法线与光方向调亮度
    n = np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0])
    ln = np.linalg.norm(n, axis=1) + 1e-12
    n = n / ln[:, None]
    light = np.array([0.4, 0.7, 0.6]); light = light / np.linalg.norm(light)
    shade = np.clip(n @ light, 0, 1) * 0.75 + 0.35
    rgb = np.array(matplotlib.colors.to_rgb(c))
    colors = np.clip(shade[:, None] * rgb[None, :], 0, 1)
    pc.set_facecolor(colors)
    ax.add_collection3d(pc)

ax.set_xlim(-0.6, 0.6); ax.set_ylim(-0.6, 0.6); ax.set_zlim(0, 1.9)
ax.set_box_aspect((1.2, 1.2, 1.9))
ax.view_init(elev=6, azim=-90)
ax.set_axis_off()
plt.tight_layout()
plt.savefig(sys.argv[1] if len(sys.argv) > 1 else '/tmp/char_front.png', transparent=False)
print('saved')
