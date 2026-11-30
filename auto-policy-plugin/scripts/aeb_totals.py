# -*- coding: utf-8 -*-
"""解析 AEB 月度新闻稿 PDF，提取俄罗斯汽车市场总量。

AEB 自 2022 年后不再公布分品牌明细，只发市场总量新闻稿：
  「total sales ... amounted to 133,824 units」    —— AEB 口径
  「market volume ... 136,806 vehicles, ... 19.9% decrease」 —— PPK 口径与同比
  「in the first ten months ... 1,104,797 units ... increased by 1.1%」 —— 累计

用法：python aeb_totals.py --pdf path.pdf
输出：{"month": "2026-10", "aeb": 133824, "ppk": 136806, "yoy": -19.9, "ytd": 1104797, "ytdYoy": 1.1}
"""
import argparse
import json
import re
import sys

import pdfplumber

MONTHS = {
    "january": 1, "february": 2, "march": 3, "april": 4, "may": 5, "june": 6,
    "july": 7, "august": 8, "september": 9, "october": 10, "november": 11, "december": 12,
}


def to_int(text):
    if not text:
        return None
    cleaned = re.sub(r"[^0-9]", "", text)
    return int(cleaned) if cleaned else None


def parse(pdf_path):
    with pdfplumber.open(pdf_path) as pdf:
        text = "\n".join((page.extract_text() or "") for page in pdf.pages)
    text = re.sub(r"\s+", " ", text)

    month_match = re.search(
        r"(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})",
        text,
    )
    month = None
    if month_match:
        month = f"{month_match.group(2)}-{MONTHS[month_match.group(1).lower()]:02d}"

    aeb = None
    match = re.search(r"total sales of new passenger cars and light commercial vehicles in [A-Za-z,\s]*?(\d{1,3}(?:,\d{3})*|\d+) units", text)
    if not match:
        match = re.search(r"total sales of new passenger cars and light\s+commercial vehicles.*?amounted to\s*([\d,]+)", text)
    if match:
        aeb = to_int(match.group(1))

    ppk = None
    yoy = None
    match = re.search(r"market volume[^.]*?amounted to\s*([\d,]+)\s*vehicles?,\s*representing a\s*(-?\d+(?:\.\d+)?)%\s*decrease", text)
    if match:
        ppk = to_int(match.group(1))
        yoy = -abs(float(match.group(2)))
    else:
        match = re.search(r"market volume[^.]*?amounted to\s*([\d,]+)\s*vehicles?,\s*representing a\s*(\d+(?:\.\d+)?)%\s*increase", text)
        if match:
            ppk = to_int(match.group(1))
            yoy = abs(float(match.group(2)))

    ytd = None
    ytd_yoy = None
    match = re.search(r"first[^.]*?months[^.]*?reaching\s*([\d,]+)\s*units", text, re.IGNORECASE)
    if not match:
        match = re.search(r"reaching\s*([\d,]+)\s*units", text, re.IGNORECASE)
    if match:
        ytd = to_int(match.group(1))
    match = re.search(r"(increased|decreased) by\s*(\d+(?:\.\d+)?)%\s*compared to the same period", text, re.IGNORECASE)
    if match:
        value = float(match.group(2))
        ytd_yoy = value if match.group(1).lower() == "increased" else -value

    return {
        "month": month,
        "aeb": aeb,
        "ppk": ppk,
        "yoy": yoy,
        "ytd": ytd,
        "ytdYoy": ytd_yoy,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--pdf", required=True)
    args = parser.parse_args()
    json.dump(parse(args.pdf), sys.stdout, ensure_ascii=False)


if __name__ == "__main__":
    main()