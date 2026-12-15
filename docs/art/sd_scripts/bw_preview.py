import numpy as np
from PIL import Image, ImageDraw
BGS = [(104, 150, 72), (34, 36, 44), (236, 232, 222)]   # 풀빛 · 어두운 · 밝은
def comp(f, bg):
    a = f[..., 3:4] / 255.; return (f[..., :3] * a + np.array(bg) * (1 - a)).astype(np.uint8)
def grid_gif(sets, path, scale=1, labels=None):
    # sets: list of rows; each row list of (frames16, fps); one tile per (row, col, bg)
    R = len(sets); C = max(len(r) for r in sets); W, H = 256 * scale, 220 * scale
    out = []
    for t in range(32):
        can = Image.new('RGB', (C * W * 3 + 20 * (C - 1), R * H), 'white')
        for r, row in enumerate(sets):
            for c, (frames, once) in enumerate(row):
                i = min(t, 15) if once else t % 16
                for b, bg in enumerate(BGS):
                    im = Image.fromarray(comp(frames[i], bg))
                    if scale != 1: im = im.resize((W, H), Image.NEAREST)
                    can.paste(im, (c * (3 * W + 20) + b * W, r * H))
        out.append(can)
    out[0].save(path, save_all=True, append_images=out[1:], duration=1000 // 12, loop=0)
