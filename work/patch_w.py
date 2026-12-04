path = r"C:\Users\Administrator\Desktop\dsh_policy\tools\build_report_docx.py"
s = open(path, encoding="utf-8").read()
pairs = {
 "[460, 3300, 1240, 3845]": "[700, 3150, 1400, 3595]",
 "[2300, 950, 1450, 1500, 1450, 1195]": "[2250, 1150, 1400, 1450, 1450, 1145]",
 "[1000, 1750, 1650, 1100, 3345]": "[850, 1950, 1850, 1000, 3195]",
}
for a,b in pairs.items():
    assert a in s, a
    s = s.replace(a,b)
open(path,"w",encoding="utf-8").write(s)
print("ok")
