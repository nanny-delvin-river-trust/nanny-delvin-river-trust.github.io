#!/usr/bin/env python3
"""Read official programme pages; surface candidate links ONLY, not verified open calls."""
import concurrent.futures
import datetime as dt
import hashlib
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin,urlsplit,urlunsplit,parse_qsl,urlencode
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
 query=urlencode(sorted((k,v) for k,v in parse_qsl(p.query,keep_blank_values=True) if not re.match(r"^utm_|^(fbclid|gclid|mc_cid|mc_eid)$",k,re.I)))
 return urlunsplit((p.scheme.lower(),p.netloc.lower().removeprefix("www."),p.path.rstrip("/") or "/",query,""))
def scan(doc,source,final):
 parser=Links(); parser.feed(doc); out={}
 for href,title in parser.links:
  if len(title)<14 or len(title)>210 or JUNK.search(title) or not FUND.search(title) or not (FIT.search(title) or source["id"]=="ifi-news" and re.search(r"sponsorship|grant|funding",title,re.I)):continue
  link=urljoin(final,href)
  parts=urlsplit(link)
  if parts.scheme!="https" or not parts.netloc or parts.username or parts.password or len(link)>1000 or not href or href.startswith("#"):continue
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
def utc_now():return dt.datetime.now(dt.timezone.utc)
def key_for(x):
 return (x.get("kind","link"),canonical(x["url"]))
def valid_age(stamp,now):
 try:return (now-dt.datetime.fromisoformat(stamp)).days
 except (TypeError,ValueError):return 10**6
def merge(sources,programmes,old,results,now=None):
 now=now or utc_now();stamp=now.isoformat()
 known={canonical(u) for p in programmes for u in (p.get("url"),p.get("guidelines")) if u}
 watched={canonical(u) for p in programmes for u in (p.get("url"),p.get("guidelines")) if u}
 previous={key_for(x):x for x in old.get("leads",[]) if x.get("url")}
 prior_checks=old.get("page_checks",{});checks=dict(prior_checks)
 source_by_id={s["id"]:s for s in sources}
 if not results or all(state["status"].startswith("Source unavailable") for state,_ in results):
  raise ValueError("All sources unavailable; earlier dated discovery snapshot retained.")
 leads={}
 def put(key,x):
  existing=leads.get(key)
  if existing:
   existing["source_ids"]=sorted(set(existing.get("source_ids",[])+x.get("source_ids",[])))
   existing["first_seen"]=min(existing["first_seen"],x["first_seen"])
  else:leads[key]=x
 for state,rows in results:
  src=source_by_id[state["id"]];key_url=canonical(src["url"]);fp=state.get("fingerprint")
  if fp:
   prior=prior_checks.get(src["id"]);checks[src["id"]]=fp
   if prior and prior!=fp and (key_url in watched or canonical(state.get("final_url",src["url"])) in watched):
    key=("page_change",key_url);earlier=previous.get(key,{})
    put(key,{"kind":"page_change","title":"Programme page changed: "+src["name"]+" (verify dates and rules)","url":src["url"],"source":src["name"],"source_id":src["id"],"source_ids":[src["id"]],"revision":fp,"first_seen":stamp if earlier.get("revision")!=fp else earlier.get("first_seen",stamp),"last_seen":stamp})
  for x in rows:
   key=("link",canonical(x["url"]))
   if key[1] in known:continue
   put(key,{**x,"kind":"link","source_ids":[src["id"]],"first_seen":previous.get(key,{}).get("first_seen",stamp),"last_seen":stamp})
 # Do not silently drop a lead simply because a listing changes or a source fails.
 # Retain dated unverified evidence for 90 days; a stale lead is never labelled open.
 for key,x in previous.items():
  if (key[0]=="link" and key[1] in known) or key in leads:continue
  if valid_age(x.get("last_seen"),now)<=90:leads[key]=x
 for key,x in leads.items():
  x["lead_id"]=hashlib.sha256(("|".join(key)).encode()).hexdigest()[:24]
  x["stale"]=x.get("last_seen")!=stamp
  x.setdefault("source_ids",[x.get("source_id")])
 ordered=sorted(leads.values(),key=lambda x:(not x.get("stale"),x.get("first_seen","")),reverse=True)
 # Bounded public payload; count any omitted candidates explicitly.
 retained=ordered[:500]
 payload={"schema":2,"generated_at":stamp,"sources":[{"id":state["id"],"status":state["status"]} for state,_ in results],"page_checks":checks,"lead_count":len(ordered),"omitted_count":max(0,len(ordered)-len(retained)),"leads":retained}
 return payload
def validate_sources(sources):
 if not isinstance(sources,list) or not sources:raise ValueError("No funding sources configured")
 ids=set();urls=set()
 for source in sources:
  if not isinstance(source,dict):raise ValueError("Invalid source record")
  sid=source.get("id","");name=source.get("name","");url=source.get("url","")
  if not isinstance(sid,str) or not re.fullmatch(r"[a-z0-9-]{1,100}",sid) or not isinstance(name,str) or not name.strip() or not isinstance(url,str) or len(url)>1000:raise ValueError("Invalid source registry entry")
  p=urlsplit(url)
  if p.scheme!="https" or not p.hostname or p.username or p.password:raise ValueError("Use an official HTTPS source URL")
  key=canonical(url)
  if sid in ids or key in urls:raise ValueError("Duplicate monitored source: "+sid)
  ids.add(sid);urls.add(key)
 return sources
def main():
 sources=validate_sources(json.loads((DATA/"sources.json").read_text())["sources"])
 programmes=json.loads((DATA/"programmes.json").read_text())["programmes"]
 old=json.loads((DATA/"discovery.json").read_text()) if (DATA/"discovery.json").exists() else {"leads":[]}
 with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
  results=list(executor.map(fetch,sources))
 try:payload=merge(sources,programmes,old,results)
 except ValueError as exc:raise SystemExit(str(exc))
 tmp=DATA/"discovery.tmp";tmp.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+"\n");tmp.replace(DATA/"discovery.json")
 print(f"Scanned {len(sources)} sources; {len(payload['leads'])} unverified leads; {payload['omitted_count']} omitted by cap.")
if __name__=="__main__":main()
