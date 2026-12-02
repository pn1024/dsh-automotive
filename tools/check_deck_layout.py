# -*- coding: utf-8 -*-
"""无渲染器时的 PPT 版式风险检查。

powerpoint 的文本框是固定尺寸，文字溢出不报错。此脚本按字宽估算每段所需
行数与高度，与文本框高度、页面边界、表格行高比较，输出风险清单。

用法：
  python tools/check_deck_layout.py reports/xxx.pptx
"""
import math
import sys

from pptx import Presentation
from pptx.util import Emu

EMU_PER_IN = 914400
LINE_FACTOR = 1.22  # 单倍行距的相对行高
SLACK = 1.04  # 允许 4% 估算误差


def em_width(ch):
    """返回字符宽度（以 em 为单位）。"""
    return 0.55 if ord(ch) < 128 else 1.0


def measure(tf, width_in):
    """估算文本所需高度（英寸）。"""
    if not tf.text.strip():
        return 0.0
    total = 0.0
    for p in tf.paragraphs:
        text = "".join(r.text for r in p.runs)
        if not text:
            total += 0.10
            continue
        size = None
        for r in p.runs:
            if r.font.size is not None:
                size = r.font.size.pt
                break
        size = size or 12.0
        em = size / 72.0
        usable = max(width_in - 0.02, 0.2)
        capacity = usable / em
        cost = sum(em_width(c) for c in text)
        lines = max(1, math.ceil(cost / capacity))
        ls = p.line_spacing if isinstance(p.line_spacing, float) else 1.0
        total += lines * size * LINE_FACTOR * ls / 72.0
        if p.space_before:
            total += p.space_before.pt / 72.0
    return total


def main(path):
    prs = Presentation(path)
    sw = prs.slide_width / EMU_PER_IN
    sh = prs.slide_height / EMU_PER_IN
    issues = []

    for idx, slide in enumerate(prs.slides, 1):
        for shape in slide.shapes:
            x = shape.left / EMU_PER_IN
            y = shape.top / EMU_PER_IN
            w = shape.width / EMU_PER_IN
            h = shape.height / EMU_PER_IN
            name = (shape.shape_type, shape.name)

            if x < -0.02 or y < -0.02:
                issues.append((idx, "越界(左上)", f"{shape.name} x={x:.2f} y={y:.2f}"))
            if x + w > sw + 0.02:
                issues.append((idx, "越界(右)", f"{shape.name} 右边缘 {x + w:.2f} > {sw:.2f}"))
            if y + h > sh + 0.02:
                issues.append((idx, "越界(下)", f"{shape.name} 下边缘 {y + h:.2f} > {sh:.2f}"))

            if not shape.has_text_frame:
                continue
            tf = shape.text_frame
            if not tf.text.strip():
                continue
            need = measure(tf, w)
            if need > h * SLACK + 0.02:
                issues.append((idx, "文字溢出风险",
                               f"{shape.name} 需 {need:.2f}in 有 {h:.2f}in ｜ {tf.text[:38]!r}"))

        # 表格行高与底部边界
        for shape in slide.shapes:
            if not shape.has_table:
                continue
            tbl = shape.table
            top = shape.top / EMU_PER_IN
            total = 0.0
            col_w = [c.width / EMU_PER_IN for c in tbl.columns]
            for ri, row in enumerate(tbl.rows):
                row_need = row.height / EMU_PER_IN
                for ci, cell in enumerate(row.cells):
                    tf = cell.text_frame
                    if not tf.text.strip():
                        continue
                    need = measure(tf, col_w[ci] - 0.20) + 0.08
                    row_need = max(row_need, need)
                total += row_need
            if top + total > 6.95:
                issues.append((idx, "表格压页脚",
                               f"表 {shape.name} 估算高 {total:.2f}in 起 {top:.2f} → 至 {top + total:.2f}in"))
            elif top + total > 6.86:
                issues.append((idx, "表格贴边",
                               f"表 {shape.name} 至 {top + total:.2f}in"))

    if not issues:
        print("未发现版式风险")
    for idx, kind, detail in issues:
        print(f"P{idx:02d}  {kind}  {detail}")
    print(f"\n合计 {len(issues)} 条；幻灯片 {len(prs.slides)} 页；画布 {sw:.2f}×{sh:.2f}in")


if __name__ == "__main__":
    main(sys.argv[1])
