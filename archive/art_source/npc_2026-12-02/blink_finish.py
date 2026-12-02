# 사람 그림 넷 (12-02) — 깜빡임 마무리: 반쯤(RIFE 가운데 칸을 눈 둘레만) → 서 있는 그림 틀로 자름 → 눈 조각 3칸(뜸 · 반쯤 · 감음)
# 쓰는 법: python3 blink_finish.py id 보정본.png 감음_full.png rife가운데.png dx
import sys, json, subprocess, numpy as np, cv2
from PIL import Image
k, fixp, closedp, rifep, dx = sys.argv[1:6]
O = np.array(Image.open(fixp).convert('RGB')).astype(float)
C = np.array(Image.open(closedp).convert('RGB')).astype(float)
R = np.array(Image.open(rifep).convert('RGB')).astype(float)
diff = (np.abs(C - O).max(2) > 3).astype(np.uint8)
m = cv2.dilate(diff, np.ones((7, 7), np.uint8)); m = np.clip(cv2.GaussianBlur(m.astype(np.float32), (0, 0), 2.5)[..., None] * 1.5, 0, 1)
Image.fromarray((O * (1 - m) + R * m).clip(0, 255).astype(np.uint8)).save(f'/tmp/{k}_half_full.png')
outs = {}
for n, src in (('half', f'/tmp/{k}_half_full.png'), ('closed', closedp)):
    subprocess.run(['python3', 'key_bust.py', src, '/tmp/_a.png', f'npc_{k}_stand_{n}.png', dx], check=True, capture_output=True)
st = [np.array(Image.open(f'npc_{k}_stand{s}.png').convert('RGBA')) for s in ('', '_half', '_closed')]
d = (np.abs(st[2].astype(int) - st[0].astype(int))[..., :3].max(2) > 6)
ys, xs = np.where(d); pad = 4
x0, y0, x1, y1 = max(0, xs.min() - pad), max(0, ys.min() - pad), min(499, xs.max() + pad + 1), min(640, ys.max() + pad + 1)
w, h = x1 - x0, y1 - y0
strip = Image.new('RGBA', (w * 3, h), (0, 0, 0, 0))
for i, a in enumerate(st): strip.paste(Image.fromarray(a[y0:y1, x0:x1]), (i * w, 0))
strip.save(f'npc_{k}_blink.png')
print(json.dumps({'id': f'npc_{k}', 'eye': [int(x0), int(y0), int(w), int(h)]}))
