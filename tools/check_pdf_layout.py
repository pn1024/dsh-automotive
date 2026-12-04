import re
import sys

import pdfplumber

path = sys.argv[1]
pdf = pdfplumber.open(path)
pages = pdf.pages
print("pages:", len(pages))
W = pages[0].width
right_limit = W - 73.7  # 2.6cm in points
left_limit = 79.4
print(f"page width {W:.1f}pt, text box {left_limit:.1f}-{right_limit:.1f}")

caps = []
for i, page in enumerate(pages, 1):
    text = page.extract_text() or ""
    lines = [l.strip() for l in text.split("\n") if l.strip()]
    imgs = page.images
    first = lines[0][:40] if lines else "<empty>"
    last = lines[-1][:40] if lines else "<empty>"
    # overflow check
    over = []
    for ch in page.chars:
        if ch["x1"] > right_limit + 2 or ch["x0"] < left_limit - 2:
            over.append((round(ch["x0"], 1), round(ch["x1"], 1), ch["text"]))
    print(f"p{i:02d} imgs={len(imgs)} lines={len(lines)} chars={len(page.chars)} "
          f"over={len(over)} first='{first}' last='{last}'")
    if over:
        print("      overflow sample:", over[:5])
    for l in lines:
        m = re.match(r"^(图|表)\s*(\d+)\s", l)
        if m:
            caps.append((i, l[:40], len(imgs)))
    # check top-of-page source lines
    if lines and lines[0].startswith("数据来源") and len(imgs) == 0:
        print(f"   !! p{i}: page starts with 数据来源 and has no image")
print("\ncaptions:")
for c in caps:
    print("  ", c)
