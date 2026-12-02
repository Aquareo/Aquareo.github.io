"""Discover official policy announcements. Never infer implementation from headlines."""
import json, re, os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urljoin, urlparse
from concurrent.futures import ThreadPoolExecutor
import requests
from bs4 import BeautifulSoup

ROOT = Path("dist/trade")
TZ = timezone(timedelta(hours=8))
NOW = datetime.now(TZ)
TODAY = NOW.date().isoformat()
KEYWORDS = {
 "货币政策": r"降准|降息|存款准备金|政策利率|逆回购|中期借贷便利|贷款市场报价利率|货币政策委员会|货币政策执行报告|金融稳定报告",
 "财政内需": r"财政政策|特别国债|超长期特别国债|专项债|促消费|扩大内需|消费贷款贴息|设备更新|以旧换新",
 "房地产": r"房地产|购房贷款|住房贷款|住房公积金|保交房|房贷利率",
 "资本市场": r"资本市场|股市|融资保证金|融资融券|中央汇金|平准基金|股票回购增持|互换便利|中长期资金入市|印花税|证券交易经手费|稳市场|稳市机制",
 "重要会议": r"中央经济工作会议|国务院常务会议|国常会|政治局会议"
}
ARTICLE = re.compile(r"(?:content\.shtml|/\d{4}/\d{2}/\d{2}/content_|/content_\d+|/c_\d{8}_\d+|/t\d{8}_\d+|/\d{6,}/index\.html|/index\d+\.html|/art_\w+\.html)")
DATE = re.compile(r"(20\d{2})[-年/.]([01]?\d)[-月/.]([0-3]?\d)")
def allowed(url, domains):
    p = urlparse(url)
    return p.scheme == "https" and not p.username and not p.password and any(p.hostname == d or (p.hostname or "").endswith("." + d) for d in domains)
def read(path, default):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default
def fetch(url, domains):
    if not allowed(url, domains): raise ValueError("unapproved origin")
    r = requests.get(url, timeout=(8,20), headers={"User-Agent":"Mozilla/5.0 (compatible; PolicyResearch/1.0)"})
    r.raise_for_status()
    if not allowed(r.url, domains): raise ValueError("unapproved redirect")
    if len(r.content)>6_000_000: raise ValueError("page too large")
    r.encoding = r.apparent_encoding or "utf-8"
    return BeautifulSoup(r.text,"html.parser")
def normalize_title(t):
    return " ".join(t.split()).strip(" ·•")
def category(t):
    return next((k for k,p in KEYWORDS.items() if re.search(p,t)), None)
def valid_date(value):
    try:
        d=datetime.strptime(value,"%Y-%m-%d").date()
        return NOW.date()-timedelta(days=60)<=d<=NOW.date()
    except (TypeError,ValueError): return False
def publication_date(soup, url):
    for attr in ("PubDate","publishdate","published_time","article:published_time","date","Date"):
        node=soup.find("meta",attrs={"name":attr}) or soup.find("meta",attrs={"property":attr})
        if node:
            m=DATE.search(node.get("content",""))
            if m:return f"{int(m[1]):04d}-{int(m[2]):02d}-{int(m[3]):02d}"
    for node in soup.select(".pubtime,.pubTime,.publish-time,.date,.time,.article-time,.source"):
        m=DATE.search(node.get_text(" ",strip=True))
        if m:return f"{int(m[1]):04d}-{int(m[2]):02d}-{int(m[3]):02d}"
    for pat in (r"/(20\d{2})/(\d{2})/(\d{2})/",r"[_t](20\d{2})(\d{2})(\d{2})_"):
        m=re.search(pat,url)
        if m:return "-".join(m.groups())
    return None
def scan(source):
    found={}
    try:
        soup=fetch(source["url"],source["domains"])
        links={}
        for a in soup.find_all("a",href=True):
            title=normalize_title(a.get("title") or a.get_text(" ",strip=True))
            url=urljoin(source["url"],a["href"]).split("#")[0]
            if 8<=len(title)<=200 and category(title) and allowed(url,source["domains"]) and ARTICLE.search(url):
                links.setdefault(url,title)
        for url,title in list(links.items())[:20]:
            try:
                doc=fetch(url,source["domains"])
                d=publication_date(doc,url)
                if not valid_date(d):continue
                found[url]={"title":title,"url":url,"date":d,"source":source["name"],"category":category(title),"stage":"unreviewed","direction":"unknown","detectedAt":NOW.isoformat()}
            except Exception as e:print("article skip",url,str(e)[:150])
        return found,{"id":source["id"],"name":source["name"],"status":"ok" if links else "no_matches","matched":len(links),"dated":len(found),"checkedAt":NOW.isoformat()}
    except Exception as e:
        return found,{"id":source["id"],"name":source["name"],"status":"error","message":str(e)[:180],"checkedAt":NOW.isoformat()}
def main():
    config=read(ROOT/"policy-sources.json",{})
    reviewed=read(ROOT/"policy-reviewed.json",{})
    path=ROOT/"policy-feed.json"
    old=read(path,{"items":[]})
    known={x["url"] for x in reviewed["items"]}
    by_url={x["url"]:x for x in old["items"] if valid_date(x.get("date")) and x["url"] not in known}
    with ThreadPoolExecutor(max_workers=5) as pool:
        results=list(pool.map(scan,config["sources"]))
    checks=[]
    for found, status in results:
        checks.append(status)
        for url,item in found.items():
            if url not in known and url not in by_url:by_url[url]=item
    items=sorted(by_url.values(),key=lambda x:(x["date"],x["detectedAt"]),reverse=True)[:100]
    out={"version":1,"checkedAt":NOW.isoformat(),"sources":checks,"items":items}
    tmp=path.with_suffix(".tmp")
    tmp.write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    os.replace(tmp,path)
    print("saved",len(items),"candidates",checks)
if __name__=="__main__":
    main()
