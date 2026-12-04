s=open(r"C:\Users\Administrator\Desktop\dsh_policy\tools\build_report_docx.py",encoding="utf-8").read()
i=s.index('table(doc, "表4'); j=s.index('table(doc, "表5')
open(r"C:\Users\Administrator\Desktop\dsh_policy\work\t4_check.txt","w",encoding="utf-8").write(s[i:j])
print("ok")
