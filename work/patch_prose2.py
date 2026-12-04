path = r"C:\Users\Administrator\Desktop\dsh_policy\tools\build_report_docx.py"
s = open(path, encoding="utf-8").read()
pairs = [
  ("养活团队，用窗口最紧的业务争取授权", "覆盖固定成本，用窗口最紧的业务争取授权"),
  ("地面服务节点。集团的位置是做补位者，", "地面服务节点。集团的目标位置就在这里，"),
  ('"不是做第四类玩家。集团有奇瑞二十年的合作关系', '"以补位方式进入，不另设一类主体。集团有奇瑞二十年的合作关系'),
]
for a,b in pairs:
    assert a in s, a
    s = s.replace(a,b)
open(path,"w",encoding="utf-8").write(s)
print("ok")
