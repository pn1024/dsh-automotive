# -*- coding: utf-8 -*-
"""Generate report figures from workbench data (Pillow, no matplotlib)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from chartgen import (Canvas, NAVY, BLUE, MID, LIGHT, PALE, ORANGE, GOLD, RED,
                      GREEN, GRAY, LGRAY, GRID, INK, SOFT)

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "reports", "figs")
os.makedirs(OUT, exist_ok=True)


def p(name):
    return os.path.join(OUT, name)


# ---------------------------------------------------------------- 图1 零售
def fig1():
    months = ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月"]
    total = [154.26, 102.75, 165.06, 138.94, 151.83, 160.96, 146.48, 154.64, 162.32, 165.21]
    nev = [47.60, 38.82, 72.31, 70.96, 80.23, 84.51, 80.76, 86.15, 93.86, 94.07]
    pen = [round(n / t * 100, 1) for n, t in zip(nev, total)]

    c = Canvas(1600, 1010)
    x0, x1 = 140, 1380
    n = len(months)
    step = (x1 - x0) / n
    cx = [x0 + step * (i + 0.5) for i in range(n)]

    # ---- 上：零售量
    yb1, yt1 = 500, 150
    vmax = 180
    Y1 = lambda v: yb1 - (yb1 - yt1) * v / vmax
    c.text(60, 46, "乘用车零售量（万辆）", size=27, color=NAVY, bold=True)
    for t in (0, 60, 120, 180):
        c.line([(x0, Y1(t)), (x1, Y1(t))], color=GRID, lw=1.4)
        c.text(x0 - 16, Y1(t), str(t), size=23, color=SOFT, anchor="rm")
    bw = step * 0.46
    for i in range(n):
        fuel = total[i] - nev[i]
        c.rect(cx[i] - bw / 2, Y1(total[i]), bw, yb1 - Y1(total[i]), fill=PALE)
        c.rect(cx[i] - bw / 2, Y1(total[i]), bw, Y1(fuel) - Y1(total[i]), fill=BLUE)
        c.text(cx[i], Y1(total[i]) - 10, f"{total[i]:.0f}", size=23, color=INK, anchor="mb")
        c.text(cx[i], yb1 + 14, months[i], size=24, color=SOFT, anchor="mt")
    c.legend(x0 + 6, 110, [("其中新能源", BLUE), ("燃油车", PALE)])

    # ---- 下：渗透率
    yb2, yt2 = 900, 610
    pmin, pmax = 25, 65
    Y2 = lambda v: yb2 - (yb2 - yt2) * (v - pmin) / (pmax - pmin)
    c.text(60, 556, "新能源渗透率（%）", size=27, color=NAVY, bold=True)
    for t in (30, 40, 50, 60):
        c.line([(x0, Y2(t)), (x1, Y2(t))], color=GRID, lw=1.2)
        c.text(x0 - 16, Y2(t), str(t), size=23, color=SOFT, anchor="rm")
    pts = [(cx[i], Y2(pen[i])) for i in range(n)]
    c.line(pts, color=ORANGE, lw=3.4)
    for (x, y) in pts:
        c.circle(x, y, 5.5, fill="white", outline=ORANGE, lw=2.6)
    c.text(pts[0][0] + 10, pts[0][1] + 26, f"{pen[0]:.1f}%", size=23, color=ORANGE)
    c.text(pts[-1][0] - 12, pts[-1][1] - 34, f"{pen[-1]:.1f}%", size=25, color=ORANGE,
           anchor="rb", bold=True)
    c.text(x1 + 24, Y2(pen[-1]), "10月", size=22, color=LGRAY, anchor="lm")
    c.line([(x0, yb2), (x1, yb2)], color=LGRAY, lw=2)
    c.text(60, 962, "注：零售（上险）口径，与中汽协全口径产销数据存在差异，仅用于观察月度节奏与结构变化。",
           size=21, color=LGRAY)
    c.save(p("fig01_retail.png"))


# ---------------------------------------------------------------- 图2 经销商结构
def fig2():
    c = Canvas(1600, 860)
    left, zero, full = 470, 470, 1450
    scale = (full - zero) / 100.0

    def bar(y, value, color, label, neg=False):
        if value >= 0:
            w = value * scale
            c.rect(zero, y, w, 44, fill=color)
            c.text(zero + w + 14, y + 22, f"{value:.1f}%", size=27, color=INK, anchor="lm")
        else:
            w = -value * scale
            c.rect(zero - w, y, w, 44, fill=color)
            c.text(zero - w - 14, y + 22, f"{value:.1f}%", size=27, color=RED, anchor="rm")
        c.text(left - 24, y + 22, label, size=26, color=INK, anchor="rm")

    c.text(60, 40, "百强经销商集团：收入结构与毛利贡献", size=30, color=NAVY, bold=True)
    for i, (lab, v) in enumerate([("新车业务", 74.9), ("售后业务", 9.5)]):
        bar(120 + i * 82, v, MID, lab + "收入占比")
    for i, (lab, v) in enumerate([("新车业务", 27.9), ("售后业务", 64.6)]):
        bar(300 + i * 82, v, ORANGE, lab + "毛利贡献")

    c.line([(60, 500), (1540, 500)], color=GRID, lw=2)
    c.text(60, 520, "极端口径：经销商生存状况调查（2025年）", size=30, color=NAVY, bold=True)
    bar(590, -25.5, "#E8A87C", "新车毛利贡献")
    bar(672, 80.8, ORANGE, "售后毛利贡献")
    c.text(zero, 742, "0", size=23, color=SOFT, anchor="mt")

    c.rrect(60, 766, 1480, 66, fill="#F7F3EC")
    c.text(84, 799, "售后以不到一成的收入，贡献六成以上的毛利；新车销售在极端口径下已为负毛利。",
           size=25, color="#7F5B24", anchor="lm")
    c.save(p("fig02_dealer.png"))


# ---------------------------------------------------------------- 图3 后市场
def fig3():
    c = Canvas(1600, 760)
    lx0, lx1, ybase, ytop = 210, 760, 620, 150
    vmax = 2.9
    Y = lambda v: ybase - (ybase - ytop) * v / vmax
    c.text(60, 46, "2026年后市场规模（万亿元）", size=27, color=NAVY, bold=True)
    for t in (0, 1, 2):
        c.line([(lx0 - 12, Y(t)), (lx1, Y(t))], color=GRID, lw=1.4)
        c.text(lx0 - 24, Y(t), str(t), size=23, color=SOFT, anchor="rm")
    data = [("全业态", 2.43, "+8.8%", MID, GREEN), ("其中新能源", 0.32, "+28.6%", ORANGE, RED)]
    bw = 150
    for i, (lab, v, g, col, gcol) in enumerate(data):
        bx = lx0 + 120 + i * 260
        c.rect(bx - bw / 2, Y(v), bw, ybase - Y(v), fill=col)
        c.text(bx, Y(v) - 36, f"{v:.2f}", size=30, color=INK, anchor="mb", bold=True)
        c.text(bx, Y(v) - 8, g, size=25, color=gcol, anchor="mb")
        c.text(bx, ybase + 16, lab, size=25, color=SOFT, anchor="mt")

    rx0, ryb, ryt = 980, 620, 150
    vmax2 = 0.8
    Y2 = lambda v: ryb - (ryb - ryt) * v / vmax2
    c.text(880, 46, "新能源后市场规模（万亿元）", size=27, color=NAVY, bold=True)
    for t in (0, 0.4, 0.8):
        c.line([(rx0 - 12, Y2(t)), (rx0 + 540, Y2(t))], color=GRID, lw=1.4)
        c.text(rx0 - 24, Y2(t), f"{t:.1f}", size=23, color=SOFT, anchor="rm")
    bw2 = 130
    bx1 = rx0 + 40
    c.rect(bx1, Y2(0.32), bw2, ryb - Y2(0.32), fill=MID)
    c.text(bx1 + bw2 / 2, Y2(0.32) - 14, "0.32", size=28, color=INK, anchor="mb", bold=True)
    c.text(bx1 + bw2 / 2, ryb + 16, "2026年", size=25, color=SOFT, anchor="mt")
    bx2 = rx0 + 40 + 230
    c.rect(bx2, Y2(0.65), bw2, Y2(0.55) - Y2(0.65), fill=ORANGE)
    c.line([(bx2 - 16, Y2(0.65)), (bx2 + bw2 + 16, Y2(0.65))], color=ORANGE, lw=3)
    c.line([(bx2 - 16, Y2(0.55)), (bx2 + bw2 + 16, Y2(0.55))], color=ORANGE, lw=3)
    c.text(bx2 + bw2 / 2, Y2(0.65) - 16, "0.55—0.65", size=27, color=ORANGE, anchor="mb", bold=True)
    c.text(bx2 + bw2 / 2, ryb + 16, "2028年（预期）", size=25, color=SOFT, anchor="mt")
    c.text(880, 700, "注：右图为区间预测示意，仅用于判断增速与量级，不作为收入预测。",
           size=22, color=LGRAY)
    c.save(p("fig04_aftermarket.png"))


# ---------------------------------------------------------------- 图4 供需错配
def fig4():
    c = Canvas(1600, 800)
    c.text(60, 40, "需求端：过保车辆进入释放期", size=28, color=NAVY, bold=True)
    cards = [("260", "万辆", "2026年底车龄超8年的新能源车"),
             ("350", "万辆", "2025年全年新增脱保车辆（含营运车提前脱保）"),
             ("2000", "万辆", "2025—2032年累计跨过质保线的车辆")]
    y = 100
    for num, unit, lab in cards:
        c.rrect(60, y, 740, 130, fill="#F4F7FB", outline="#E4EBF3", lw=2, r=12)
        c.text(96, y + 42, num, size=54, color=NAVY, bold=True, anchor="lm")
        w = c.width(num, 54, True)
        c.text(96 + w + 12, y + 66, unit, size=25, color=SOFT, anchor="lm")
        c.text(96, y + 102, lab, size=24, color=SOFT, anchor="lm")
        y += 152

    c.line([(840, 90), (840, 700)], color=GRID, lw=2)

    c.text(900, 40, "供给端：可维修能力基本未增长", size=28, color=NAVY, bold=True)
    c.rrect(900, 100, 640, 180, fill="#FCF3EC", outline="#F3DFCE", lw=2, r=12)
    c.text(936, 146, "2%—3%", size=52, color=ORANGE, bold=True, anchor="lm")
    c.text(936, 204, "具备三电维修能力的门店占比", size=25, color=SOFT, anchor="lm")

    c.text(900, 330, "新能源维修企业（万家）", size=25, color=SOFT)
    c.rect(900, 364, 46, 34, fill=ORANGE)
    c.text(960, 381, "2—3", size=26, color=INK, anchor="lm")
    c.text(900, 436, "燃油车维保企业（万家）", size=25, color=SOFT)
    c.rect(900, 470, 560, 34, fill=MID)
    c.text(1446, 487, "40", size=26, color=INK, anchor="lm")
    c.text(900, 552, "两类企业数量相差约15倍，而新增维修需求正持续转向新能源。",
           size=24, color="#8C4A1E")
    c.rrect(900, 596, 640, 96, fill="#F7F3EC")
    c.text(924, 626, "过保车辆规模与可维修门店数量之间的差额，", size=24, color="#7F5B24")
    c.text(924, 662, "是行业内最显著的供需错配。", size=24, color="#7F5B24")
    c.save(p("fig05_mismatch.png"))


# ---------------------------------------------------------------- 图5 毛利率/净利率
def fig5():
    names = ["奇瑞汽车", "吉利汽车", "比亚迪", "长城汽车", "上汽集团",
             "零跑汽车", "长安汽车", "赛力斯", "小鹏汽车"]
    gm = [16.17, 17.95, 18.52, 17.98, 11.92, 11.32, 14.30, 22.55, 19.92]
    nm = [5.79, 5.11, 3.95, 2.39, 1.24, 0.36, 0.06, -0.35, -6.99]

    c = Canvas(1600, 900)
    top, bottom = 150, 760
    row_h = (bottom - top) / len(names)

    c.text(120, 48, "毛利率（%）", size=27, color=NAVY, bold=True)
    lx0, lx1 = 270, 760
    gmax = 25
    for t in (0, 5, 10, 15, 20, 25):
        x = lx0 + (lx1 - lx0) * t / gmax
        c.line([(x, top - 20), (x, bottom)], color=GRID, lw=1.2)
        c.text(x, bottom + 16, str(t), size=22, color=SOFT, anchor="mt")

    c.text(880, 48, "净利率（%）", size=27, color=NAVY, bold=True)
    rx0, rx1 = 1030, 1500
    nmax, nmin = 8, -8
    X = lambda v: rx0 + (rx1 - rx0) * (v - nmin) / (nmax - nmin)
    for t in (-8, -4, 0, 4, 8):
        c.line([(X(t), top - 20), (X(t), bottom)], color=GRID, lw=1.2)
        c.text(X(t), bottom + 16, str(t), size=22, color=SOFT, anchor="mt")
    c.line([(X(0), top - 20), (X(0), bottom)], color=LGRAY, lw=2)

    for i, item in enumerate(names):
        y = top + row_h * i + row_h / 2
        c.text(250, y, item, size=25, color=INK, anchor="rm")
        bw = (lx1 - lx0) * gm[i] / gmax
        c.rect(lx0, y - 17, bw, 34, fill=MID)
        c.text(lx0 + bw + 12, y, f"{gm[i]:.1f}", size=24, color=INK, anchor="lm")
        x0 = X(0)
        xn = X(nm[i])
        if nm[i] >= 0:
            c.rect(x0, y - 17, xn - x0, 34, fill=NAVY)
            c.text(xn + 12, y, f"{nm[i]:.2f}", size=24, color=NAVY, anchor="lm", bold=True)
        else:
            c.rect(xn, y - 17, x0 - xn, 34, fill="#D9A0A0")
            c.text(xn - 12, y, f"{nm[i]:.2f}", size=24, color=RED, anchor="rm", bold=True)

    c.line([(270, bottom), (760, bottom)], color=LGRAY, lw=2)
    c.line([(rx0, bottom), (rx1, bottom)], color=LGRAY, lw=2)
    c.text(120, 812, "9家整车上市公司2026年三季报；净利率＝归母净利（或股东应占溢利）／营业总收入。",
           size=21, color=LGRAY)
    c.save(p("fig03_margin.png"))


# ---------------------------------------------------------------- 图6 出口集中度
def fig6():
    rows = [("奇瑞", 175.18, 18.9), ("比亚迪", 151.00, 16.3),
            ("上汽", 132.81, 14.3), ("其他", 468.11, 50.5)]
    c = Canvas(1600, 720)
    x0, x1 = 300, 1300
    top = 120
    vmax = 500
    c.text(60, 44, "2026年1—10月汽车出口：前三家合计接近一半", size=28, color=NAVY, bold=True)
    for t in (0, 100, 200, 300, 400, 500):
        x = x0 + (x1 - x0) * t / vmax
        c.line([(x, top - 20), (x, 560)], color=GRID, lw=1.2)
        c.text(x, 580, str(t), size=22, color=SOFT, anchor="mt")
    c.text(x0 - 12, 620, "单位：万辆；右侧为占全国出口比重", size=22, color=LGRAY)
    for i, (lab, v, share) in enumerate(rows):
        y = top + 12 + i * 104
        col = [NAVY, BLUE, MID, LGRAY][i]
        w = (x1 - x0) * v / vmax
        c.rect(x0, y, w, 52, fill=col)
        c.text(x0 - 22, y + 26, lab, size=27, color=INK, anchor="rm")
        if i < 3:
            c.text(x0 + w - 16, y + 26, f"{v:.1f}", size=26, color="white", anchor="rm")
        else:
            c.text(x0 + w + 16, y + 26, f"{v:.1f}", size=26, color=SOFT, anchor="lm")
        c.text(1500, y + 26, f"{share:.1f}%", size=26, color=NAVY if i < 3 else GRAY,
               anchor="rm", bold=i < 3)
    c.line([(x0, 560), (x1, 560)], color=LGRAY, lw=2)
    c.text(60, 660, "三家合计459.99万辆，占全国出口49.5%；其余企业合计468.11万辆。",
           size=23, color=SOFT)
    c.save(p("fig06_export.png"))


# ---------------------------------------------------------------- 图7 板块三家
def fig7():
    c = Canvas(1600, 800)
    comps = ["广瑞", "福兴瑞", "庆铃", "板块合计"]
    rev = [11212.28, 8258.00, 2356.00, 21826.28]
    prof = [215.96, 167.00, -168.00, 214.96]
    rate = [1.93, 2.02, -7.13, 0.98]

    # 左：营业收入
    lx0, lx1, yb, yt = 250, 720, 542, 140
    c.text(60, 46, "营业收入（万元）", size=27, color=NAVY, bold=True)
    vmax = 24000
    Y = lambda v: yb - (yb - yt) * v / vmax
    for t in (0, 8000, 16000, 24000):
        c.line([(lx0, Y(t)), (lx1, Y(t))], color=GRID, lw=1.2)
        c.text(lx0 - 16, Y(t), f"{t:,}", size=21, color=SOFT, anchor="rm")
    bw = 84
    for i, v in enumerate(rev):
        bx = lx0 + 50 + i * 118
        c.rect(bx - bw / 2, Y(v), bw, yb - Y(v), fill=NAVY if i == 3 else MID)
        c.text(bx, Y(v) - 10, f"{v:,.0f}", size=22, color=INK, anchor="mb")

    # 右：利润总额
    rx0, rx1 = 980, 1470
    c.text(880, 46, "利润总额（万元）与利润率", size=27, color=NAVY, bold=True)
    PY = lambda v: (400 - (400 - 150) * v / 300) if v >= 0 else (400 + 100 * (-v) / 220)
    c.line([(rx0 - 20, PY(0)), (rx1, PY(0))], color=LGRAY, lw=2)
    for t in (-200, 0, 200):
        c.text(rx0 - 26, PY(t), str(t), size=21, color=SOFT, anchor="rm")
    for i, v in enumerate(prof):
        bx = rx0 + 20 + i * 118
        if v >= 0:
            c.rect(bx - bw / 2, PY(v), bw, PY(0) - PY(v), fill=ORANGE)
            c.text(bx, PY(v) - 10, f"{v:,.0f}", size=22, color=INK, anchor="mb")
        else:
            c.rect(bx - bw / 2, PY(0), bw, PY(v) - PY(0), fill=RED)
            c.text(bx, (PY(0) + PY(v)) / 2, f"{v:,.0f}", size=21, color="white", anchor="mm")
        c.text(bx, 520, f"{rate[i]:.2f}%", size=22,
               color=RED if rate[i] < 0 else SOFT, anchor="mt")
        c.text(bx, 556, comps[i], size=23, color=SOFT, anchor="mt")
    for i, v in enumerate(rev):
        c.text(lx0 + 50 + i * 118, 556, comps[i], size=23, color=SOFT, anchor="mt")
    c.text(880, 640, "注：利润率＝利润总额／营业收入；广瑞一家利润高于板块合计，", size=21, color=LGRAY)
    c.text(880, 670, "其余两家合计为亏损。", size=21, color=LGRAY)
    c.save(p("fig07_segment.png"))


# ---------------------------------------------------------------- 图8 路径矩阵
def fig8():
    c = Canvas(1600, 1000)
    x0, x1, y0, y1 = 320, 1420, 860, 170
    c.rect(x0, y1, x1 - x0, y0 - y1, fill="#FBFCFD", outline=GRID, lw=2)
    xm, ym = (x0 + x1) / 2, (y0 + y1) / 2
    c.line([(xm, y1), (xm, y0)], color=LGRAY, lw=2, dash=(8, 8))
    c.line([(x0, ym), (x1, ym)], color=LGRAY, lw=2, dash=(8, 8))

    c.text(x0 + 26, y1 + 22, "高确定性·低投入　优先进入", size=24, color="#2E5E2E")
    c.text(x1 - 26, y1 + 22, "高确定性·高投入　审慎决策", size=24, color="#7F5B24", anchor="rt")
    c.text(x0 + 26, y0 - 46, "低确定性·低投入　暂缓", size=24, color=GRAY)
    c.text(x1 - 26, y0 - 46, "低确定性·高投入　不进入", size=24, color=RED, anchor="rt")

    c.arrow(x0, y0 + 40, x0 + 110, y0 + 40, color=GRAY)
    c.text(x0 + 120, y0 + 40, "2027年前投入强度（低→高）", size=23, color=SOFT, anchor="lm")
    c.arrow(x0 - 34, y0, x0 - 34, y0 - 110, color=GRAY)
    c.text(x0 - 34, y0 - 122, "收益确定性（低→高）", size=23, color=SOFT, anchor="mb")

    pts = [("国内售后\n三电维修、智驾标定", 0.62, 0.85, 74, NAVY, "mb", 0, -88),
           ("二手车\n检测整备、出口整备", 0.34, 0.60, 50, ORANGE, "mb", 0, -66),
           ("大客户\n政企车队", 0.22, 0.38, 42, GOLD, "lt", 54, -32),
           ("海外末端服务\n存量车售后", 0.62, 0.17, 60, MID, "mb", 0, -76)]
    for lab, fx, fy, r, col, anchor, dx, dy in pts:
        bx = x0 + (x1 - x0) * fx
        by = y0 - (y0 - y1) * fy
        c.circle(bx, by, r, fill="#EDF2F8", outline=col, lw=3.5)
        lines = lab.split("\n")
        for j, line in enumerate(lines):
            c.text(bx + dx, by + dy + j * 32, line, size=24 if j == 0 else 22,
                   color=col, anchor=anchor, bold=(j == 0))
    c.text(60, 940, "注：横轴为2027年前所需投入强度，纵轴为收益确定性；气泡位置为本报告第三、四部分的定性判断。",
           size=21, color=LGRAY)
    c.save(p("fig08_matrix.png"))


# ---------------------------------------------------------------- 图9 海外份额
def fig9():
    rows = [("俄罗斯", 45.8, "哈弗12.7　TENET 11.5　吉利5.9　长安5.8　Belgee 4.8　捷途2.8"),
            ("英国", 21.0, "名爵5.1　Jaecoo 4.0　比亚迪4.0　奇瑞2.4　Omoda 2.1　吉利1.5"),
            ("德国", 6.7, "比亚迪2.0　名爵1.6　零跑1.4　小鹏0.6　smart 0.3　其他0.8")]
    c = Canvas(1600, 780)
    x0, x1 = 220, 1400
    c.text(60, 44, "中国品牌在主要海外市场的份额（2026年10月）", size=28, color=NAVY, bold=True)
    for i, (mkt, share, detail) in enumerate(rows):
        y = 130 + i * 200
        c.text(x0 - 24, y + 32, mkt, size=28, color=INK, anchor="rm")
        w = (x1 - x0) * share / 100
        c.rect(x0, y, w, 64, fill=[NAVY, BLUE, MID][i])
        c.rect(x0 + w, y, (x1 - x0) - w, 64, fill="#F0F0F0")
        c.text(x0 + 20, y + 32, f"{share:.1f}%", size=30, color="white", anchor="lm", bold=True)
        c.text(x0, y + 84, detail, size=23, color=SOFT)
    c.text(60, 740, "注：俄罗斯口径含奇瑞技术授权的TENET与吉利参股的Belgee；德国、英国为当月注册量占比。",
           size=21, color=LGRAY)
    c.save(p("fig09_overseas.png"))


# ---------------------------------------------------------------- 图10 路线图
def fig10():
    c = Canvas(1600, 940)
    x0, x1 = 400, 1500
    top = 190
    labels = ["2026Q4", "2027Q1", "2027Q2", "2027Q3", "2027Q4", "2028H1"]
    months = 21
    MX = lambda m: x0 + (x1 - x0) * m / months

    c.text(60, 44, "2027年行动路线与关键时点", size=28, color=NAVY, bold=True)
    c.legend(940, 60, [("基础", NAVY), ("能力", BLUE), ("增量", ORANGE), ("常规", MID)], size=23)
    for i, lab in enumerate(labels):
        x = MX(i * 3)
        c.line([(x, top - 30), (x, 790)], color=GRID, lw=1.2)
        c.text(x, top - 42, lab, size=23, color=SOFT, anchor="mb")

    tasks = [
        ("库存压降至1.5个月控制线", 1, 4, NAVY),
        ("三电与标定能力建设", 2, 9, BLUE),
        ("主机厂授权申报与谈判", 1, 8, NAVY),
        ("检测整备中心建设投运", 3, 7, BLUE),
        ("二手车出口首单及售后配套", 4, 9, ORANGE),
        ("海外维修协作节点储备", 6, 14, ORANGE),
        ("大客户交付与合规管控", 0, 21, MID),
    ]
    row_h = 78
    for i, (lab, s, e, col) in enumerate(tasks):
        y = top + 26 + i * row_h
        c.text(x0 - 26, y + 22, lab, size=24, color=INK, anchor="rm")
        c.rrect(MX(s) + 2, y, MX(e) - MX(s) - 4, 44, fill=col, r=8)

    c.line([(x0, 800), (x1, 800)], color=LGRAY, lw=2)
    c.text(x0 - 26, 822, "关键时点", size=24, color=INK, anchor="rm")
    miles = [(MX(3.3), "1月10日  以旧换新申请截止"),
             (MX(9), "6月底  授权申报完成"),
             (MX(15), "年底  能力验收、授权开业")]
    for mx, lab in miles:
        c.line([(mx, 800), (mx, 818)], color=LGRAY, lw=2)
        c.diamond(mx, 828, 10)
        c.text(mx, 850, lab, size=21, color=ORANGE, anchor="mt")
    c.text(60, 900, "注：条形为工作起止时间；关键时点依据现行政策期限与主机厂审核周期确定。",
           size=21, color=LGRAY)
    c.save(p("fig10_roadmap.png"))


if __name__ == "__main__":
    for f in (fig1, fig2, fig3, fig4, fig5, fig6, fig7, fig8, fig9, fig10):
        f()
        print("ok", f.__name__)
