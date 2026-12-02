import io
import json
import sys
import pandas as pd
import requests

URL = "https://oss-ch.csindex.com.cn/static/html/csindex/public/uploads/file/autofile/cons/000300cons.xls"

def main():
    r = requests.get(URL, timeout=40, headers={"User-Agent": "Mozilla/5.0"})
    r.raise_for_status()
    df = pd.read_excel(io.BytesIO(r.content), dtype=str)
    if df.shape[1] != 9:
        raise ValueError("CSI constituent file schema changed")
    stocks = []
    for row in df.itertuples(index=False, name=None):
        raw = str(row[4]).strip()
        if raw.endswith(".0"):
            raw = raw[:-2]
        code = raw.zfill(6)
        name = str(row[5]).strip()
        if not code.isdigit() or len(code) != 6 or not code.startswith(("0", "3", "6")) or not name or name == "nan":
            raise ValueError(f"invalid member {row}")
        stocks.append({"code": code, "name": name, "exchange": "SH" if code.startswith("6") else "SZ"})
    if len(stocks) != 300 or len({s["code"] for s in stocks}) != 300:
        raise ValueError("expected exactly 300 distinct constituents")
    dates = pd.to_datetime(df.iloc[:, 0].astype(str).str.replace(r"\.0$", "", regex=True), format="%Y%m%d", errors="coerce").dropna()
    if dates.empty:
        dates = pd.to_datetime(df.iloc[:, 0], errors="coerce").dropna()
    if dates.empty:
        raise ValueError("missing membership date")
    result = {"index": "000300", "date": dates.max().strftime("%Y-%m-%d"), "source": URL, "stocks": stocks}
    with open(sys.argv[1], "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False)
    print("CSI 300 frozen membership", result["date"], len(stocks))

if __name__ == "__main__":
    main()
