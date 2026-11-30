# -*- coding: utf-8 -*-
"""解析 KBA FZ 10.1（乘用车按品牌与车型系列的新注册量）品牌汇总行。

用法：
  python kba_brands.py --xlsx path.xlsx [--month 2026-10]

输出 JSON：
  {"month": "2026-10", "source": "...", "brands": [{"brand":"BYD","month":5173,"ytd":47961}]}

KBA 表格结构（FZ 10.1）：
  A=Marke  B=Modellreihe  C=当月合计  D=年初至今  E=占比
  品牌汇总行形如「BYD ZUSAMMEN」，此时 B 列为空、C/D 即品牌口径。
"""
import argparse
import json
import re
import sys

from openpyxl import load_workbook

MONTHS = {
    "januar": 1, "februar": 2, "märz": 3, "april": 4, "mai": 5, "juni": 6,
    "juli": 7, "august": 8, "september": 9, "oktober": 10, "november": 11, "dezember": 12,
}


def detect_month(workbook):
    sheet = workbook["Deckblatt"] if "Deckblatt" in workbook.sheetnames else workbook[workbook.sheetnames[0]]
    text = " ".join(str(cell) for row in sheet.iter_rows(values_only=True) for cell in row if cell)
    match = re.search(
        r"(Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s+(\d{4})",
        text,
        re.IGNORECASE,
    )
    if not match:
        return None
    month = MONTHS[match.group(1).lower()]
    return f"{match.group(2)}-{month:02d}"


def to_number(value):
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return int(round(value))
    text = str(value).strip()
    if text in ("", "-", ".", "/", "X", "()"):
        return None
    try:
        return int(round(float(text.replace(".", "").replace(",", "."))))
    except ValueError:
        return None


def parse(xlsx_path):
    workbook = load_workbook(xlsx_path, data_only=True)
    month = detect_month(workbook)

    sheet_name = next((name for name in workbook.sheetnames if name.startswith("FZ 10.1")), None)
    if sheet_name is None:
        sheet_name = next((name for name in workbook.sheetnames if "10.1" in name), None)
    if sheet_name is None:
        raise RuntimeError("找不到 FZ 10.1 明细表，工作表为：" + ", ".join(workbook.sheetnames))

    sheet = workbook[sheet_name]
    brands = []
    for row in sheet.iter_rows(min_row=9, values_only=True):
        if not row:
            continue
        cells = list(row)
        # KBA 导出表在 A 列可能留空，品牌名不固定在第 0 列，这里按内容定位汇总行
        label_index = None
        for index, cell in enumerate(cells[:4]):
            if cell is None:
                continue
            if re.search(r"ZUSAMMEN\s*$", str(cell), re.IGNORECASE):
                label_index = index
                break
        if label_index is None:
            continue
        label = str(cells[label_index]).strip()
        # 汇总行的车型列应为空，否则是具体车型行
        following = cells[label_index + 1] if label_index + 1 < len(cells) else None
        if following not in (None, ""):
            continue
        numbers = []
        # 固定偏移：label 之后依次是「车型列（空）→ 当月 → 年初至今」，不能用「取两个数字」代替，
        # 否则当月为 '-' 时会把年初至今误当成当月。
        month_value = to_number(cells[label_index + 2]) if label_index + 2 < len(cells) else None
        ytd_value = to_number(cells[label_index + 3]) if label_index + 3 < len(cells) else None
        brand = re.sub(r"\s*ZUSAMMEN\s*$", "", label, flags=re.IGNORECASE).strip()
        if not brand:
            continue
        brands.append({"brand": brand, "month": month_value, "ytd": ytd_value})

    total = None
    for row in sheet.iter_rows(min_row=9, values_only=True):
        cells = list(row)
        for index, cell in enumerate(cells[:3]):
            if cell is None:
                continue
            if re.search(r"NEUZULASSUNGEN\s+INSGESAMT|INSGESAMT", str(cell), re.IGNORECASE):
                total = to_number(cells[3]) if index + 3 < len(cells) else None
                break
        if total is not None:
            break
    return {"month": month, "brands": brands, "sheet": sheet_name, "total": total}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--xlsx", required=True)
    parser.add_argument("--month", default=None)
    args = parser.parse_args()

    result = parse(args.xlsx)
    result["month"] = args.month or result.get("month")
    json.dump(result, sys.stdout, ensure_ascii=False)


if __name__ == "__main__":
    main()