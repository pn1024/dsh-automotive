from docx import Document
from docx.shared import Pt
p=r"C:\Users\Administrator\xwechat_files\wxid_imynuwsz3uft22_e7ce\msg\file\2026-12\（二稿）关于设立存量资产盘活专项基金的研究报告 (2)(1).docx"
d=Document(p)
out=[]
def desc(r):
    f=r.font
    ea=None
    try:
        rpr=r._element.rPr
        if rpr is not None and rpr.rFonts is not None:
            ea=rpr.rFonts.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}eastAsia')
    except Exception:
        pass
    return f"font={f.name}/{ea} size={f.size.pt if f.size else None} bold={f.bold}"
for i,para in enumerate(d.paragraphs[:20]):
    runs=[desc(r) for r in para.runs[:3]]
    pf=para.paragraph_format
    out.append(f"[{i}] style={para.style.name} align={pf.alignment} first={pf.first_line_indent} before={pf.space_before} after={pf.space_after} ls={pf.line_spacing} rule={pf.line_spacing_rule}")
    out.append("     text="+para.text[:40])
    for r in runs: out.append("     run "+r)
# styles
out.append("== styles ==")
for s in d.styles:
    try:
        f=s.font
        out.append(f"{s.name} :: {f.name} {f.size.pt if f.size else None} bold={f.bold}")
    except Exception:
        pass
# footer
out.append("== footer ==")
sec=d.sections[0]
for para in sec.footer.paragraphs:
    out.append(repr(para.text)+" align="+str(para.paragraph_format.alignment))
    out.append(para._p.xml[:800])
open(r"C:\Users\Administrator\Desktop\dsh_policy\work\fmt_boss.txt","w",encoding="utf-8").write("\n".join(out))
print("ok")
