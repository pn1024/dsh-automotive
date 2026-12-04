import pdfplumber
pdf=pdfplumber.open(r"C:\Users\Administrator\Desktop\dsh_policy\work\preview6.pdf")
for i,page in enumerate(pdf.pages,1):
    tabs=page.find_tables()
    for t in tabs:
        x0,top,x1,bottom=t.bbox
        print(f"p{i:02d} table bbox top={top:.0f} bottom={bottom:.0f} height={bottom-top:.0f} rows={len(t.rows)} cols={len(t.columns)}")
