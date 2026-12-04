import sys
import pdfplumber

pdf = pdfplumber.open(sys.argv[1])
out = []
for i, page in enumerate(pdf.pages, 1):
    text = page.extract_text() or ""
    lines = [l.strip() for l in text.split("\n") if l.strip()]
    out.append(f"\n===== PAGE {i} (images={len(page.images)}) =====")
    out.extend(lines)
open(sys.argv[2], "w", encoding="utf-8").write("\n".join(out))
print("ok")