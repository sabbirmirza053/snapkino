"""Rebuilds the seamless textures in public/images/backdrops (needs numpy and Pillow).
Any of the .webp files can be replaced with your own seamless 512px texture of the same name."""
import numpy as np
from PIL import Image

N = 512
Y, X = np.mgrid[0:N, 0:N].astype(float)
OUT = 'public/images/backdrops/'

def noise(cells, seed):
    g = np.random.default_rng(seed).random((cells, cells))
    fx, fy = X * cells / N, Y * cells / N
    ix, iy = fx.astype(int), fy.astype(int)
    tx, ty = [(f - i) ** 2 * (3 - 2 * (f - i)) for f, i in ((fx, ix), (fy, iy))]
    a, b = ix % cells, iy % cells
    c, d = (ix + 1) % cells, (iy + 1) % cells
    return (g[b, a] * (1 - tx) + g[b, c] * tx) * (1 - ty) + (g[d, a] * (1 - tx) + g[d, c] * tx) * ty

def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)

def tiles(name, palette, grout, per_side, glaze, vein=0, seed=1):
    size = N / per_side
    wx, wy = (noise(8, seed) - .5) * glaze * 7, (noise(8, seed + 1) - .5) * glaze * 7
    x, y = (X + wx) % N, (Y + wy) % N
    ix, iy = (x // size).astype(int) % per_side, (y // size).astype(int) % per_side
    u, v = (x % size) / size, (y % size) / size
    pick = np.random.default_rng(seed).integers(0, len(palette), (per_side, per_side))[iy, ix]
    col = np.array([rgb(p) for p in palette])[pick]
    col *= (1 + (noise(16, seed + 2) - .5) * glaze * .5)[..., None]
    if vein:
        m = np.abs(np.sin((noise(4, seed + 3) * 3 + noise(12, seed + 4)) * 6))
        col += ((1 - m) ** 8 * vein)[..., None]
    # raised, rounded tile: lit on the top-left edges, shaded on the bottom-right, one glossy spot
    edge = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) * size
    bevel = np.clip(1 - (edge - 2) / (size * .13), 0, 1)
    side = np.where(u + v < 1, 1.0, -1.0)
    col += (bevel * side * 42)[..., None]
    gloss = np.exp(-(((u - .3) / .28) ** 2 + ((v - .22) / .13) ** 2))
    col += (gloss * 48)[..., None]
    col *= (1.08 - .2 * v)[..., None]
    g = np.clip(2.2 - edge, 0, 1)[..., None]
    col = col * (1 - g) + rgb(grout) * g
    Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(OUT + name + '.webp', quality=84)

def caustic(name, cells, seed, sharp):
    pts = (np.indices((cells, cells)).reshape(2, -1).T + np.random.default_rng(seed).random((cells * cells, 2))) * N / cells
    px = X + (noise(6, seed + 1) - .5) * 60
    py = Y + (noise(6, seed + 2) - .5) * 60
    d = []
    for cy, cx in pts:
        dx = (px - cx + N / 2) % N - N / 2
        dy = (py - cy + N / 2) % N - N / 2
        d.append(np.hypot(dx, dy))
    d = np.sort(np.array(d), axis=0)
    line = np.clip(1 - (d[1] - d[0]) / (N / cells * .42), 0, 1) ** sharp
    alpha = np.clip(line * (.35 + .9 * noise(5, seed + 3)), 0, 1)
    img = np.full((N, N, 4), 255, np.uint8)
    img[..., 3] = (alpha * 255).astype(np.uint8)
    Image.fromarray(img).save(OUT + name + '.webp', quality=80)

tiles('deep-sapphire', ['#0b4f9c', '#0d63b8', '#0a3f86', '#1478c9', '#09549f'], '#9cc9e8', 8, .5)
tiles('emerald-zellige', ['#0c6b4f', '#0f8462', '#08533e', '#149a70', '#0a6256'], '#cfe3d3', 8, 1.6, seed=11)
tiles('champagne-caustics', ['#dcc9a6', '#e6d5b5', '#d3bd96', '#e0ceab'], '#b39c74', 4, .35, vein=15, seed=21)
tiles('midnight-indigo', ['#1b1f5e', '#242a74', '#151848', '#2b3a80', '#1d4a72'], '#6fb8ac', 8, .8, seed=31)
tiles('amber-bronze', ['#8a4f16', '#a8661c', '#6e3d12', '#c08330', '#7a5526'], '#3b240e', 16, 1.0, seed=41)
tiles('obsidian-gloss', ['#101216', '#191c22', '#0a0b0e', '#22262e'], '#050506', 16, .6, seed=51)
caustic('caustic-a', 5, 7, 3)
caustic('caustic-b', 4, 19, 4)
