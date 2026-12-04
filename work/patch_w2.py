path = r"C:\Users\Administrator\Desktop\dsh_policy\tools\build_report_docx.py"
s = open(path, encoding="utf-8").read()
a = "[1500, 2000, 2150, 3195]"
b = "[1700, 2000, 2150, 2995]"
assert a in s
s = s.replace(a, b)
open(path, "w", encoding="utf-8").write(s)
print("ok")
