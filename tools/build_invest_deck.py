# -*- coding: utf-8 -*-
"""生成投研比赛用 PPT：汽车经销商的第二增长曲线。

数据全部来自 reports/汽车经销商海外市场调研报告-2026-12.md 及其引用来源，
两处口径保持一致。运行：
  python tools/build_invest_deck.py
输出：reports/汽车经销商第二增长曲线-投研比赛-2026-12.pptx
"""
import os

from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import (XL_CHART_TYPE, XL_LABEL_POSITION,
                              XL_TICK_LABEL_POSITION, XL_TICK_MARK)
from pptx.enum.dml import MSO_LINE
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml import parse_xml
from pptx.oxml.ns import nsdecls, qn
from pptx.util import Emu, Inches, Pt

# ---------- 设计系统 ----------
NAVY = RGBColor(0x0F, 0x2A, 0x44)
NAVY_SOFT = RGBColor(0x1D, 0x43, 0x66)
DEEP = RGBColor(0x14, 0x33, 0x51)
BAND = RGBColor(0x16, 0x38, 0x57)
ACCENT = RGBColor(0xE4, 0x57, 0x2E)
GOLD = RGBColor(0xC9, 0xA2, 0x27)
MUTED = RGBColor(0x6B, 0x7B, 0x8C)
LINE = RGBColor(0xD6, 0xDD, 0xE4)
LIGHT = RGBColor(0xF3, 0xF6, 0xF9)
PALE = RGBColor(0xFB, 0xF0, 0xEC)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
INK = RGBColor(0x1A, 0x1A, 0x1A)
BODY = RGBColor(0x44, 0x4F, 0x5A)
GREEN = RGBColor(0x2E, 0x7D, 0x5B)
ON_DARK = RGBColor(0xB8, 0xC7, 0xD4)

FONT = "微软雅黑"
PW, PH = 13.333, 7.5
ML = 0.75
CW = PW - 2 * ML
BOTTOM = 6.84  # 内容下边界
TOPIC = "汽车经销商的第二增长曲线"


def new_deck():
    prs = Presentation()
    prs.slide_width = Inches(PW)
    prs.slide_height = Inches(PH)
    return prs


def blank(prs, bg=WHITE):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = bg
    return slide


def style(run, size, bold=False, color=INK, italic=False):
    f = run.font
    f.size = Pt(size)
    f.bold = bold
    f.italic = italic
    f.name = FONT
    f.color.rgb = color
    rPr = run._r.get_or_add_rPr()
    ea = rPr.find(qn("a:ea"))
    if ea is None:
        ea = parse_xml(f'<a:ea {nsdecls("a")} typeface="{FONT}"/>')
        rPr.append(ea)
    ea.set("typeface", FONT)


def textbox(slide, x, y, w, h, anchor=MSO_ANCHOR.TOP):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    tf.margin_left = 0
    tf.margin_right = 0
    tf.margin_top = 0
    tf.margin_bottom = 0
    return box


def para(tf, text, size, bold=False, color=INK, space_before=0, align=PP_ALIGN.LEFT,
         first=False, line=1.35, italic=False):
    p = tf.paragraphs[0] if first else tf.add_paragraph()
    p.alignment = align
    p.space_before = Pt(space_before)
    p.line_spacing = line
    run = p.add_run()
    run.text = text
    style(run, size, bold, color, italic)
    return p


def rich(tf, chunks, size, align=PP_ALIGN.LEFT, first=False, line=1.35, space_before=0):
    """chunks: [(text, bold, color), ...]"""
    p = tf.paragraphs[0] if first else tf.add_paragraph()
    p.alignment = align
    p.line_spacing = line
    p.space_before = Pt(space_before)
    for text, bold, color in chunks:
        run = p.add_run()
        run.text = text
        style(run, size, bold, color)
    return p


def rect(slide, x, y, w, h, fill, line=None, line_w=1.0, shape=MSO_SHAPE.RECTANGLE, dash=None):
    sh = slide.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
    if fill is None:
        sh.fill.background()
    else:
        sh.fill.solid()
        sh.fill.fore_color.rgb = fill
    if line is None:
        sh.line.fill.background()
    else:
        sh.line.color.rgb = line
        sh.line.width = Pt(line_w)
        if dash is not None:
            sh.line.dash_style = dash
    sh.shadow.inherit = False
    tf = sh.text_frame
    tf.word_wrap = True
    for attr in ("margin_left", "margin_right", "margin_top", "margin_bottom"):
        setattr(tf, attr, 0)
    return sh


def label_shape(sh, lines, size, color, bold=True):
    """在多边形/矩形内写入居中多行文字。"""
    tf = sh.text_frame
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    for i, line in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = PP_ALIGN.CENTER
        p.line_spacing = 1.1
        r = p.add_run()
        r.text = line
        style(r, size, bold, color)


def header(slide, kicker, title, sub=None, dark=False):
    c_kick = GOLD if dark else ACCENT
    c_title = WHITE if dark else NAVY
    box = textbox(slide, ML, 0.44, CW, 0.26)
    para(box.text_frame, kicker, 11, True, c_kick, first=True)
    box = textbox(slide, ML, 0.70, CW, 0.66)
    para(box.text_frame, title, 28, True, c_title, first=True, line=1.12)
    if sub:
        box = textbox(slide, ML, 1.34, CW, 0.34)
        para(box.text_frame, sub, 12.5, False, MUTED if not dark else ON_DARK, first=True)
        rule_y = 1.78
    else:
        rule_y = 1.42
    rect(slide, ML, rule_y, 0.86, 0.05, ACCENT)
    return rule_y + 0.28


def footer(slide, page, note=TOPIC):
    rect(slide, ML, 6.94, CW, 0.008, LINE)
    box = textbox(slide, ML, 7.02, CW - 0.9, 0.24)
    para(box.text_frame, note, 9.5, False, MUTED, first=True)
    box = textbox(slide, PW - ML - 0.8, 7.02, 0.8, 0.24)
    para(box.text_frame, f"{page:02d}", 10, True, MUTED, first=True, align=PP_ALIGN.RIGHT)


def notes(slide, text):
    slide.notes_slide.notes_text_frame.text = text


def kpi(slide, x, y, w, value, label, color=ACCENT, vsize=26, lb_size=10.5):
    box = textbox(slide, x, y, w, 0.52)
    p = box.text_frame.paragraphs[0]
    p.line_spacing = 1.0
    r = p.add_run()
    r.text = value
    style(r, vsize, True, color)
    box = textbox(slide, x, y + 0.50, w, 0.52)
    para(box.text_frame, label, lb_size, False, MUTED, first=True, line=1.3)


def table(slide, x, y, w, rows, col_w, header_h=0.42, row_h=0.50, fs=11,
          head_fs=11, first_col_bold=True, align=None):
    n_row, n_col = len(rows), len(rows[0])
    gf = slide.shapes.add_table(n_row, n_col, Inches(x), Inches(y), Inches(w),
                                Inches(header_h + row_h * (n_row - 1)))
    tbl = gf.table
    tblPr = tbl._tbl.tblPr
    for attr in ("firstRow", "bandRow", "firstCol", "bandCol"):
        tblPr.set(attr, "0")
    sid = tblPr.find(qn("a:tableStyleId"))
    if sid is not None:
        sid.text = "{2D5ABB26-0587-4C30-8999-92F81FD0307C}"
    for i, cw in enumerate(col_w):
        tbl.columns[i].width = Emu(int(Inches(w) * cw / sum(col_w)))
    tbl.rows[0].height = Inches(header_h)
    for i in range(1, n_row):
        tbl.rows[i].height = Inches(row_h)
    for ri, row in enumerate(rows):
        for ci, val in enumerate(row):
            cell = tbl.cell(ri, ci)
            cell.margin_left = Inches(0.11)
            cell.margin_right = Inches(0.09)
            cell.margin_top = Inches(0.03)
            cell.margin_bottom = Inches(0.03)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell.fill.solid()
            cell.fill.fore_color.rgb = NAVY if ri == 0 else (WHITE if ri % 2 else LIGHT)
            tf = cell.text_frame
            tf.word_wrap = True
            p = tf.paragraphs[0]
            p.line_spacing = 1.12
            if align and ci < len(align):
                p.alignment = align[ci]
            run = p.add_run()
            run.text = str(val)
            if ri == 0:
                style(run, head_fs, True, WHITE)
            else:
                bold = first_col_bold and ci == 0
                style(run, fs, bold, NAVY if bold else BODY)
    return tbl


def chapter(prs, num, title, thesis, points, page):
    slide = blank(prs, NAVY)
    rect(slide, 0, 0, 0.16, PH, ACCENT)
    box = textbox(slide, 1.12, 1.52, 3.2, 1.16)
    para(box.text_frame, num, 64, True, RGBColor(0x2A, 0x4A, 0x68), first=True, line=1.0)
    box = textbox(slide, 1.15, 2.66, 8.6, 0.86)
    para(box.text_frame, title, 42, True, WHITE, first=True, line=1.1)
    rect(slide, 1.18, 3.60, 1.2, 0.05, GOLD)
    box = textbox(slide, 1.18, 3.84, 9.8, 0.66)
    para(box.text_frame, thesis, 16.5, False, RGBColor(0xD5, 0xDF, 0xE8), first=True, line=1.4)
    y = 4.86
    for pt in points:
        box = textbox(slide, 1.18, y, 10.4, 0.34)
        rich(box.text_frame, [("▏", False, ACCENT), (pt, False, RGBColor(0xA9, 0xBB, 0xCB))], 12.5, first=True)
        y += 0.42
    box = textbox(slide, PW - ML - 0.8, 7.02, 0.8, 0.24)
    para(box.text_frame, f"{page:02d}", 10, True, RGBColor(0x6F, 0x86, 0x9B), first=True,
         align=PP_ALIGN.RIGHT)
    return slide


