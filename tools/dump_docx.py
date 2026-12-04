import sys
from docx import Document
from docx.table import Table
from docx.text.paragraph import Paragraph
from docx.oxml.ns import qn


def iter_block_items(parent):
    body = parent.element.body
    for child in body.iterchildren():
        if child.tag == qn('w:p'):
            yield Paragraph(child, parent)
        elif child.tag == qn('w:tbl'):
            yield Table(child, parent)


def dump(path, out):
    d = Document(path)
    lines = []
    lines.append(f"# FILE: {path}")
    lines.append(f"paras={len(d.paragraphs)} tables={len(d.tables)} inline_shapes={len(d.inline_shapes)} sections={len(d.sections)}")
    for s in d.sections:
        lines.append(f"page={s.page_width}x{s.page_height} margins L{s.left_margin} R{s.right_margin} T{s.top_margin} B{s.bottom_margin}")
    ti = 0
    for block in iter_block_items(d):
        if isinstance(block, Paragraph):
            t = block.text.replace('\xa0', ' ').rstrip()
            if t.strip():
                lines.append(f"[P][{block.style.name}][{block.paragraph_format.alignment}] {t}")
        else:
            ti += 1
            lines.append(f"[TABLE {ti}] rows={len(block.rows)} cols={len(block.columns)}")
            for r in block.rows:
                cells = []
                for c in r.cells:
                    cells.append(c.text.replace('\xa0', ' ').replace('\n', ' / ').strip())
                lines.append("  | " + " | ".join(cells))
    with open(out, 'w', encoding='utf-8') as f:
        f.write("\n".join(lines))
    print("written", out, len(lines))


if __name__ == '__main__':
    dump(sys.argv[1], sys.argv[2])