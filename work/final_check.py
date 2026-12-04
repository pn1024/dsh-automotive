from docx import Document
from docx.oxml.ns import qn
p=r"C:\Users\Administrator\Desktop\dsh_policy\reports\关于汽车产业变局下集团汽车板块盈利路径与业务配置的研究报告.docx"
d=Document(p)
print("paras", len(d.paragraphs), "tables", len(d.tables), "images", len(d.inline_shapes))
sec=d.sections[0]
print("page", sec.page_width.cm, sec.page_height.cm, "margins", sec.top_margin.cm, sec.bottom_margin.cm, sec.left_margin.cm, sec.right_margin.cm)
print("footer xml has PAGE:", 'PAGE' in sec.footer._element.xml)
# sample run fonts
for i in (0,3,4,5):
    para=d.paragraphs[i]
    r=para.runs[0]
    ea=r._element.rPr.rFonts.get(qn('w:eastAsia'))
    print(i, r.font.name, ea, r.font.size.pt if r.font.size else None, para.paragraph_format.line_spacing, para.text[:18].replace("\n","/"))
# table column widths of table 4
t=d.tables[4]
print("tbl4 cols", [c.width.twips if c.width else None for c in t.columns])
print("tblPr", [c.tag.split('}')[1] for c in t._tbl.tblPr])
# check image widths
print("img widths cm", [round(s.width.cm,2) for s in d.inline_shapes])
print("core", d.core_properties.title, "|", d.core_properties.author)