def chart_column(slide, x, y, w, h, cats, vals, colors, labels=None, gap=55,
                 label_fs=13, cat_fs=11.5, number_format='0.0'):
    data = CategoryChartData()
    data.categories = cats
    data.add_series("v", vals)
    gf = slide.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(x), Inches(y),
                                Inches(w), Inches(h), data)
    ch = gf.chart
    ch.has_title = False
    ch.has_legend = False
    ch.font.size = Pt(cat_fs)
    ch.font.name = FONT
    ch.font.color.rgb = MUTED
    plot = ch.plots[0]
    plot.gap_width = gap
    plot.vary_by_categories = False
    plot.has_data_labels = True
    dl = plot.data_labels
    dl.font.size = Pt(label_fs)
    dl.font.bold = True
    dl.font.name = FONT
    dl.font.color.rgb = NAVY
    dl.number_format = number_format
    dl.number_format_is_linked = False
    dl.position = XL_LABEL_POSITION.OUTSIDE_END
    ser = plot.series[0]
    if labels:
        for i, txt in enumerate(labels):
            lab = ser.points[i].data_label
            lab.text_frame.text = txt
            lab.position = XL_LABEL_POSITION.OUTSIDE_END
            for p in lab.text_frame.paragraphs:
                for r in p.runs:
                    style(r, label_fs, True, NAVY)
    for i, c in enumerate(colors):
        pt = ser.points[i]
        pt.format.fill.solid()
        pt.format.fill.fore_color.rgb = c
        pt.format.line.fill.background()
    va = ch.value_axis
    va.visible = False
    va.has_major_gridlines = False
    # Office 2007 会忽略 c:delete，另用样式兜底：无轴线、无刻度、标签同背景色
    va.format.line.fill.background()
    va.major_tick_mark = XL_TICK_MARK.NONE
    va.minor_tick_mark = XL_TICK_MARK.NONE
    va.tick_labels.font.size = Pt(8)
    va.tick_labels.font.color.rgb = WHITE
    ca = ch.category_axis
    ca.format.line.color.rgb = LINE
    ca.has_major_gridlines = False
    ca.tick_label_position = XL_TICK_LABEL_POSITION.LOW
    ca.tick_labels.font.size = Pt(cat_fs)
    ca.tick_labels.font.name = FONT
    ca.tick_labels.font.color.rgb = BODY
    return ch


def section_label(slide, x, y, w, text, color=NAVY, size=11.5):
    box = textbox(slide, x, y, w, 0.28)
    para(box.text_frame, text, size, True, color, first=True)


