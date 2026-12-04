from PIL import Image
b=r"C:\Users\Administrator\Desktop\dsh_policy\reports\figs\\"
def px(f,x,y):
    return Image.open(b+f).convert("RGB").getpixel((int(x),int(y)))
print("fig3 range bar:", px("fig3_aftermarket.png",1300,260))
print("fig3 2026 nev bar:", px("fig3_aftermarket.png",1065,500))
print("fig4 40bar:", px("fig4_mismatch.png",1000,490), "2-3 bar:", px("fig4_mismatch.png",910,380))
print("fig4 card:", px("fig4_mismatch.png",300,150))
print("fig6 奇瑞 bar:", px("fig6_export.png",400,150), "其他 bar:", px("fig6_export.png",700,470))
print("fig9 俄罗斯 bar:", px("fig9_overseas.png",500,160), "德国 bar:", px("fig9_overseas.png",300,540))
print("fig5 奇瑞 gm bar:", px("fig5_margin.png",400,180), "奇瑞 nm bar:", px("fig5_margin.png",1400,180))
