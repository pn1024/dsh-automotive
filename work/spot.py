from PIL import Image
b=r"C:\Users\Administrator\Desktop\dsh_policy\reports\figs\\"
def px(f,x,y):
    im=Image.open(b+f).convert("RGB"); return im.getpixel((int(x),int(y)))
# fig1: 10月 bar center x = 140+ (1240/10)*9.5 = 140+1178=1318
print("fig1 10月 top area (PALE expected):", px("fig1_retail.png",1318,200))
print("fig1 10月 lower (BLUE expected):", px("fig1_retail.png",1318,400))
print("fig1 2月 bar (top y=300):", px("fig1_retail.png",264,320))
print("fig1 line area (ORANGE expected somewhere):", [px("fig1_retail.png",1318,y) for y in (770,790,810)])
# fig2 bars: 售后毛利 64.6 -> x from 470 to 470+0.646*9.8*100=... scale=(1450-470)/100=9.8 => 470+633=1103
print("fig2 售后毛利 bar:", px("fig2_dealer.png",700,300+82+22))
print("fig2 售后收入 bar (deep):", px("fig2_dealer.png",480,120+82+22))
# fig7 profit 广瑞 bar: bx=980+20=1000, y between PY(215.96)=400-250*0.72=220 and 400
print("fig7 广瑞 profit bar:", px("fig7_segment.png",1000,300))
print("fig7 庆铃 neg bar:", px("fig7_segment.png",1236,440))
# fig10 gantt bar row0 (库存) y=216..260 x=MX(1)=452..557
print("fig10 row0 bar:", px("fig10_roadmap.png",500,240))
print("fig10 row6 bar:", px("fig10_roadmap.png",900,190+26+6*78+20))
