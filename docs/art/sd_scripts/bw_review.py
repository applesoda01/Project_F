import sys, glob, os, cv2, numpy as np
from PIL import Image, ImageDraw
V = '/mnt/user-data/uploads/output/pf/npc/mon3/'
k = sys.argv[1]; fs = sorted(glob.glob(V + k + '_*_s*.mp4'))
fs = [f for f in fs if os.path.basename(f).split('_s')[0] == k + '_' + os.path.basename(f).split('_')[-3]] if False else [f for f in fs if os.path.basename(f).rsplit('_', 3)[0] == k or os.path.basename(f).startswith(k + '_') and os.path.basename(f).split('_')[1] in ('idle', 'attack', 'fall')]
fs = [f for f in fs if os.path.basename(f).split('_')[0] == k]
rows = []
for f in fs:
    c = cv2.VideoCapture(f); fr = []
    while True:
        ok, x = c.read()
        if not ok: break
        fr.append(cv2.cvtColor(x, cv2.COLOR_BGR2RGB))
    ims = [Image.fromarray(fr[i]).resize((150, 150)) for i in range(0, len(fr), 4)]
    r = Image.new('RGB', (150 * 13 + 160, 150), 'white'); ImageDraw.Draw(r).text((4, 60), os.path.basename(f)[:-12], fill='black')
    for j, im in enumerate(ims[:13]): r.paste(im, (160 + j * 150, 0))
    rows.append(r)
o = Image.new('RGB', (rows[0].width, 150 * len(rows)), 'white')
for i, r in enumerate(rows): o.paste(r, (0, i * 150))
o.save(f'/tmp/yk/bw/pp/rev_{k}.png'); print(len(rows))
