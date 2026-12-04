from docx import Document
p=r"C:\Users\Administrator\xwechat_files\wxid_imynuwsz3uft22_e7ce\msg\file\2026-12\（二稿）关于设立存量资产盘活专项基金的研究报告 (2)(1).docx"
d=Document(p)
out=[]
for i,para in enumerate(d.paragraphs):
    if para.text.strip().startswith("图"):
        out.append(f"[{i}] {para.text[:40]} align={para.paragraph_format.alignment} before={para.paragraph_format.space_before} after={para.paragraph_format.space_after} ls={para.paragraph_format.line_spacing}")
        for r in para.runs[:2]:
            rpr=r._element.rPr
            ea=rpr.rFonts.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}eastAsia') if rpr is not None and rpr.rFonts is not None else None
            out.append(f"    run font={r.font.name}/{ea} size={r.font.size.pt if r.font.size else None} bold={r.bold}")
t=d.tables[0]
out.append("== table xml head ==")
out.append(t._tbl.xml[:2500])
out.append("== cell font ==")
c=t.rows[0].cells[0]
for para in c.paragraphs:
    for r in para.runs[:2]:
        rpr=r._element.rPr
        ea=rpr.rFonts.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}eastAsia') if rpr is not None and rpr.rFonts is not None else None
        out.append(f"  cell run font={r.font.name}/{ea} size={r.font.size.pt if r.font.size else None} bold={r.bold}")
c2=t.rows[1].cells[1]
for para in c2.paragraphs:
    out.append(f"  para align={para.paragraph_format.alignment} ls={para.paragraph_format.line_spacing}")
    for r in para.runs[:1]:
        rpr=r._element.rPr
        ea=rpr.rFonts.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}eastAsia') if rpr is not None and rpr.rFonts is not None else None
        out.append(f"  cell run font={r.font.name}/{ea} size={r.font.size.pt if r.font.size else None} bold={r.bold}")
open(r"C:\Users\Administrator\Desktop\dsh_policy\work\fmt_tbl.txt","w",encoding="utf-8").write("\n".join(out))
print("ok")
