# -*- coding: utf-8 -*-
"""对 md_to_docx.py 生成的报告做公文版式收尾。

md_to_docx.py 只负责正文与表格的字体、行距，本脚本补齐 GB/T 9704 的
版式细节，避免每次手工调整：

1. 页码：单页码居右空一字、双页码居左空一字，数字两侧加一字线，宋体四号；
2. 表题：以「表1　」开头的段落居中、去首行缩进、改用黑体小四；
3. 表注：以「注：」开头的段落改小四仿宋、去首行缩进；
4. 落款：仅含年月（如 2026年12月）的末段右对齐、右空四字。

用法：
  python polish_report_docx.py --docx reports/x.docx
  可加 --out 另存，默认原地覆盖。
"""
import argparse
import re

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Pt

BODY_FONT = "仿宋"
HEI = "黑体"
SONG = "宋体"
CAPTION_SIZE = 12  # 小四
NOTE_SIZE = 12  # 小四
PAGE_SIZE = 14  # 四号

CAPTION_RE = re.compile(r"^表\s*\d+[　 ]")
NOTE_RE = re.compile(r"^注[：:]")
DATE_RE = re.compile(r"^\d{4}\s*年\s*\d{1,2}\s*月$")


def set_font(run, name, size_pt, bold=False):
    run.font.name = name
    run.font.size = Pt(size_pt)
    run.font.bold = bold
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = rpr.makeelement(qn("w:rFonts"), {})
        rpr.append(rfonts)
    rfonts.set(qn("w:eastAsia"), name)


def field_run(paragraph, name):
    """插入域代码（PAGE），Word 打开后自动计算。"""
    run = paragraph.add_run()
    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = f" {name} "
    fld_end = OxmlElement("w:fldChar")
    fld_end.set(qn("w:fldCharType"), "end")
    run._r.append(fld_begin)
    run._r.append(instr)
    run._r.append(fld_end)
    set_font(run, SONG, PAGE_SIZE)


def page_number(paragraph, align):
    """页码格式：— 1 —（数字两侧各一条一字线）。"""
    paragraph.alignment = align
    for text in ("— ", None, " —"):
        if text is None:
            field_run(paragraph, "PAGE")
        else:
            set_font(paragraph.add_run(text), SONG, PAGE_SIZE)


def add_page_numbers(document):
    # 奇偶页分别设置，需先打开 evenAndOddHeaders
    settings = document.settings.element
    if settings.find(qn("w:evenAndOddHeaders")) is None:
        settings.append(OxmlElement("w:evenAndOddHeaders"))

    section = document.sections[0]
    section.footer_distance = Pt(20)

    odd = section.footer
    odd.is_linked_to_previous = False
    page_number(odd.paragraphs[0], WD_ALIGN_PARAGRAPH.RIGHT)

    even = section.even_page_footer
    even.is_linked_to_previous = False
    page_number(even.paragraphs[0], WD_ALIGN_PARAGRAPH.LEFT)


def polish(document):
    for paragraph in document.paragraphs:
        text = paragraph.text.strip()
        if not text:
            continue
        if CAPTION_RE.match(text):
            paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
            paragraph.paragraph_format.first_line_indent = Pt(0)
            for run in paragraph.runs:
                set_font(run, HEI, CAPTION_SIZE)
        elif NOTE_RE.match(text):
            paragraph.paragraph_format.first_line_indent = Pt(0)
            for run in paragraph.runs:
                set_font(run, BODY_FONT, NOTE_SIZE)
        elif DATE_RE.match(text):
            paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
            paragraph.paragraph_format.first_line_indent = Pt(0)
            paragraph.paragraph_format.right_indent = Pt(16 * 4)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--docx", required=True)
    parser.add_argument("--out", default=None)
    args = parser.parse_args()

    document = Document(args.docx)
    polish(document)
    add_page_numbers(document)
    out = args.out or args.docx
    document.save(out)
    print("polished", out)


if __name__ == "__main__":
    main()
