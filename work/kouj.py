import re
s=open(r"C:\Users\Administrator\Desktop\dsh_policy\tools\build_report_docx.py",encoding="utf-8").read()
for m in re.finditer("口径", s):
    a=max(0,m.start()-40); b=min(len(s),m.end()+40)
    print("...", s[a:b].replace("\n"," "))
print("count", s.count("口径"))
