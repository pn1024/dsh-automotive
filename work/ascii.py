from PIL import Image
import sys, glob, os
chars = " .:-=+*#%@"
def show(path, W=100):
    im = Image.open(path).convert("L")
    w,h = im.size
    H = int(W * h / w / 2.1)
    im = im.resize((W,H))
    px = im.load()
    print("==", os.path.basename(path), im.size)
    for y in range(H):
        line = "".join(chars[min(9, (255-px[x,y])*10//256)] for x in range(W))
        print(line)
for f in ["fig1_retail.png","fig8_matrix.png"]:
    show(r"C:\Users\Administrator\Desktop\dsh_policy\reports\figs\\"+f)
