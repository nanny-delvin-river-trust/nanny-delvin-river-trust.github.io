#!/usr/bin/env python3
"""Read official programme pages; surface candidate links ONLY, not verified open calls."""
import concurrent.futures
import datetime as dt
import hashlib
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin,urlsplit,urlunsplit
from urllib.request import Request,urlopen

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/"funding/data"
FUND=re.compile(r"\b(grants?|funding|funds?|call for proposals|expressions? of interest|bursar(?:y|ies)|sponsorship|scheme|call for applications)\b",re.I)
FIT=re.compile(r"\b(water|river|catchment|community|habitat|nature|environment|biodiversity|heritage|climate|conservation|restoration|capacity|rural|fish|wetland|voluntary|local enhancement|natura|peatlands?|wildlife|fisheries|angling)\b",re.I)
JUNK=re.compile(r"^(home|funding|grants|news|read more|more|apply|apply now|click here|skip to main content|contact us|log in|funding opportunities|view all)$",re.I)
class Links(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.current=None;self.links=[];self.visible=[];self.skip=0
 def handle_starttag(self,tag,attrs):
  if tag in ("script","style","noscript"):self.skip+=1
  if tag=="a": self.current=[dict(attrs).get("href",""),[]]
 def handle_data(self,data):
  if not self.skip:self.visible.append(data)
  if self.current:self.current[1].append(data)
 def handle_endtag(self,tag):
  if tag in ("script","style","noscript") and self.skip:self.skip-=1
  if tag=="a" and self.current:
   self.links.append((self.current[0]," ".join(" ".join(self.current[1]).split())));self.current=None
def canonical(url):
 p=urlsplit(url)
 return urlunsplit((p.scheme.lower(),p.netloc.lower().removeprefix("www."),p.path.rstrip("/") or "/","",""))
def scan(doc,source,final):
 parser=Links(); parser.feed(doc); out={}
 for href,title in parser.links:
  if len(title)<14 or len(title)>210 or JUNK.search(title) or not FUND.search(title) or not (FIT.search(title) or source["id"]=="ifi-news" and re.search(r"sponsorship|grant|funding",title,re.I)):continue
  link=urljoin(final,href)
  parts=urlsplit(link)
  if parts.scheme!="https" or not parts.netloc or not href or href.startswith("#"):continue
  if canonical(link)==canonical(final):continue
  out[canonical(link)]={"title":title,"url":link,"source":source["name"],"source_id":source["id"]}
 return list(out.values())
def fingerprint(doc):
 parser=Links();parser.feed(doc);text=" ".join(" ".join(parser.visible).split())
 # Dates and deadline/eligibility text are a conservative change signal, not extracted facts.
 snippets=[text[max(0,m.start()-80):min(len(text),m.end()+100)] for m in re.finditer(r"\b20[2-9][0-9]\b|deadline|closing date|eligibility|applications open|applications close",text,re.I)]
 return hashlib.sha256(" ".join(snippets[:300]).encode()).hexdigest() if snippets else None
def fetch(source):
 try:
  req=Request(source["url"],headers={"User-Agent":"NDRT-Funding-Radar/1.0 (public grant discovery; links only)"})
  with urlopen(req,timeout=20) as res:
   final=res.geturl(); raw=res.read(2_000_000); charset=res.headers.get_content_charset() or "utf-8"
  matches=scan(raw.decode(charset,errors="replace"),source,final)
  return {"id":source["id"],"status":"Scanned: "+str(len(matches))+" candidate links","fingerprint":fingerprint(raw.decode(charset,errors="replace")),"final_url":final},matches
 except Exception as e:
  return {"id":source["id"],"status":"Source unavailable: "+type(e).__name__},[]
def main():
 sources=json.loads((DATA/"sources.json").read_text())["sources"]
 programmes=json.loads((DATA/"programmes.json").read_text())["programmes"]
 known={canonical(p["url"]) for p in programmes}
 watched={canonical(u) for p in programmes for u in (p.get("url"),p.get("guidelines")) if u}
 old=json.loads((DATA/"discovery.json").read_text()) if (DATA/"discovery.json").exists() else {"leads":[]}
 previous={(x.get("kind","link"),canonical(x["url"])):x for x in old["leads"]}
 prior_checks=old.get("page_checks",{})
 checks=dict(prior_checks)
 source_by_id={s["id"]:s for s in sources}
 now=dt.datetime.now(dt.timezone.utc).isoformat(); results=[]
 with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
  results=list(executor.map(fetch,sources))
 if all(state["status"].startswith("Source unavailable") for state,_ in results):raise SystemExit("All sources unavailable; earlier dated discovery snapshot retained.")
 leads={}
 for state,rows in results:
  src=source_by_id[state["id"]];key_url=canonical(src["url"]);fp=state.get("fingerprint")
  if fp:
   prior=prior_checks.get(src["id"])
   checks[src["id"]]=fp
   if prior and prior!=fp and (key_url in watched or canonical(state.get("final_url",src["url"])) in watched):
    key=("page_change",key_url);leads[key]={"kind":"page_change","title":"Programme page changed: "+src["name"]+" (verify dates and rules)","url":src["url"],"source":src["name"],"source_id":src["id"],"first_seen":previous.get(key,{}).get("first_seen",now),"last_seen":now}
  for x in rows:
   canonical_url=canonical(x["url"]);key=("link",canonical_url)
   if canonical_url in known:continue
   x["kind"]="link"
   x["first_seen"]=previous.get(key,{}).get("first_seen",now)
   x["last_seen"]=now
   leads[key]=x
 # Retain earlier discoveries from failed sources for 30 days, marked by their last seen date.
 failed={state["id"] for state,_ in results if state["status"].startswith("Source unavailable")}
 for key,x in previous.items():
  if (x.get("source_id") not in failed and x.get("kind")!="page_change") or (key[0]=="link" and key[1] in known) or key in leads:continue
  try: age=dt.datetime.now(dt.timezone.utc)-dt.datetime.fromisoformat(x["last_seen"])
  except (KeyError,ValueError):continue
  if age.days<=30:leads[key]=x
 payload={"generated_at":now,"sources":[{"id":state["id"],"status":state["status"]} for state,_ in results],"page_checks":checks,"leads":sorted(leads.values(),key=lambda x:x["first_seen"],reverse=True)[:100]}
 tmp=DATA/"discovery.tmp";tmp.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+"\n");tmp.replace(DATA/"discovery.json")
 print(f"Scanned {len(sources)} sources; {len(payload['leads'])} unverified leads.")
if __name__=="__main__":main()
