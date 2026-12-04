import json
d=json.load(open(r"auto-policy-plugin\data\policies.json",encoding="utf-8"))
ids=["P-GOV-2179767153","P-GOV-1850435295","P-GOV-3942756006","P-GOV-2627159737","P-HN-1518728306","P-REL-1822678281","P-GOV-3766394060","P-REL-993407807"]
m={p["id"]:p for p in d["policies"]}
out=[]
for i in ids:
    p=m.get(i)
    if not p: out.append("MISSING "+i); continue
    out.append("="*70)
    out.append(f"{p['id']} | {p['publishDate']} | {p.get('docNo')} | {p.get('issuer')} | {p['title']}")
    out.append("summary: "+str(p.get("summary"))[:1500])
    c=(p.get("content") or "")
    c=c.replace("<html>"," ")
    out.append("content[:2500]: "+c[:2500].replace("\n"," "))
open(r"work\policies_key.txt","w",encoding="utf-8").write("\n".join(out))
print("ok")
