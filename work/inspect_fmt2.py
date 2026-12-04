from docx import Document
p=r"C:\Users\Administrator\xwechat_files\wxid_imynuwsz3uft22_e7ce\msg\file\2026-12\（二稿）关于设立存量资产盘活专项基金的研究报告 (2)(1).docx"
d=Document(p)
out=[]
for i,para in enumerate(d.paragraphs):
    xml=para._p.xml
    has_img = "graphic" in xml or "blip" in xml
    if has_img or (i>=30 and i<=48):
        out.append(f"[{i}] img={has_img} align={para.paragraph_format.alignment} ls={para.paragraph_format.line_spacing} text={para.text[:50]}")
        if has_img:
            out.append(xml[:1500])
out.append("== FOOTER ==")
sec=d.sections[0]
out.append(str(sec.footer.is_linked_to_previous))
out.append(sec.footer._element.xml[:3000])
out.append("== sectPr ==")
out.append(d.element.body.sectPr.xml[:2000])
open(r"C:\Users\Administrator\Desktop\dsh_policy\work\fmt_boss2.txt","w",encoding="utf-8").write("\n".join(out))
print('ok')