def build():
    prs = new_deck()
    page = 0

    # ================= 01 封面 =================
    page += 1
    s = blank(prs, NAVY)
    rect(s, 0, 0, PW, 0.10, ACCENT)
    rect(s, 8.62, 0, PW - 8.62, PH, DEEP)
    box = textbox(s, 9.25, 1.28, 3.6, 0.30)
    para(box.text_frame, "三个市场事实", 11, True, GOLD, first=True)
    facts = [("70.3%", "奇瑞出口占集团销量比重"),
             ("56.9%", "全国新能源渗透率（2026年10月）"),
             ("23.5%", "经销商盈利面（2025年）")]
    fy = 1.70
    for v, lb in facts:
        box = textbox(s, 9.25, fy, 3.6, 0.52)
        para(box.text_frame, v, 29, True, WHITE, first=True, line=1.0)
        box = textbox(s, 9.25, fy + 0.50, 3.6, 0.28)
        para(box.text_frame, lb, 10, False, RGBColor(0x9F, 0xB3, 0xC6), first=True)
        fy += 0.96
    rect(s, 9.25, 4.70, 3.0, 0.012, RGBColor(0x33, 0x55, 0x75))
    box = textbox(s, 9.25, 4.84, 3.6, 0.92)
    para(box.text_frame, "数据来源：奇瑞集团月度销量快报、工作台销量库、中国汽车流通协会",
         9.5, False, RGBColor(0x7E, 0x94, 0xA8), first=True, line=1.45)

    box = textbox(s, 0.95, 1.45, 7.3, 0.32)
    para(box.text_frame, "2026 投资研究竞赛 ｜ 汽车产业研究", 11.5, True, GOLD, first=True)
    box = textbox(s, 0.95, 1.92, 7.5, 1.80)
    tf = box.text_frame
    para(tf, "汽车经销商的", 44, True, WHITE, first=True, line=1.14)
    para(tf, "第二增长曲线", 44, True, WHITE, line=1.14)
    rect(s, 0.98, 3.66, 1.35, 0.05, ACCENT)
    box = textbox(s, 0.95, 3.90, 7.4, 0.42)
    para(box.text_frame, "海外市场 · 品牌配置 · 后市场连锁的三重选择", 17.5, False,
         RGBColor(0xC6, 0xD3, 0xDF), first=True)
    rect(s, 0.95, 4.62, 7.3, 0.88, BAND)
    box = textbox(s, 1.18, 4.80, 6.9, 0.52)
    rich(box.text_frame, [("核心命题　", True, GOLD),
                          ("把可被收回的厂家授权，变成不可被收回的能力", True, WHITE)],
         15, first=True, line=1.35)
    box = textbox(s, 0.95, 6.10, 7.3, 0.62)
    para(box.text_frame, "研究标的：湖南省属国企汽车经销板块　｜　材料基础：《汽车板块战略发展规划（2026—2030年）》《奇瑞集团品牌分析报告》",
         9.5, False, RGBColor(0x7E, 0x94, 0xA8), first=True, line=1.5)
    notes(s, "开场（30秒）：先给三个数字，把矛盾摆出来。中国汽车出口在涨，奇瑞七成销量在海外；"
             "国内新能源渗透率已经56.9%；但经销商盈利面只有23.5%。"
             "出口红利和渠道亏损同时发生，这就是我们要回答的问题。"
             "我们的核心命题是：把可被收回的厂家授权，变成不可被收回的能力。")

    # ================= 02 核心观点 =================
    page += 1
    s = blank(prs)
    top = header(s, "投资摘要", "三句话结论", "每个命题都给出明确的是或否，不给模糊判断")
    cards = [
        ("出海", "能做，但不能直取授权", ACCENT,
         "现实起点是二手车出口，不是海外建店。政策已把售后能力写进出口许可证，"
         "这是公司唯一的结构性优势。路径：贸易开局—服务立身—授权收官。"),
        ("品牌", "不换，换品牌治不了病", NAVY_SOFT,
         "奇瑞单店月均约21辆，低于比亚迪的52辆。低效率不是劣势，是并购定价的基础。"
         "单押风险用三条对冲化解，不用更换主品牌。"),
        ("后市场", "方向对，途虎模式不可复制", GREEN,
         "途虎8,825家店、32个区域仓，是十年和数十亿的结果。"
         "公司做区域「1+N」：中心店复用现有钣喷与三电能力，卫星店做高频。"),
    ]
    METRICS = [("2026.01.01", "648号文施行：售后网点成为许可证要件"),
               ("21辆 / 52辆", "奇瑞与比亚迪单店月均销量对比"),
               ("8,825店 / 6店", "途虎与公司门店数量对比")]
    cw, gap = 3.82, 0.28
    for i, (tag, title, color, body) in enumerate(cards):
        x = ML + i * (cw + gap)
        rect(s, x, top + 0.06, cw, 3.92, LIGHT)
        rect(s, x, top + 0.06, cw, 0.055, color)
        box = textbox(s, x + 0.28, top + 0.30, cw - 0.56, 0.26)
        para(box.text_frame, tag, 11.5, True, color, first=True)
        box = textbox(s, x + 0.28, top + 0.60, cw - 0.50, 0.70)
        para(box.text_frame, title, 17, True, NAVY, first=True, line=1.25)
        box = textbox(s, x + 0.28, top + 1.52, cw - 0.56, 1.94)
        para(box.text_frame, body, 11.5, False, BODY, first=True, line=1.55)
        rect(s, x + 0.28, top + 3.10, cw - 0.56, 0.008, LINE)
        box = textbox(s, x + 0.28, top + 3.24, cw - 0.56, 0.62)
        para(box.text_frame, METRICS[i][0], 18, True, color, first=True, line=1.1)
        box = textbox(s, x + 0.28, top + 3.62, cw - 0.56, 0.30)
        para(box.text_frame, METRICS[i][1], 9.5, False, MUTED, first=True, line=1.25)
    rect(s, ML, top + 4.16, CW, 0.62, NAVY)
    box = textbox(s, ML + 0.30, top + 4.30, CW - 0.6, 0.36)
    rich(box.text_frame, [("三条线共享同一个底层答案：", False, RGBColor(0xC6, 0xD3, 0xDF)),
                          ("把授权变成能力", True, GOLD),
                          ("——授权会被收回，能力不会。", False, RGBColor(0xC6, 0xD3, 0xDF))],
         14, first=True)
    footer(s, page)
    notes(s, "这一页是全场的地图（60秒）。三个命题的答案分别是：能做但路径要对、不换、方向对但不能照搬。"
             "最关键的是最下面这句话——三条线不是三个课题，是同一个问题的三个切面。"
             "评委如果只记一句话，我希望是这句。")

    # ================= 03 研究框架 =================
    page += 1
    s = blank(prs)
    top = header(s, "研究框架", "从三个问题到同一个答案",
                 "研究设计：先用行业结构定位问题，再用政策约束筛路径，最后用主体能力定次序")
    cols = [
        ("问题层", ["能不能做海外经销商？", "要不要换品牌？", "售后能不能做成连锁？"], MUTED, LIGHT),
        ("证据层", ["行业结构：利润已从新车转向售后", "政策约束：648号文、九部门后市场文件",
                    "主体能力：物业、售后、政企资质"], NAVY_SOFT, LIGHT),
        ("判断层", ["分三层界定「海外经销商」", "四条件检验替代品牌", "对标途虎、京东的模型与代价"],
         ACCENT, PALE),
    ]
    cw2 = 3.55
    for i, (tag, items, color, bg) in enumerate(cols):
        x = ML + i * (cw2 + 0.52)
        rect(s, x, top + 0.08, cw2, 3.10, bg)
        rect(s, x, top + 0.08, 0.05, 3.10, color)
        box = textbox(s, x + 0.30, top + 0.30, cw2 - 0.55, 0.26)
        para(box.text_frame, tag, 11, True, color, first=True)
        cy = top + 0.66
        for it in items:
            box = textbox(s, x + 0.30, cy, cw2 - 0.55, 0.76)
            para(box.text_frame, it, 12.5, False, RGBColor(0x33, 0x3D, 0x47), first=True, line=1.4)
            cy += 0.82
        if i < 2:
            rect(s, x + cw2 + 0.10, top + 1.48, 0.30, 0.30, LINE, shape=MSO_SHAPE.RIGHT_ARROW)
    rect(s, ML, top + 3.42, CW, 1.10, NAVY)
    box = textbox(s, ML + 0.32, top + 3.58, CW - 0.64, 0.30)
    para(box.text_frame, "结论层：三条业务线的底座是同一种资产", 11, True, GOLD, first=True)
    box = textbox(s, ML + 0.32, top + 3.92, CW - 0.64, 0.44)
    para(box.text_frame, "服务能力（钣喷·诊断·三电）　×　资产能力（四处自有物业）　×　渠道能力（区域密度·政企关系）",
         13, True, WHITE, first=True)
    footer(s, page)
    notes(s, "讲方法论（45秒）。我们不先做结论再找证据，而是三层推进：行业结构告诉我们要不要转，"
             "政策约束告诉我们能怎么转，主体能力告诉我们先转哪一步。"
             "最下面一行是全文的收束：三项业务拼的是同一种资产。")

    # ================= 04 行业困境 =================
    page += 1
    s = blank(prs)
    top = header(s, "行业结构", "利润结构已经反转：新车是成本，售后才是利润",
                 "2025年经销商生存报告口径，各类业务对毛利的贡献占比（%）")
    chart_column(s, ML - 0.05, top + 0.10, 6.20, 2.28,
                 ["新车销售", "售后服务", "金融保险"], [-25.5, 80.8, 24.3],
                 [ACCENT, NAVY, GOLD],
                 labels=["-25.5%", "80.8%", "24.3%"], number_format='0.0', gap=60)
    box = textbox(s, ML, top + 2.42, 6.15, 0.30)
    para(box.text_frame, "新车毛利为负，售后贡献八成以上毛利", 10.5, False, MUTED, first=True)
    rect(s, ML, top + 2.76, 6.15, 0.012, LINE)
    for i, (v, lb) in enumerate([("23.5%", "盈利面（2024年39.3%）"),
                                 ("55.7%", "亏损面"),
                                 ("81.9%", "价格倒挂比例")]):
        kpi(s, ML + i * 2.06, top + 2.90, 1.95, v, lb, ACCENT if i == 1 else NAVY, vsize=24)
    box = textbox(s, ML, top + 3.92, 6.15, 0.60)
    para(box.text_frame, "2026年上半年仅12.0%经销商完成半年目标；退网门店超1,800家；"
                         "库存预警指数由6月57.2%升至11月68.2%。",
         10.5, False, BODY, first=True, line=1.45)

    x2 = ML + 6.62
    rect(s, x2, top + 0.10, 0.05, 4.28, NAVY)
    section_label(s, x2 + 0.28, top + 0.10, 4.60, "对研究的三个含义")
    items = [
        ("1　新车业务的功能变了", "从利润中心变为客户获取成本，规模本身不再创造利润。"),
        ("2　售后毛利不可替代", "百强经销商售后收入占9.5%，贡献毛利64.6%，是所有转型的现金流来源。"),
        ("3　单店模式已到极限", "2025年样本1万家门店产值与台次双降约5%，靠单店提效无法逆转。"),
    ]
    cy = top + 0.48
    for head, body in items:
        box = textbox(s, x2 + 0.28, cy, 4.55, 1.24)
        tf = box.text_frame
        para(tf, head, 12.5, True, NAVY, first=True, line=1.3)
        para(tf, body, 11, False, BODY, line=1.5)
        cy += 1.26
    footer(s, page)
    notes(s, "这是全场的为什么（50秒）。左边这张图是今天最重要的结构变化：新车毛利-25.5%，"
             "售后80.8%。这张图说明，经销商这门生意已经从卖车变成经营客户。"
             "右下三个含义里，第三个是给评委的信号：单店提效救不了这个行业，必须换结构。")

    # ================= 05 章节一 =================
    page += 1
    s = chapter(prs, "01", "命题一 · 出海",
                "中国汽车出口在涨，但渠道在收窄——经销商的位置在哪里？",
                ["出口高增但渠道由厂家主导，独立建渠道的空间正在缩小",
                 "「海外经销商」至少有三层含义，门槛差一个数量级",
                 "政策把售后能力写进了出口许可证，这是被低估的卡位"], page)
    notes(s, "进入第一章（10秒）。提示评委：这一章不是讲要不要出海，是讲以什么身份出海。")

    # ================= 06 出口与国内 =================
    page += 1
    s = blank(prs)
    top = header(s, "出海 · 背景", "出口高增与国内失速，是同一件事的两面",
                 "奇瑞集团2026年前三季度销量结构（万辆）")
    chart_column(s, ML - 0.05, top + 0.14, 6.10, 2.24, ["出口", "国内（推算）"], [155.1, 65.6],
                 [NAVY, ACCENT], labels=["155.1　+65.6%", "65.6　−39%"],
                 number_format='0.0', gap=95, label_fs=12)
    box = textbox(s, ML, top + 2.48, 6.05, 0.30)
    para(box.text_frame, "出口占比70.3%，奇瑞连续23年居中国品牌乘用车出口第一", 10, False, MUTED, first=True)
    rect(s, ML, top + 2.80, 6.05, 0.012, LINE)
    box = textbox(s, ML, top + 2.94, 6.05, 1.60)
    tf = box.text_frame
    para(tf, "行业层面：1—10月中国汽车出口约974万辆、同比约+49%。", 12, True, NAVY, first=True, line=1.45)
    para(tf, "但渠道形态仍以厂家国家总代理和直营子公司为主，这决定了经销商的位置——",
         11.5, False, BODY, space_before=6, line=1.45)
    para(tf, "跟随主机厂做配套，比独立建渠道更现实。", 13, True, ACCENT, space_before=4, line=1.45)

    x2 = ML + 6.55
    rect(s, x2, top + 0.14, 4.65, 1.60, LIGHT)
    box = textbox(s, x2 + 0.26, top + 0.30, 4.15, 0.28)
    para(box.text_frame, "对国内经销商的实际含义", 10.5, True, MUTED, first=True)
    box = textbox(s, x2 + 0.26, top + 0.58, 4.15, 1.04)
    para(box.text_frame, "厂家资源、产品定义、组织重心都在外移。国内网络政策不会大幅宽松，"
                         "2026年1—5月奇瑞国内零售同比下降40.24%。",
         11, False, RGBColor(0x33, 0x3D, 0x47), first=True, line=1.5)
    section_label(s, x2, top + 1.88, 4.65, "三个可以确认的事实")
    facts = [("2026年1—10月", "集团出口175.18万辆，同比+64.8%"),
             ("2026年9月", "单月出口20.78万辆，刷新中国车企纪录"),
             ("海外布局", "12家主要生产基地，含3家海外基地")]
    cy = top + 2.22
    for k, v in facts:
        box = textbox(s, x2, cy, 4.65, 0.58)
        rich(box.text_frame, [("▏", False, ACCENT), (k + "　", True, NAVY), (v, False, BODY)],
             10.5, first=True, line=1.4)
        cy += 0.62
    footer(s, page)
    notes(s, "数据页（45秒）。左边两个柱子的对比是重点：出口155.1万辆，国内推算65.6万辆，"
             "一个+65.6%，一个-39%。这不是奇瑞的问题，是中国所有自主品牌共同的结构。"
             "由此得出一个判断：经销商跟着厂家出海，比自己去建渠道现实得多。")

    # ================= 07 三层含义 =================
    page += 1
    s = blank(prs)
    top = header(s, "出海 · 定义", "「海外经销商」有三层含义，门槛差一个数量级",
                 "多数讨论把三件事混为一谈，导致决策无法落地")
    rows = [
        ["层级", "具体是什么", "核心门槛", "经济特征", "适配度"],
        ["① 授权经销", "取得某国经销授权、建店卖车", "厂家授权、境外法人、备件库存",
         "新车毛利1%—5%，靠售后与二手车", "中"],
        ["② 出口贸易", "整车或二手车出口，境外进口商销售", "出口许可、检测、千万级垫资",
         "单车毛利薄，周转定生死", "高"],
        ["③ 售后网络", "海外备件仓＋维修站＋技术支持", "无特许牌照，重运营与团队",
         "毛利最高，现金流最好", "高"],
    ]
    table(s, ML, top + 0.10, CW, rows, [1.30, 3.05, 2.90, 3.50, 1.05],
          header_h=0.40, row_h=0.70, fs=11, head_fs=11,
          align=[PP_ALIGN.LEFT, PP_ALIGN.LEFT, PP_ALIGN.LEFT, PP_ALIGN.LEFT, PP_ALIGN.CENTER])
    y2 = top + 2.72
    boxes = [
        ("能力最匹配", "③ 售后网络", "持有奇瑞4S授权、有实体售后网点与技术团队。", GREEN),
        ("现实起点", "② 出口贸易", "备案约3个月可办结，中南基地同址，可立即启动。", NAVY_SOFT),
        ("战略目标", "① 授权经销", "但须先有服务网络作筹码，否则只是贸易商。", ACCENT),
    ]
    cw3 = 3.75
    for i, (tag, val, body, color) in enumerate(boxes):
        x = ML + i * (cw3 + 0.28)
        rect(s, x, y2, cw3, 1.48, LIGHT)
        rect(s, x, y2, 0.05, 1.48, color)
        box = textbox(s, x + 0.26, y2 + 0.14, cw3 - 0.5, 0.26)
        para(box.text_frame, tag, 10.5, True, color, first=True)
        box = textbox(s, x + 0.26, y2 + 0.42, cw3 - 0.5, 0.38)
        para(box.text_frame, val, 15.5, True, NAVY, first=True)
        box = textbox(s, x + 0.26, y2 + 0.82, cw3 - 0.5, 0.64)
        para(box.text_frame, body, 10.5, False, BODY, first=True, line=1.4)
    box = textbox(s, ML, y2 + 1.60, CW, 0.32)
    rich(box.text_frame, [("顺序不能反：", True, ACCENT),
                          ("以贸易开局、以服务立身、以授权收官——先建店卖车，既无谈判筹码，也无风险承受能力。",
                           False, NAVY)], 12.5, first=True)
    footer(s, page)
    notes(s, "这一页解决定义问题（45秒）。我们访谈中发现，想做海外经销商这句话背后至少三种生意。"
             "授权经销最光鲜但最难；出口贸易门槛最低但最薄；售后网络毛利最高也最匹配我们的能力。"
             "所以路径是贸易开局、服务立身、授权收官。")

    # ================= 08 政策卡位 =================
    page += 1
    s = blank(prs)
    top = header(s, "出海 · 卡位", "政策把售后能力写进了出口许可证",
                 "商贸函〔2025〕648号，2026年1月1日起施行——这是最被低估的结构性变化")
    rect(s, ML, top + 0.08, 5.92, 3.58, LIGHT)
    rect(s, ML, top + 0.08, 5.92, 0.055, ACCENT)
    box = textbox(s, ML + 0.30, top + 0.30, 5.30, 0.28)
    para(box.text_frame, "政策原文要点", 10.5, True, MUTED, first=True)
    quotes = [
        ("严控新车以二手车名义出口。",
         "自2026年1月1日起，对申请出口距注册登记日期不满180天（含）的车辆，"
         "应补充提交生产企业出具的《售后维修服务确认书》。"),
        ("确认书须载明售后服务网点。",
         "内容包括出口国别、车辆信息、提供售后服务的网点信息，并加盖生产企业公章。"),
        ("无法提供的不予发放出口许可证。",
         "同时建立动态管理与退出机制，对未及时提供维修技术及备件支持的企业责令整改。"),
    ]
    cy = top + 0.66
    for head, body in quotes:
        box = textbox(s, ML + 0.30, cy, 5.30, 0.94)
        tf = box.text_frame
        rich(tf, [(head, True, NAVY)], 12, first=True, line=1.3)
        p = tf.add_paragraph()
        p.line_spacing = 1.4
        r = p.add_run()
        r.text = body
        style(r, 10, False, BODY)
        cy += 0.98
    rect(s, ML, top + 3.74, 5.92, 0.008, RGBColor(0xC9, 0xD3, 0xDC))
    box = textbox(s, ML, top + 3.84, 5.92, 0.58)
    tf = box.text_frame
    para(tf, "发文机关：商务部、工业和信息化部、公安部、海关总署", 8.5, False, MUTED,
         first=True, line=1.35)
    para(tf, "成文日期：2025-11-11　｜　施行日期：2026-01-01", 8.5, False, MUTED, line=1.35)

    x2 = ML + 6.32
    section_label(s, x2, top + 0.10, 5.20, "三重含义")
    layers = [
        ("对纯贸易商：出清", "拿不到厂家确认书，就没有出口许可。业内预计出口企业数量将明显减少。", ACCENT),
        ("对持牌经销商：资格", "持有4S授权＋实体售后网点，是少数能合规取得该文件的经营主体。", GREEN),
        ("对兴湘：资产重估", "售后能力从「成本项」变成「准入资质」——这是估值口径的变化。", NAVY),
    ]
    cy = top + 0.46
    for head, body, color in layers:
        rect(s, x2, cy, 5.20, 1.22, WHITE, line=LINE, line_w=0.75)
        rect(s, x2, cy, 0.05, 1.22, color)
        box = textbox(s, x2 + 0.26, cy + 0.14, 4.65, 0.28)
        para(box.text_frame, head, 12.5, True, color, first=True)
        box = textbox(s, x2 + 0.26, cy + 0.46, 4.65, 0.66)
        para(box.text_frame, body, 10.5, False, BODY, first=True, line=1.42)
        cy += 1.30
    footer(s, page)
    notes(s, "这是我认为全场最锐利的一页，建议多花时间（70秒）。很多研究把出海讲成渠道拓展，"
             "但2026年1月1日开始，出口许可证和售后网点是绑在一起的。这意味着："
             "第一，纯贸易商被出清；第二，持牌经销商的售后网络第一次变成了牌照资产；"
             "第三，对我们这种有4S授权和网点的国企，这是可以直接变现的资格。"
             "这也是我们建议从二手车出口切入、而不是从海外建店切入的根本理由。")

    # ================= 09 区位牌 =================
    page += 1
    s = blank(prs)
    top = header(s, "出海 · 资源", "中南汽车世界：四项要素已在同一商圈",
                 "公司在中南汽车世界持有自建4S物业，与中国（长沙）二手车出口基地同址")
    big = [("2024.08", "中国（长沙）二手车出口基地授牌，选址中南汽车世界二手车市场"),
           ("333家", "中南汽车世界入驻经销商数量，日均展车超8,000台"),
           ("5.42万台", "2024年市场二手车交易量，销售额近70亿元"),
           ("6＋5家", "基地内6家企业获出口资质，5家在老挝、越南、柬埔寨设海外分公司")]
    cy = top + 0.12
    for i, (k, v) in enumerate(big):
        rect(s, ML, cy, 6.85, 0.94, LIGHT if i % 2 == 0 else WHITE,
             line=None if i % 2 == 0 else LINE, line_w=0.75)
        box = textbox(s, ML + 0.24, cy + 0.14, 1.70, 0.46)
        para(box.text_frame, k, 18, True, ACCENT, first=True, line=1.0)
        box = textbox(s, ML + 1.98, cy + 0.16, 4.60, 0.60)
        para(box.text_frame, v, 11, False, RGBColor(0x33, 0x3D, 0x47), first=True, line=1.4)
        cy += 1.00

    x2 = ML + 7.12
    rect(s, x2, top + 0.12, 4.55, 2.12, NAVY)
    box = textbox(s, x2 + 0.28, top + 0.32, 3.98, 0.28)
    para(box.text_frame, "另一个可借的势", 10.5, True, GOLD, first=True)
    box = textbox(s, x2 + 0.28, top + 0.64, 3.98, 1.40)
    tf = box.text_frame
    para(tf, "汽车流通消费改革试点40城中，湖南仅株洲入选，方向为「展—赛—销」一体化生态。",
         11, False, RGBColor(0xD5, 0xDF, 0xE8), first=True, line=1.5)
    para(tf, "株洲2025年二手车出口1,517台、2.25亿元，远销近70个国家。",
         11, False, RGBColor(0xD5, 0xDF, 0xE8), space_before=8, line=1.5)
    box = textbox(s, x2, top + 2.36, 4.55, 0.28)
    para(box.text_frame, "湖南二手车出口企业已达58家，覆盖70余国", 10, False, MUTED, first=True)
    rect(s, x2, top + 2.72, 4.55, 0.012, LINE)
    section_label(s, x2, top + 2.86, 4.55, "结论", ACCENT)
    box = textbox(s, x2, top + 3.16, 4.55, 1.20)
    para(box.text_frame, "出海的四项要素——牌照、场地、车源、同业渠道——在同一商圈内已经齐备，"
                         "缺的是3名持证鉴定评估师和一个合规主体。",
         11.5, False, NAVY, first=True, line=1.55)
    footer(s, page)
    notes(s, "这一页讲我们凭什么（50秒）。研究竞争对手时常说区位优势，这里是真的："
             "长沙市首个二手车出口基地就落在中南汽车世界，而公司在这个市场里有两处自建物业。"
             "所以启动门槛被压到很低——补3名评估师、做一次备案。这是投入最小的一步。"
             "另外补一个信息：湖南唯一入选汽车流通消费改革试点的是株洲，不是长沙，这个落差本身是机会。")

    # ================= 10 国别选择 =================
    page += 1
    s = blank(prs)
    top = header(s, "出海 · 选址", "机会不取决于市场规模，取决于渠道是否已被锁死",
                 "奇瑞系分市场份额（%），工作台分市场销量口径")
    chart_column(s, ML - 0.05, top + 0.12, 5.90, 2.28,
                 ["英国", "俄罗斯", "巴西", "德国"], [8.5, 5.1, 4.6, 0.1],
                 [ACCENT, MUTED, MUTED, NAVY],
                 labels=["8.5%", "5.1%", "4.6%", "0.1%"], number_format='0.0', gap=70, label_fs=12)
    box = textbox(s, ML, top + 2.46, 5.85, 0.56)
    para(box.text_frame, "同一集团、同一产品谱系，英国与德国相差约150倍（8.5% vs 0.1%）。"
                         "差异不在产品，在渠道由谁掌握。",
         10.5, False, MUTED, first=True, line=1.42)
    rect(s, ML, top + 3.06, 5.85, 0.012, LINE)
    box = textbox(s, ML, top + 3.18, 5.85, 1.40)
    tf = box.text_frame
    para(tf, "英国　厂家子公司体系主导", 11, True, NAVY, first=True)
    para(tf, "2026年10月奇瑞系合计1.29万辆、份额8.5%，渠道已无空缺。",
         10.5, False, BODY, line=1.4)
    para(tf, "德国　2027年才启动经销商招商", 11, True, NAVY, space_before=6)
    para(tf, "门槛为总投资≤3万欧元、展厅150—200㎡、允许同店、不要求独家。",
         10.5, False, BODY, line=1.4)

    x2 = ML + 6.42
    section_label(s, x2, top + 0.12, 5.10, "国别选择矩阵")
    rows = [
        ["市场", "状态", "建议"],
        ["海湾（沙特、阿联酋）", "总代制，未完全垄断", "首选"],
        ["非洲（埃及等）", "本地代理未固化", "优先"],
        ["欧洲新市场（德国）", "2027招商，未锁定", "审慎"],
        ["俄罗斯", "TENET换标本地化", "不做整车"],
        ["巴西 / 英西 / 泰印马", "合资或子公司锁定", "不做"],
    ]
    table(s, x2, top + 0.46, 5.10, rows, [2.15, 2.05, 0.95], header_h=0.38, row_h=0.46,
          fs=10, head_fs=10, align=[PP_ALIGN.LEFT, PP_ALIGN.LEFT, PP_ALIGN.CENTER])
    box = textbox(s, x2, top + 3.10, 5.10, 1.44)
    tf = box.text_frame
    para(tf, "选择逻辑", 11, True, ACCENT, first=True)
    para(tf, "避免厂家已用子公司、合资或换标锁定的市场——那里只能做配套，做不了渠道。"
             "优先总代理制且尚未被本地大集团垄断的市场，并依托厂家已建的区域备件库。",
         10.5, False, BODY, space_before=6, line=1.5)
    footer(s, page)
    notes(s, "这一页是我们的差异化发现（55秒）。一般研究出海是看市场规模排序，"
             "但把奇瑞系的分市场份额拉出来看，英国8.5%、德国0.1%，相差150倍。"
             "原因不是产品不行，是德国2027年才开始招商。所以我们做了一张渠道锁定矩阵，"
             "结论是俄罗斯、巴西、英国西班牙、泰印马都不要碰，优先海湾和非洲。")

    # ================= 11 三步走 =================
    page += 1
    s = blank(prs)
    top = header(s, "出海 · 路径", "三步走：以贸易开局、以服务立身、以授权收官",
                 "每一步都有明确的动作、门槛与考核指标")
    steps = [
        ("第一步　2027", "借船出海", ACCENT,
         ["申办二手车出口备案：3名持证鉴定评估师，15个工作日办结",
          "依托中国（长沙）二手车出口基地，同址作业",
          "与奇瑞国际业务部门对接，取得售后合作与《确认书》流程"],
         "考核：首单出口、合规零瑕疵"),
        ("第二步　2027—2028", "服务落地", NAVY_SOFT,
         ["海湾或东南亚落地1—2个海外备件仓＋授权维修站",
          "单仓投入量级数百万元，依托奇瑞中东1.2万㎡备件库",
          "输出国内售后标准与团队，形成可复制的服务包"],
         "考核：网点数、备件可得率、单店盈亏平衡"),
        ("第三步　2028—2030", "授权升级", GREEN,
         ["与当地伙伴合资，申请捷途、iCAR、Omoda、Jaecoo区域授权",
          "或承接厂家二级分销，做区域总代的下一层",
          "筹码：中国市场业绩、可派驻团队、已建成的本地售后网络"],
         "考核：单国盈利模型跑通"),
    ]
    cw4 = 3.86
    y0 = top + 0.04
    rect(s, ML + 0.55, y0 + 0.44, CW - 1.1, 0.03, LINE)
    for i, (tag, title, color, items, kpi_txt) in enumerate(steps):
        x = ML + i * (cw4 + 0.28)
        circ = rect(s, x + 0.40, y0 + 0.28, 0.34, 0.34, color, shape=MSO_SHAPE.OVAL)
        label_shape(circ, [str(i + 1)], 12, WHITE)
        box = textbox(s, x + 0.88, y0 + 0.34, cw4 - 0.85, 0.26)
        para(box.text_frame, tag, 10, True, color, first=True)
        rect(s, x, y0 + 0.80, cw4, 3.06, LIGHT)
        box = textbox(s, x + 0.26, y0 + 0.94, cw4 - 0.48, 0.38)
        para(box.text_frame, title, 15.5, True, NAVY, first=True)
        cy = y0 + 1.40
        for it in items:
            box = textbox(s, x + 0.26, cy, cw4 - 0.50, 0.70)
            rich(box.text_frame, [("· ", True, color), (it, False, BODY)], 10, first=True, line=1.40)
            cy += 0.70
        box = textbox(s, x + 0.26, y0 + 3.54, cw4 - 0.48, 0.28)
        para(box.text_frame, kpi_txt, 9.5, True, color, first=True)
    box = textbox(s, ML, y0 + 4.02, CW, 0.32)
    rich(box.text_frame, [("三条红线　", True, ACCENT),
                          ("不做无售后承诺的出口　｜　不做汇率裸敞口　｜　单一国别业务占比不超过50%", False, NAVY)],
         12.5, first=True)
    footer(s, page)
    notes(s, "路径页（55秒）。三步的时间、动作、考核都很具体，这里只强调两点："
             "第一，第一步的门槛比想象低，补3个评估师、做一次备案；"
             "第二，第二、三步的考核指标刻意不设销量，因为这一阶段买的是网络和资格，不是规模。"
             "三条红线是国企做出口的底线，尤其单一国别不超过50%，这是风控要求。")

    # ================= 12 章节二 =================
    page += 1
    s = chapter(prs, "02", "命题二 · 品牌配置",
                "既然单押有风险，为什么不换一个更强的品牌？",
                ["广汇800余家店清零，但根源是重资产与高杠杆，不是单品牌",
                 "华捷40家长安店做到华南最大——单品牌可以成功，只是抗周期弱",
                 "真正的问题不是品牌数量，是资产结构与周期位置"], page)
    notes(s, "进入第二章（10秒）。这一章要给一个反直觉的答案：不换。")

    # ================= 13 行业证据 =================
    page += 1
    s = blank(prs)
    top = header(s, "品牌 · 证据", "单押会死，但换品牌不是解药",
                 "四个样本：决定生死的是资产结构与周期位置，不是品牌数量")
    rows = [
        ["样本", "结构", "结果", "可提炼的规律"],
        ["广汇汽车", "重资产·单押·高杠杆", "800余家店清零、退市，2026年退出新车销售", "失败根源是资产结构，不是单一品牌"],
        ["华捷集团", "单品牌深耕（长安40店）", "长安华南最大经销商", "单品牌可成功，抗周期能力弱"],
        ["兰天 / 永通", "多品牌·区域密度（102店25品牌）", "湖南百强第28、第29位，湖南第一", "多品牌＋区域密度是对冲下行的有效结构"],
        ["中升控股", "集团转售后（48家维修中心）", "售后毛利率48.2%，但全年净亏16.73亿元", "售后能撑毛利，撑不住整体亏损"],
    ]
    table(s, ML, top + 0.12, CW, rows, [1.45, 2.75, 3.70, 3.55], header_h=0.42, row_h=0.68,
          fs=11, head_fs=11)
    y2 = top + 3.42
    section_label(s, ML, y2, CW, "由此得到两条判断")
    judge = [("判断一", "把广汇的教训归结为「要换品牌」，是误读。它输在重资产、高杠杆与品牌下行叠加。", ACCENT),
             ("判断二", "单品牌的风险是真实的，但风险来自厂家关系的不可控，任何品牌都一样。", NAVY)]
    cw5 = 5.85
    for i, (tag, body, color) in enumerate(judge):
        x = ML + i * (cw5 + 0.35)
        rect(s, x, y2 + 0.34, cw5, 1.10, LIGHT)
        rect(s, x, y2 + 0.34, 0.05, 1.10, color)
        box = textbox(s, x + 0.26, y2 + 0.48, cw5 - 0.5, 0.28)
        para(box.text_frame, tag, 11.5, True, color, first=True)
        box = textbox(s, x + 0.26, y2 + 0.78, cw5 - 0.5, 0.56)
        para(box.text_frame, body, 10.5, False, BODY, first=True, line=1.42)
    footer(s, page)
    notes(s, "证据页（50秒）。四个样本两两对照：广汇清零 vs 华捷单品牌做到华南最大，"
             "说明单品牌不是死因；兰天永通多品牌做得好，说明多品牌有效；"
             "中升做售后毛利48.2%但整体亏16.7亿，说明售后能撑毛利撑不住整体。"
             "所以问题被重新定义：不是要不要多品牌，而是资产结构怎么调。")

    # ================= 14 四条件检验 =================
    page += 1
    s = blank(prs)
    top = header(s, "品牌 · 检验", "四条件检验：为什么奇瑞仍是唯一解",
                 "检验标准：整合空间 · 单店经济性 · 授权可达 · 轻资产边界")
    rows = [
        ["候选", "渠道现实（2026年）", "整合空间", "结论"],
        ["奇瑞体系", "国内3,600余网点、8条独立网络；单店月均约21辆", "最大", "维持主品牌"],
        ["吉利", "银河1,397家＋中国星983家；赛路丰深耕湘南湘西", "有限", "不进入"],
        ["比亚迪", "王朝＋海洋3,472家；直营转经销、双网融合", "点位难取", "不进入"],
        ["长安", "华捷长期深耕，规划已判断并购空间有限", "有限", "不进入"],
    ]
    table(s, ML, top + 0.12, CW, rows, [1.55, 5.05, 1.45, 1.85], header_h=0.40, row_h=0.56,
          fs=11, head_fs=11,
          align=[PP_ALIGN.LEFT, PP_ALIGN.LEFT, PP_ALIGN.CENTER, PP_ALIGN.CENTER])
    box = textbox(s, ML, top + 2.94, CW, 0.56)
    rich(box.text_frame, [("关键洞察　", True, ACCENT),
                          ("奇瑞单店月均约21辆，比亚迪约52辆。单店效率低不是劣势，", False, NAVY),
                          ("它是并购定价的基础", True, NAVY),
                          ("——投资人退出意愿高，标的才买得起。", False, NAVY)],
         12, first=True, line=1.45)
    y2 = top + 3.56
    cons = [("换品牌的代价", "放弃纵横、捷途、山海的长沙独家权益；重新申请授权、重新建店、重新积累客户基盘。", ACCENT),
            ("与战略冲突", "规划确立轻资产、低成本、窗口期，换品牌是最重的一种动作。", NAVY),
            ("病的真位置", "单押风险的三个来源：网络规划、任务压库、商务政策。换品牌一项都解决不了。", GREEN)]
    cw6 = 3.75
    for i, (head, body, color) in enumerate(cons):
        x = ML + i * (cw6 + 0.28)
        rect(s, x, y2, cw6, 1.16, WHITE, line=LINE, line_w=0.75)
        rect(s, x, y2, cw6, 0.045, color)
        box = textbox(s, x + 0.24, y2 + 0.16, cw6 - 0.48, 0.28)
        para(box.text_frame, head, 11.5, True, color, first=True)
        box = textbox(s, x + 0.24, y2 + 0.46, cw6 - 0.48, 0.62)
        para(box.text_frame, body, 10, False, BODY, first=True, line=1.38)
    footer(s, page)
    notes(s, "这是品牌这一章的落点（55秒）。我们没有泛泛说奇瑞好，而是设了四个检验条件，"
             "把吉利、比亚迪、长安、奇瑞放在同一张表里比。结论是三家都不满足有整合空间。"
             "中间那句是关键：单店效率低反而是并购定价的基础，这是把劣势翻译成优势。"
             "右边三个小卡说明换品牌的代价和真正的病灶。")

    # ================= 15 章节三 =================
    page += 1
    s = chapter(prs, "03", "命题三 · 后市场连锁",
                "能不能把两个品牌的售后，做成途虎养车那样的连锁？",
                ["途虎8,825家店、32个区域仓＋662个前置仓，是十年与数十亿的结果",
                 "国内尚无经销商集团做成全国性独立售后连锁的成功样本",
                 "可行的是区域「1+N」：中心店复用能力，卫星店做密度"], page)
    notes(s, "进入第三章（10秒）。这一章要给一个诚实的答案：方向对，但不能照搬。")

    # ================= 16 途虎与京东 =================
    page += 1
    s = blank(prs)
    top = header(s, "后市场 · 对标", "模式可以学，规模不可复制",
                 "门店数量（家）——注意右侧两个数字与最右一根柱子的量级差")
    chart_column(s, ML - 0.05, top + 0.12, 5.30, 2.10, ["途虎养车", "京东养车", "我司"], [8825, 4000, 6],
                 [NAVY_SOFT, MUTED, ACCENT], labels=["8,825", "4,000+", "6"],
                 number_format='#,##0', gap=80, label_fs=12)
    box = textbox(s, ML, top + 2.24, 5.25, 0.30)
    para(box.text_frame, "途虎为2026年6月30日门店数；京东养车为2025年末公开口径", 9, False, MUTED, first=True)
    rect(s, ML, top + 2.56, 5.25, 0.012, LINE)
    section_label(s, ML, top + 2.68, 5.25, "途虎的真实数据")
    box = textbox(s, ML, top + 2.98, 5.25, 1.66)
    tf = box.text_frame
    para(tf, "2025年营收164.62亿元、毛利率24.1%、经调整净利7.00亿元（净利率4.3%）；"
             "2026年上半年营收87.78亿元、毛利率降至23.3%、经调整净利2.40亿元、同比下降41.6%。",
         10, False, BODY, first=True, line=1.45)
    rich(tf, [("增收不增利是当前最突出的矛盾。", True, ACCENT)], 10, line=1.45, space_before=4)
    para(tf, "加盟条件：加盟费10—20万元、保证金10万元、管理费4,000—8,000元/月、利润抽成10%；"
             "300㎡标准店建店约90万元。", 10, False, BODY, space_before=4, line=1.45)

    x2 = ML + 5.78
    section_label(s, x2, top + 0.12, 5.72, "护城河在哪一头？")
    rows = [
        ["维度", "途虎 / 京东", "我司"],
        ["核心资产", "县域密度×仓配（32区域仓＋662前置仓）", "4S级钣喷、诊断与三电能力"],
        ["扩张方式", "加盟收编，靠流量与标准化", "并购整合与自有物业改造"],
        ["盈利来源", "供应链差价＋加盟服务费", "工时＋配件＋事故车"],
        ["可复制性", "低（需十年与数十亿）", "高（区域型、边际投入低）"],
    ]
    table(s, x2, top + 0.46, 5.72, rows, [1.15, 2.75, 2.35], header_h=0.38, row_h=0.52,
          fs=9.5, head_fs=9.5)
    rect(s, x2, top + 3.28, 5.72, 1.36, NAVY)
    box = textbox(s, x2 + 0.28, top + 3.44, 5.16, 1.06)
    tf = box.text_frame
    para(tf, "结论", 10, True, GOLD, first=True)
    para(tf, "不要复制途虎的规模，要复制它的方法：价格透明、标准工时、全国联保、高频引流。"
             "规模用区域密度换，不用门店数量换。", 11, False, WHITE, space_before=4, line=1.5)
    footer(s, page)
    notes(s, "对标页（55秒）。左边这张图是有意做成这样的：8,825、4,000、6。"
             "差距就是结论——这不是努力能补的，是十年和数十亿的资本开支。"
             "但途虎自己也在增收不增利，2026上半年经调整净利下降41.6%。"
             "所以正确的姿势是学方法不学规模：价格透明、标准工时、高频引流，规模用区域密度换。")

    # ================= 17 客户流失 =================
    page += 1
    s = blank(prs)
    top = header(s, "后市场 · 时机", "客户流失发生在质保期内，不是出保之后",
                 "这一条推翻了「等客户出保再争取」的传统假设")
    nums = [("89.9%", "有非授权渠道体验的车主中，首次体验发生在质保期内，同比+5.2个百分点"),
            ("60%", "车主在维保前直接跳过授权店，授权体系不再是默认选项"),
            ("70%→60%", "4S体系售后市场份额十年变化，且仍在下降"),
            ("1.5万家", "2020—2025年退网4S店数量，其中2025年4,000家")]
    cw7 = 2.80
    for i, (v, lb) in enumerate(nums):
        x = ML + i * (cw7 + 0.21)
        rect(s, x, top + 0.12, cw7, 1.58, LIGHT)
        box = textbox(s, x + 0.24, top + 0.28, cw7 - 0.45, 0.50)
        para(box.text_frame, v, 25, True, ACCENT if i < 2 else NAVY, first=True, line=1.0)
        box = textbox(s, x + 0.24, top + 0.84, cw7 - 0.45, 0.78)
        para(box.text_frame, lb, 9.5, False, BODY, first=True, line=1.38)
    y2 = top + 1.92
    section_label(s, ML, y2, 6.40, "市场底盘：机会存在，但需求结构在变")
    items = [("1.15万亿元", "2025年汽车维保市场产值"),
             ("904亿元", "新能源维保产值，占后市场比重由1%升至8%"),
             ("8.2年 / 1.8年", "燃油车与新能源车平均车龄——出保客源在燃油车，三电需求尚未释放")]
    cy = y2 + 0.34
    for k, v in items:
        box = textbox(s, ML, cy, 6.40, 0.58)
        rich(box.text_frame, [("▏", False, ACCENT), (k + "　", True, NAVY), (v, False, BODY)],
             10.5, first=True, line=1.42)
        cy += 0.60

    x2 = ML + 6.72
    rect(s, x2, y2, 4.78, 1.66, PALE)
    rect(s, x2, y2, 0.05, 1.66, ACCENT)
    box = textbox(s, x2 + 0.26, y2 + 0.16, 4.25, 0.28)
    para(box.text_frame, "对策略的直接修正", 10.5, True, ACCENT, first=True)
    box = textbox(s, x2 + 0.26, y2 + 0.46, 4.25, 1.06)
    para(box.text_frame, "靠等客户出保获得客源的策略已经失效。必须主动触达，"
                         "并用高频轻业务（保养、轮胎、洗美）作为流量入口。",
         11, False, RGBColor(0x33, 0x3D, 0x47), first=True, line=1.5)
    rect(s, ML, top + 4.18, CW, 0.58, NAVY)
    box = textbox(s, ML + 0.30, top + 4.31, CW - 0.60, 0.34)
    rich(box.text_frame, [("由此得到的结论　", True, GOLD),
                          ("后市场的胜负手不在「等客户流失之后去争取」，而在「客户流失之前建立触点」——"
                           "这是区域「1+N」卫星店模式的战略前提。", False, RGBColor(0xD5, 0xDF, 0xE8))],
         11.5, first=True)
    footer(s, page)
    notes(s, "这一页是全章最有冲击力的数据（45秒）。我们原以为4S流失是出保后的事，"
             "但J.D. Power 2026年的研究说：有非授权渠道体验的车主里，89.9%第一次体验发生在质保期内。"
             "也就是说客户还没出保就走了。这直接推翻了等出保再抢的传统思路。"
             "下面一行是底盘数据：1.15万亿的维保市场，新能源维保904亿占8%，机会在，但要选对入口。")

    # ================= 18 区域1+N =================
    page += 1
    s = blank(prs)
    top = header(s, "后市场 · 模型", "区域「1+N」：中心店复用能力，卫星店做密度",
                 "以长沙为单元做密度，不追求全国网络")
    rect(s, ML, top + 0.12, 5.45, 3.46, LIGHT)
    cx, cy0 = ML + 2.72, top + 1.66
    rect(s, cx - 1.34, cy0 - 1.34, 2.68, 2.68, None, line=RGBColor(0xC3, 0xCF, 0xDA),
         line_w=1.0, shape=MSO_SHAPE.OVAL, dash=MSO_LINE.DASH)
    center = rect(s, cx - 0.74, cy0 - 0.44, 1.48, 0.88, NAVY, shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    label_shape(center, ["中心店", "钣喷·三电·大修"], 8.5, WHITE)
    for dx, dy in [(-1.22, -1.22), (1.00, -1.24), (-1.24, 0.80), (0.98, 0.86), (0.02, 1.26)]:
        sat = rect(s, cx + dx - 0.23, cy0 + dy - 0.23, 0.46, 0.46, WHITE, line=ACCENT, line_w=1.0,
                   shape=MSO_SHAPE.OVAL)
        label_shape(sat, ["N"], 8.5, ACCENT)
    box = textbox(s, ML + 0.20, top + 3.06, 5.05, 0.40)
    para(box.text_frame, "卫星店：保养·轮胎·洗美·快修，3—5公里半径，向中心店导流大修与事故车",
         9, False, MUTED, first=True, line=1.35)

    x2 = ML + 5.75
    section_label(s, x2, top + 0.12, 5.75, "卫星店单店模型（300㎡、3—4工位）")
    rows = [
        ["项目", "保守", "中性", "乐观"],
        ["合计投入", "90万", "90万", "90万"],
        ["月均产值", "13万", "18万", "24万"],
        ["月净利", "0.4万", "3.0万", "5.7万"],
        ["静态回收期", "不具备投资价值", "约30个月", "约16个月"],
    ]
    table(s, x2, top + 0.46, 5.75, rows, [1.55, 1.65, 1.20, 1.20], header_h=0.38, row_h=0.48,
          fs=10, head_fs=10,
          align=[PP_ALIGN.LEFT, PP_ALIGN.CENTER, PP_ALIGN.CENTER, PP_ALIGN.CENTER])
    box = textbox(s, x2, top + 2.86, 5.75, 0.28)
    para(box.text_frame, "假设：租金1.8万/月、人工4人合计4.0万/月、水电0.6万/月、综合毛利率52%",
         8.5, False, MUTED, first=True)
    box = textbox(s, x2, top + 3.16, 5.75, 0.30)
    rich(box.text_frame, [("保守情形月净利仅0.4万元——", True, ACCENT),
                          ("选址与租金是生死线", True, NAVY)], 11, first=True)
    cy = top + 3.54
    for tag, body in [("红线一", "不碰质保期内三电"),
                      ("红线二", "独立法人·独立品牌·不与授权店同址"),
                      ("红线三", "配件标识清晰、如实告知")]:
        box = textbox(s, x2, cy, 5.75, 0.30)
        rich(box.text_frame, [("· ", True, ACCENT), (tag + "　", True, NAVY), (body, False, BODY)],
             10, first=True)
        cy += 0.32
    footer(s, page)
    notes(s, "模型页（60秒）。左边是结构：一个中心店，五个左右卫星店，3到5公里半径。"
             "关键是中心店的能力是现成的——钣喷、三电、大修，公司已经有，边际投入几乎为零。"
             "右边是测算，请注意保守那一列：月净利只有0.4万元。所以这是一门慢生意，"
             "对租金极其敏感，必须用自有物业。下面三条红线是合规底线，尤其不碰质保期内三电。")

    # ================= 19 统一框架 =================
    page += 1
    s = blank(prs)
    top = header(s, "统一框架", "把授权变成能力：三条线其实是同一件事",
                 "授权可以被收回，能力不能")
    tri = [("服务能力", "4S级钣喷、诊断、三电检测；技术团队与标准流程",
            "后市场连锁的地基；海外售后网络的输出内容", ACCENT, ML),
           ("资产能力", "四处自建物业；低成本场地供给与厂家建店补贴",
            "并购整合的筹码；卫星店低成本选址的来源", NAVY, ML + 4.04),
           ("渠道能力", "长沙区域网点密度、客户基盘、政企与国企资质",
            "向市州复制的基础；与厂家谈区域独家的依据", GREEN, ML + 8.08)]
    cw8 = 3.75
    for tag, desc, use, color, x in tri:
        rect(s, x, top + 0.14, cw8, 2.62, LIGHT)
        rect(s, x, top + 0.14, cw8, 0.05, color)
        box = textbox(s, x + 0.26, top + 0.34, cw8 - 0.52, 0.34)
        para(box.text_frame, tag, 16, True, NAVY, first=True)
        box = textbox(s, x + 0.26, top + 0.76, cw8 - 0.52, 0.72)
        para(box.text_frame, desc, 10.5, False, BODY, first=True, line=1.48)
        rect(s, x + 0.26, top + 1.56, cw8 - 0.52, 0.008, LINE)
        box = textbox(s, x + 0.26, top + 1.68, cw8 - 0.52, 0.86)
        para(box.text_frame, use, 10, False, color, first=True, line=1.48)
    rect(s, ML, top + 2.94, CW, 0.78, NAVY)
    box = textbox(s, ML + 0.32, top + 3.12, CW - 0.64, 0.44)
    para(box.text_frame, "服务能力 × 资产能力 × 渠道能力　＝　脱离单一厂家仍能生存的经营体系",
         15.5, True, WHITE, first=True)
    y2 = top + 3.90
    warn = [("只做海外不做后市场", "就是纯贸易商，随时可被替换"),
            ("只做后市场不做海外", "永远困在单一厂家的授权体系内"),
            ("换掉主品牌", "前两者的基础都要推倒重来")]
    cw9 = 3.75
    for i, (head, body) in enumerate(warn):
        x = ML + i * (cw9 + 0.28)
        box = textbox(s, x, y2, cw9, 0.58)
        tf = box.text_frame
        rich(tf, [("✕ ", True, ACCENT), (head, True, NAVY)], 11, first=True)
        p = tf.add_paragraph()
        p.line_spacing = 1.3
        r = p.add_run()
        r.text = body
        style(r, 9.5, False, MUTED)
    footer(s, page)
    notes(s, "这是全场的收束（55秒）。三种能力不是并列关系，是相乘关系。"
             "服务能力来自售后和技术团队，资产能力来自四处自建物业，渠道能力来自长沙的区域密度和国企资质。"
             "下面三个如果，是反面论证：任意单独做一条，都会退回到某个死局里。"
             "所以我们的结论不是三个都做，而是三个互为条件。")

    # ================= 20 路线图 =================
    page += 1
    s = blank(prs)
    top = header(s, "实施路线图", "2027—2030：四阶段、两个里程碑",
                 "节奏原则：先长沙后市州，先服务后授权，当年承接、次年盈利")
    phases = [("2027 上半年", "打地基", ACCENT,
               ["补齐3名二手车鉴定评估师并完成备案", "与奇瑞国际业务部门建立售后对接", "后市场启动1—2个试点卫星店"]),
              ("2027", "首单出海", NAVY_SOFT,
               ["完成首单二手车出口，跑通报关与收汇", "落地海湾或东南亚首个备件仓", "建立国别风险与汇率跟踪机制"]),
              ("2028", "区域成网", GREEN,
               ["长沙形成2—3个中心店＋8—12个卫星店", "第二个海外服务网点落地", "完成品牌配置的动态复评"]),
              ("2028—2030", "升级", GOLD,
               ["海外由服务网络升级为区域授权", "后市场升级为独立品牌并向省外轻资产输出", "年销万台、营收9亿元目标兑现"])]
    cw10 = 2.86
    for i, (period, title, color, items) in enumerate(phases):
        x = ML + i * (cw10 + 0.24)
        rect(s, x, top + 0.14, cw10, 0.60, color)
        box = textbox(s, x + 0.18, top + 0.20, cw10 - 0.36, 0.24)
        para(box.text_frame, period, 9.5, True, WHITE, first=True)
        box = textbox(s, x + 0.18, top + 0.42, cw10 - 0.36, 0.26)
        para(box.text_frame, title, 12.5, True, WHITE, first=True)
        rect(s, x, top + 0.74, cw10, 2.42, LIGHT)
        cy = top + 0.90
        for it in items:
            box = textbox(s, x + 0.18, cy, cw10 - 0.36, 0.72)
            rich(box.text_frame, [("· ", True, color), (it, False, BODY)], 9.5, first=True, line=1.38)
            cy += 0.74
    y2 = top + 3.30
    section_label(s, ML, y2, 6.30, "需要决策的四件事")
    dec = ["海外业务是否列为新增长极、投入上限多少", "后市场是否独立设事业部或子公司",
           "首个试点店选址与预算", "二手车出口由现有主体还是新设主体开展"]
    for i, d in enumerate(dec):
        col = i % 2
        row = i // 2
        box = textbox(s, ML + col * 3.15, y2 + 0.32 + row * 0.34, 3.10, 0.30)
        rich(box.text_frame, [("0%d　" % (i + 1), True, ACCENT), (d, False, BODY)], 10, first=True)
    x2 = ML + 6.55
    rect(s, x2, y2, 4.95, 1.30, PALE)
    rect(s, x2, y2, 0.05, 1.30, ACCENT)
    box = textbox(s, x2 + 0.26, y2 + 0.14, 4.45, 0.26)
    para(box.text_frame, "节奏纪律", 10, True, ACCENT, first=True)
    box = textbox(s, x2 + 0.26, y2 + 0.42, 4.45, 0.80)
    para(box.text_frame, "不设开店数量指标，只设单店盈利指标；海外不以销量考核，只考核网点与备件可得率；"
                         "任何扩张以当年承接、次年盈利为前置条件。",
         10, False, RGBColor(0x33, 0x3D, 0x47), first=True, line=1.45)
    footer(s, page)
    notes(s, "路线图（45秒）。四阶段两个里程碑：2027年是首单出海，2028年是区域成网。"
             "下面四项是真正要拍板的事，不是研究结论。"
             "右边节奏纪律这一条建议单独讲——这是我们跟多数转型方案的区别：不设开店数量指标，只设单店盈利指标。")

    # ================= 21 风险与假设 =================
    page += 1
    s = blank(prs)
    top = header(s, "严谨性说明", "五条风险、五个待验证假设",
                 "研究的边界与结论同等重要——以下事项未取得公开数据，需业务部门核实")
    section_label(s, ML, top + 0.12, 5.85, "主要风险与对冲")
    risks = [("海外政治与合规", "单一国别≤50%，出口信用保险，国别风险跟踪"),
             ("汇率敞口", "报价周期匹配收款周期，长周期做远期结汇"),
             ("厂家关系", "不碰质保期内三电，独立法人独立品牌，主动报备"),
             ("后市场投资", "不用市场价租铺，优先自有物业，试点跑通再复制"),
             ("二手车政策收紧", "以合规与售后能力为核心竞争力，不靠价差")]
    cy = top + 0.48
    for head, body in risks:
        rect(s, ML, cy, 5.85, 0.58, LIGHT)
        box = textbox(s, ML + 0.20, cy + 0.06, 5.45, 0.46)
        rich(box.text_frame, [(head + "　", True, NAVY), (body, False, BODY)], 9.5, first=True,
             line=1.32)
        cy += 0.64

    x2 = ML + 6.30
    section_label(s, x2, top + 0.12, 5.25, "待验证假设（决定结论是否成立）", ACCENT)
    assumptions = ["四处自建物业的面积、临街条件与租约剩余年限——决定后市场成本基础",
                   "现有团队持新能源维修资质人数——决定三电业务能否启动",
                   "福特授权合同剩余期限——决定售后基盘的稳定性",
                   "奇瑞对海外业务的正式态度：是否出具《确认书》、是否开放备件渠道",
                   "2025年售后毛利率45%的工时／配件构成——决定单店模型校准"]
    cy = top + 0.48
    for a in assumptions:
        box = textbox(s, x2, cy, 5.25, 0.60)
        rich(box.text_frame, [("? ", True, ACCENT), (a, False, BODY)], 10, first=True, line=1.40)
        cy += 0.62
    rect(s, x2, top + 3.70, 5.25, 0.012, LINE)
    box = textbox(s, x2, top + 3.84, 5.25, 0.86)
    para(box.text_frame, "数据口径：政策与行业数据标注来源与时间；关税与海外销量为工作台已核验数据；"
                         "渠道锁定判断、市场选择与单店测算为本研究判断，非官方口径。",
         9, False, MUTED, first=True, line=1.42)
    footer(s, page)
    notes(s, "严谨性页（35秒）。投研里最容易被扣分的是把判断说成事实。"
             "所以我把五条风险和五个待验证假设都列出来，特别是右边五个问号——"
             "这些数据我们拿不到，但它们决定了结论是否成立。这是研究的边界，也是下一步工作的清单。")

    # ================= 22 结论 =================
    page += 1
    s = blank(prs, NAVY)
    rect(s, 0, 0, PW, 0.10, ACCENT)
    box = textbox(s, ML, 0.62, CW, 0.28)
    para(box.text_frame, "结论", 11.5, True, GOLD, first=True)
    box = textbox(s, ML, 0.92, CW, 0.66)
    para(box.text_frame, "四句话，一个提醒", 32, True, WHITE, first=True, line=1.2)
    rect(s, ML, 1.78, 1.2, 0.05, GOLD)
    concl = [("01", "出海以售后为矛",
              "政策已把售后能力写进出口许可证。以二手车出口开局、以海外服务网络立身、以区域授权收官，是唯一在资金与审批周期内可行的顺序。"),
             ("02", "品牌不换",
              "奇瑞的低单店效率正是并购定价的基础。单押风险用品牌内分层、业务对冲、授权对冲三条路径化解，不用更换主品牌。"),
             ("03", "后市场做区域不做全国",
              "以中心店复用现有钣喷与三电能力，卫星店做社区密度。不复制途虎的规模，只复制它的方法。"),
             ("04", "三者互为条件",
              "服务能力、资产能力、渠道能力相乘，构成脱离单一厂家仍能生存的经营体系——这是估值的底层变化。")]
    cy = 2.02
    for num, head, body in concl:
        box = textbox(s, ML, cy, 0.60, 0.38)
        para(box.text_frame, num, 14, True, GOLD, first=True)
        box = textbox(s, ML + 0.66, cy - 0.02, 4.10, 0.40)
        para(box.text_frame, head, 15, True, WHITE, first=True)
        box = textbox(s, ML + 4.85, cy - 0.02, 6.95, 0.78)
        para(box.text_frame, body, 10, False, ON_DARK, first=True, line=1.45)
        cy += 0.96
    rect(s, ML, 6.02, CW, 0.80, BAND)
    box = textbox(s, ML + 0.32, 6.16, CW - 0.64, 0.28)
    rich(box.text_frame, [("一个提醒　", True, GOLD),
                          ("保守情形下卫星店月净利仅0.4万元——这是一门需要三到五年耐心和能力积累的生意，不是速效药。",
                           False, RGBColor(0xD5, 0xDF, 0xE8))], 11.5, first=True)
    box = textbox(s, ML, 7.04, CW, 0.26)
    para(box.text_frame, "汇报完毕，请评委指正　｜　数据来源：政策原文、CADA与中汽协统计、上市公司年报、工作台核验数据",
         9, False, RGBColor(0x6F, 0x86, 0x9B), first=True)
    notes(s, "收尾（40秒）。四句话对应三个命题加一个总的框架。"
             "最后这个提醒很重要，也是我们跟很多转型方案不同的地方：我们不承诺这是一门快生意。"
             "保守情形下月净利0.4万，需要三到五年。讲完这句停一下，然后答辩。")

    out = os.path.join("reports", "汽车经销商第二增长曲线-投研比赛-2026-12.pptx")
    os.makedirs("reports", exist_ok=True)
    prs.save(out)
    print("saved", out, "slides", len(prs.slides))


if __name__ == "__main__":
    build()
