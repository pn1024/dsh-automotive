from PIL import Image
import glob, os
for f in sorted(glob.glob(r"C:\Users\Administrator\Desktop\dsh_policy\reports\figs\*.png")):
    im = Image.open(f).convert("RGB")
    w,h = im.size
    px = im.load()
    bad = 0
    for x in range(w):
        for y in list(range(3))+list(range(h-3,h)):
            if px[x,y] != (255,255,255): bad += 1
    for y in range(h):
        for x in list(range(3))+list(range(w-3,w)):
            if px[x,y] != (255,255,255): bad += 1
    print(os.path.basename(f), im.size, "edge ink:", bad)
