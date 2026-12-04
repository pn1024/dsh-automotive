from docx import Document
p=r"C:\Users\Administrator\Desktop\dsh_policy\reports\关于汽车产业变局下集团汽车板块盈利路径与业务配置的研究报告.docx"
d=Document(p)
out=[]
for i in (0,1,2,3,4,5):
    para=d.paragraphs[i]
    for r in para.runs[:1]:
        rpr=r._element.rPr
        ea=rpr.rFonts.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}eastAsia') if rpr is not None and rpr.rFonts is not None else None
        out.append(f"[{i}] font={r.font.name}/{ea} size={r.font.size.pt if r.font.size else None} bold={r.bold} text={para.text[:24]}")
t=d.tables[0]
out.append("== tblPr ==")
out.append(t._tbl.tblPr.xml[:1200])
out.append("== grid ==")
out.append(t._tbl.tblGrid.xml[:600])
out.append("== footer ==")
out.append(d.sections[0].footer._element.xml[:1800])
open(r"C:\Users\Administrator\Desktop\dsh_policy\work\check_build.txt","w",encoding="utf-8").write("\n".join(out))
print("ok")
