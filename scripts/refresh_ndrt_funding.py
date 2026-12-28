#!/usr/bin/env python3
"""Read official programme pages; surface candidate links ONLY, not verified open calls."""
import concurrent.futures
from collections import Counter
import unicodedata
import datetime as dt
import hashlib
import ipaddress
import socket
from functools import lru_cache
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin,urlsplit,urlunsplit,parse_qsl,urlencode,unquote
from urllib.request import Request,urlopen,build_opener,HTTPRedirectHandler

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/"funding/data"
FUND=re.compile(r"\b(grants?|funding|funds?|call for proposals|expressions? of interest|bursar(?:y|ies)|sponsorship|scheme|call for applications)\b",re.I)
FIT=re.compile(r"\b(water|river|catchment|community|habitat|nature|environment|biodiversity|heritage|climate|conservation|restoration|capacity|rural|fish|wetland|voluntary|local enhancement|natura|peatlands?|wildlife|fisheries|angling|staff|salaries|salary|administration|core|operating|organisational|nonprofit|charity|charities|civil society)\b",re.I)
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
# Auto-discovered provider URLs are subject to stricter checks than the original
# curated registry. HTTPS, public DNS only, no credentials or nonstandard port.
def public_url(url):
 try:
  p=urlsplit(url)
  h=p.hostname or ""
  if p.scheme!="https" or p.username or p.password or p.port not in (None,443) or len(url)>1000 or not re.fullmatch(r"[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?",h) or "." not in h or h.endswith((".local",".internal",".localhost",".test",".invalid")):return False
  try:ipaddress.ip_address(h);return False
  except ValueError:pass
  return all(x and not x.startswith("-") and not x.endswith("-") for x in h.split("."))
 except (TypeError,ValueError):return False
@lru_cache(maxsize=256)
def public_dns(hostname):
 try:
  records=socket.getaddrinfo(hostname,443,type=socket.SOCK_STREAM)
  return bool(records) and all(ipaddress.ip_address(r[4][0]).is_global for r in records)
 except (OSError,ValueError):return False
def safe_public_request(url,hosts):
 return public_url(url) and allowed_detail(url,hosts) and public_dns(urlsplit(url).hostname)
class VerifiedRedirect(HTTPRedirectHandler):
 def __init__(self,hosts):super().__init__();self.hosts=hosts
 def redirect_request(self,req,fp,code,msg,headers,newurl):
  if not safe_public_request(newurl,self.hosts):raise ValueError("Non-public or unregistered provider redirect")
  return super().redirect_request(req,fp,code,msg,headers,newurl)
def fetch(source):
 try:
  req=Request(source["url"],headers={"User-Agent":"NDRT-Funding-Radar/1.0 (public grant discovery; links only)"})
  if source.get("automatic"):
   hosts={host(source["url"])}
   if not safe_public_request(source["url"],hosts):raise ValueError("Unsafe automatic provider URL")
   response=build_opener(VerifiedRedirect(hosts)).open(req,timeout=20)
  else:response=urlopen(req,timeout=20)
  with response as res:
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
   elif prior==fp:
    key=("page_change",key_url);earlier=previous.get(key,{})
    if earlier.get("revision")==fp and valid_age(earlier.get("first_seen"),now)<=90:
     put(key,{**earlier,"last_seen":stamp})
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
  x["lead_id"]=previous.get(key,{}).get("lead_id") or hashlib.sha256(("|".join(key)).encode()).hexdigest()[:24]
  x["stale"]=x.get("last_seen")!=stamp
  x.setdefault("source_ids",[x.get("source_id")])
 ordered=sorted(leads.values(),key=lambda x:(not x.get("stale"),x.get("first_seen","")),reverse=True)
 # Bounded public payload; count any omitted candidates explicitly.
 retained=ordered[:500]
 payload={"schema":2,"generated_at":stamp,"sources":[{"id":state["id"],"status":state["status"]} for state,_ in results],"page_checks":checks,"lead_count":len(ordered),"omitted_count":max(0,len(ordered)-len(retained)),"leads":retained}
 return payload
# Screening is conservative, deterministic and auditable. Never change the curated register.
def norm(value):
 return " ".join(re.sub(r"[^a-z0-9]+"," ",unicodedata.normalize("NFKD",unquote(str(value))).encode("ascii","ignore").decode().lower()).split())
def years(txt):return {int(y) for y in re.findall(r"\b20[2-9]\d\b",txt)}
def host(url):return (urlsplit(url).hostname or "").lower().removeprefix("www.")
def label_text(l):return norm(str(l.get("title",""))+" "+urlsplit(l["url"]).path)
# Match programme families, not funder alone. An explicitly newer round stays eligible.
FAMILIES=[
 ("rbms-csf",r"\bcatchment support fund\b",r"riverbasin\.ie$","rbms-csf"),
 ("rbms-cwdf",r"\b(?:community water development fund|cwdf)\b",r"riverbasin\.ie$","rbms-cwdf"),
 ("ifi-habitats",r"\bhabitats? (?:and )?conservation (?:funding call|scheme)\b",r"fisheriesireland\.ie$","ifi-habitats"),
 ("heritage-community",r"\bcommunity heritage grant scheme\b",r"heritagecouncil\.ie$","heritage-2027"),
 ("heritage-core",r"\bheritage organisations support fund\b",r"heritagecouncil\.ie$","heritage-hosf"),
 ("npws-natura",r"\b(?:peatlands? and natura community engagement scheme|peatlands? community engagement scheme)\b",r"npws\.ie$","npws-natura"),
 ("npws-pathfinder",r"\b(?:pathfinder fund)\b",r"npws\.ie$","npws-pathfinder-2027"),
 ("npws-lbaf",r"\b(?:local biodiversity action fund|funding for local biodiversity projects)\b",r"npws\.ie$","npws-lbaf"),
 ("meath-climate",r"\bcommunity climate action (?:programme|grant)\b",r"meath\.ie$","meath-ccap-phase2"),
 ("fingal-climate",r"\bcommunity climate action (?:programme|funding)\b",r"fingal\.ie$","fingal-ccap-phase2"),
 ("meath-leaf",r"\b(?:local environment(?:al)? action fund|leaf funding)\b",r"meath\.ie$","meath-leaf"),
 ("fingal-leaf",r"\b(?:local environment(?:al)? action fund|leaf funding)\b",r"fingal\.ie$","fingal-leaf"),
 ("meath-community",r"\bcommunity grant scheme\b",r"meath\.ie$","meath-community-2026"),
 ("ifi-sponsorship",r"\bsponsorship programme\b",r"fisheriesireland\.ie$",""),
]
DETAIL_LIMIT=24
STRONG_FIT=re.compile(r"\b(?:water|river|catchment|habitats?|biodiversity|nature|environment(?:al)?|conservation|restoration|wetlands?|peatlands?|natura|wildlife|fish(?:eries)?|angling|climate|natural heritage|coastal|riparian)\b",re.I)
COMMUNITY=re.compile(r"\b(?:community|charit(?:y|ies|able)|non profit|not for profit|voluntary|ngo|civil society|local groups?|organisations|organizations)\b",re.I)
STAFF=re.compile(r"\b(?:core (?:funding|costs|support)|operating costs|running costs|staff costs|staff salaries|salary costs|administration costs|capacity building|organisational development|coordinator|coordination costs)\b",re.I)
CALL=re.compile(r"\b(?:open(?:s|ed)? (?:for |to )?applications|applications? (?:are |is |now )?open|inviting applications|invite[sd]? applications|call for (?:proposals|applications)|funding call|opens? (?:a |new )?(?:funding|grant) scheme|launch(?:es|ed)? (?:a |new |its )?(?:\d+ )?(?:[a-z]+ ){0,2}(?:fund|grant|sponsorship|scheme)|rolling applications|apply at any time)\b",re.I)
ROLLING=re.compile(r"\b(?:rolling (?:basis|applications|deadline)|apply (?:at any time|throughout the year)|applications (?:accepted|open) year round|no fixed deadline)\b",re.I)
CLOSED=re.compile(r"\b(?:applications (?:are |have )?(?:now |currently )?closed|(?:no longer|not|not currently|currently not) accepting applications|call (?:is |has )?closed)\b",re.I)
AWARDS=re.compile(r"\b(?:list of awards|(?:grant|scheme|funding) recipients|grants paid|funding awarded|awarded to|impact stor(?:y|ies)|funding boost for \d+|announces? (?:\d+ )?community biodiversity grants|grants for \d+ new|funding for \d+ local community projects)\b",re.I)
NOISE=re.compile(r"\b(?:webinar|slides from|powerpoint|information evenings|funding areas|funding opportunities|online grants system|funding criteria|general criteria|general guidance|guidelines for applicants|funding guidelines|funding report|nature restoration in ireland report|building the capacity to access eu funds|grants and initiatives|grants and subsidies|rural development grants|funding fisheries|european maritime (?:and )?fisheries fund|european maritime fisheries and aquaculture fund|leaders forum)\b",re.I)
UNFIT=re.compile(r"\b(?:road improvements|architectural heritage|historic towns initiative|fota wildlife park|farm plan scheme|protected raised bog restoration incentive scheme|(?:residents association|tidy towns|equality and social inclusion|recreation and sport|festivals and events) community grant|lgbti)\b",re.I)
# Explicit year-bearing dates close to a deadline phrase only. No date guesses from news timestamps.
MONTHS=r"jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?"
DATE_PATTERN=re.compile(r"\b(?:20\d{2}-\d{2}-\d{2}|\d{1,2}(?:st|nd|rd|th)?\s+(?:"+MONTHS+r")\s+20\d{2}|(?:"+MONTHS+r")\s+\d{1,2}(?:st|nd|rd|th)?,?\s+20\d{2}|\d{1,2}/\d{1,2}/20\d{2})\b",re.I)
DATE_CUE=re.compile(r"\b(?:deadline|closing date|applications? (?:close[sd]?|must be (?:received|submitted)|due)|submit (?:your )?applications? by|submissions? (?:can be made|are accepted) until|apply by)\b",re.I)
def parse_date(s):
 s=re.sub(r"(\d)(st|nd|rd|th)\b",r"\1",s,flags=re.I)
 s=re.sub(r"\bSept\b","Sep",s,flags=re.I).replace(",","")
 for fmt in ("%Y-%m-%d","%d/%m/%Y","%d %B %Y","%d %b %Y","%B %d %Y","%b %d %Y"):
  try:return dt.datetime.strptime(s,fmt).date().isoformat()
  except ValueError:pass
 return None
def dates_from(txt):
 found=set()
 for cue in DATE_CUE.finditer(txt):
  # Limit to the first full date immediately following the cue; avoid unrelated dates.
  part=txt[cue.end():cue.end()+100]
  m=DATE_PATTERN.search(part)
  if m and m.start()<=70:
   v=parse_date(m.group())
   if v:found.add(v)
 return sorted(found)
class DetailText(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.body=[];self.main=[];self.skip=0;self.region=0
 def handle_starttag(self,tag,attrs):
  if tag in ("script","style","noscript","nav","footer","header"):self.skip+=1
  if tag in ("main","article"):self.region+=1
 def handle_endtag(self,tag):
  if tag in ("script","style","noscript","nav","footer","header") and self.skip:self.skip-=1
  if tag in ("main","article") and self.region:self.region-=1
 def handle_data(self,data):
  if not self.skip:
   self.body.append(data)
   if self.region:self.main.append(data)
def governance_signals(txt):
 # A phrase is a review signal only; it is not a determination about the company,
 # the current funding round or separate operational employment.
 patterns={
  "constitutional_prohibition":r"constitution(?: of the organi[sz]ation)? (?:must|shall|is required to) prohibit (?:the payment of )?(?:remuneration to (?:the )?directors|director remuneration)|prohibit director remuneration in (?:its|the|their) constitution",
  "unpaid_directors":r"(?:directors|trustees) (?:must|shall) (?:be unpaid|not be paid|not receive (?:any )?remuneration)|(?:unpaid|voluntary) directors (?:are|is) (?:mandatory|required)",
  "director_cost_exclusion":r"(?:remuneration|payments|salaries|fees) (?:to|for) (?:directors|trustees) (?:are|is) (?:ineligible|not eligible|excluded|not funded)",
 }
 normalized=norm(txt);out={}
 for k,pattern in patterns.items():
  m=re.search(r"\b(?:"+pattern+r")\b",normalized)
  if m:out[k]=m.group()[:220]
 return out

def preliminary_signals(txt):
 # Limited, local rules. These are source signals, not eligibility or payment decisions.
 # Keep monetary values only where the surrounding wording indicates an applicant/event cap.
 caps=set()
 money=r"(?:€|EUR\s*)\s*\d[\d,.]*(?:\s*(?:k|million|m))?"
 for m in re.finditer(money,txt,re.I):
  before=txt[max(0,m.start()-36):m.start()]
  after=txt[m.end():m.end()+45]
  if re.search(r"\b(?:maximum|up to|capped at|grant cap|maximum grant)\s*(?:of|is|:)?\s*$",before,re.I) or re.match(r"\s*per (?:event|project|application|organisation|applicant|award)\b",after,re.I):
   caps.add(" ".join(m.group().split()))
 normalized=norm(txt)
 charity=bool(re.search(r"\b(?:applicants?|organisations|organizations) (?:must|are required to) be (?:a )?registered charit",normalized))
 nonpay=bool(re.search(r"\b(?:staff (?:salaries|costs)|salary costs|core costs|running costs) (?:are|is) (?:not eligible|excluded|not covered)\b",normalized))
 local=bool(re.search(r"\b(?:county meath|meath|fingal|county dublin|republic of ireland|nationwide|ireland)\b",normalized))
 return {"caps":sorted(caps)[:6],"registered_charity_requirement":charity,"salary_or_core_exclusion":nonpay,"ireland_mention":local,"governance_signals":governance_signals(txt)}
def provisional_summary(l):
 screen=l["screen"];detail=l.get("detail",{});signals=detail.get("preliminary",{})
 txt=label_text(l)
 objective=("monitoring" if re.search(r"\b(?:research|monitoring|science|citizen science)\b",txt) else
            "community" if re.search(r"\b(?:event|education|awareness|sponsorship|volunteer|community)\b",txt) else
            "sustainable" if screen.get("staff_signal") else "restoration")
 return {"objective":objective,"cap_signals":signals.get("caps",[]),
         "charity_requirement_signal":bool(signals.get("registered_charity_requirement")),
         "cost_exclusion_signal":bool(signals.get("salary_or_core_exclusion")),
         "ireland_mention":bool(signals.get("ireland_mention")),
         "detail_checked":str(detail.get("checked_at",""))[:10],"governance_signals":signals.get("governance_signals",{})}
def detail_signals(doc,stamp):
 parser=DetailText();parser.feed(doc);txt=" ".join(" ".join(parser.main or parser.body).split())
 # Preserve only factual signals, not the scraped page.
 return {"checked_at":stamp,"dates":dates_from(txt),"call":bool(CALL.search(norm(txt))),"rolling":bool(ROLLING.search(norm(txt))),"closed":bool(CLOSED.search(norm(txt))),"fit":bool(STRONG_FIT.search(norm(txt))),"community":bool(COMMUNITY.search(norm(txt))),"staff":bool(STAFF.search(norm(txt))),"preliminary":preliminary_signals(txt),"restricted":bool(re.search(r"\b(?:only (?:local authorities|individual farmers|commercial businesses) (?:are )?eligible|(?:applications|funding) (?:are |is )?restricted to (?:local authorities|individual farmers|commercial businesses))\b",norm(txt)))}
def allowed_detail(url,hosts):
 try:
  p=urlsplit(url)
  return p.scheme=="https" and not p.username and not p.password and p.port in (None,443) and any(host(url)==h or host(url).endswith("."+h) for h in hosts)
 except ValueError:return False
def check_detail(l,hosts,stamp):
 # Only official configured domains, including redirects; no arbitrary links, third-party forms or wrappers.
 if not safe_public_request(l["url"],hosts):return None
 try:
  req=Request(l["url"],headers={"User-Agent":"NDRT-Funding-Radar/1.1 (public grant screening)"})
  with build_opener(VerifiedRedirect(hosts)).open(req,timeout=12) as res:
   if not safe_public_request(res.geturl(),hosts) or res.headers.get_content_type() not in ("text/html","application/xhtml+xml"):return None
   return detail_signals(res.read(1_000_000).decode(res.headers.get_content_charset() or "utf-8",errors="replace"),stamp)
 except Exception:return None
def family_match(l,programmes):
 txt=label_text(l);h=host(l["url"])
 for key,pattern,domain,programme in FAMILIES:
  if re.search(r"(?:^|\.)"+domain,h) and re.search(pattern,txt):
   matches=[p for p in programmes if programme and (p.get("id","").startswith(programme) or p.get("peer_group")==programme)]
   return key,matches
 return "",[]
def exact_matches(l,programmes):
 key=canonical(l["url"]);title=norm(l.get("title",""))
 return [p for p in programmes if key in {canonical(u) for u in (p.get("url"),p.get("guidelines")) if u} or (title==norm(p.get("name","")) and host(l["url"])==host(p.get("url","")))]
def classify(l,programmes,now,detail=None):
 txt=label_text(l);title=norm(l.get("title",""));today=now.date().isoformat();ys=years(txt)
 family,matches=family_match(l,programmes)
 exact=exact_matches(l,programmes);matches=exact or matches
 known_years=set().union(*(years(norm(p.get("name",""))) for p in matches))
 future_round=bool(matches and ys and ((known_years and max(ys)>max(known_years)) or (not known_years and max(ys)>now.year)))
 old_round=bool(ys and max(ys)<now.year)
 review=l.get("screening_note",{}); dates=(detail or {}).get("dates",[]) or review.get("dates",[])
 future_dates=[d for d in dates if d>=today]
 known_dates={d for p in matches for d in [p.get("deadline"),*(p.get("additional_deadlines") or [])] if d}
 new_date=any(d not in known_dates for d in future_dates)
 staff=bool(STAFF.search(txt) or (detail or {}).get("staff") or review.get("staff_signal"))
 strong=bool(STRONG_FIT.search(txt) or (detail or {}).get("fit") or family=="ifi-sponsorship")
 community=bool(COMMUNITY.search(txt) or (detail or {}).get("community"))
 call=bool(CALL.search(txt) or (detail or {}).get("call") or future_dates or (detail or {}).get("rolling") or re.search(r"\blaunch(?:es|ed)?\b.{0,70}\b(?:sponsorship|grant|funding) programme\b",txt))
 group=family+(":"+str(max(ys)) if future_round else "") if family else host(l["url"])+":"+norm(l.get("title",""))
 result={"bucket":"watch","score":0,"reason":"","group":group,"matched_programmes":[p["id"] for p in matches],"deadline_signals":dates,"staff_signal":staff,"eligibility":"Community / nonprofit wording found; eligibility unverified" if community else "Applicant eligibility unverified","evidence":"Official detail screened "+str(detail.get("checked_at",""))[:10] if detail else "Listing title only; details unverified","scope_note":review.get("scope_note",""),"evidence_url":review.get("evidence_url","")}
 if review.get("evidence_url"):result["evidence"]="Official source checked "+review.get("checked_at","")[:10]+("; automatic detail also screened" if detail else "")
 def finish(bucket,why,score=0):
  result.update(bucket=bucket,reason=why,score=score);return result
 if l.get("stale"):return finish("watch","No longer seen in latest scan; retained for audit.")
 if AWARDS.search(txt) or re.search(r"/stories/|/tag/",l["url"],re.I):return finish("filtered","Award, recipient list, impact story or tag, not a new call.")
 if NOISE.search(title) or re.search(r"\.(?:pdf|pptx?|docx?)(?:$|\?)",l["url"],re.I):return finish("filtered","Guidance, directory or supporting document; not a separate application.")
 if UNFIT.search(txt) or (detail or {}).get("restricted"):return finish("filtered","Scope or applicant wording points outside NDRT's remit; retained for audit.")
 # A future date on an explicitly closed page may be the next round, an
 # historical sidebar or a conflicting signal. Never present it as a new call.
 if (detail or {}).get("closed"):
  if future_dates or (detail or {}).get("rolling"):return finish("watch","Official page says applications are not currently accepted; a future or conflicting date needs rechecking.")
  return finish("filtered","Official page says applications are closed.")
 if dates and not future_dates and not (detail or {}).get("rolling"):return finish("filtered","Published deadline signal has passed.")
 if review.get("conditional_scope") and future_dates and max(future_dates)<=review.get("round_end",""):return finish("watch",review["scope_note"],25)
 if old_round and not future_dates and not (detail or {}).get("rolling"):return finish("filtered","Past-year round; no current deadline evidence.")
 if matches and l.get("kind")!="page_change" and not future_round:
  return finish("known","Programme family or official URL already represented in curated register.")
 if l.get("kind")=="page_change" and not (detail and new_date and matches):
  return finish("watch","Page changed, but no distinct new future deadline established.")
 if not strong and not (community and staff):
  return finish("watch","Environmental fit or organisational-cost support not established.")
 if not call:return finish("watch","Potentially relevant route; no current application signal yet.",15)
 if not future_dates and not (detail or {}).get("rolling") and not (ys and max(ys)>now.year):return finish("watch","Relevant announcement, but a current deadline or rolling call is not established.",30)
 if detail and valid_age(detail.get("checked_at"),now)>14 and not review.get("evidence_url"):return finish("watch","Previous detail check is older than 14 days; awaiting a fresh official check.",30)
 if not FUND.search(txt) and not l.get("kind")=="page_change":return finish("watch","Funding nature not established.")
 score=45+20*strong+10*community+15*staff+10*bool(future_dates or (detail or {}).get("rolling"))
 return finish("shortlist","Relevant funding signal; "+("new future deadline signal" if future_dates else "rolling wording found" if (detail or {}).get("rolling") else "application announcement; dates unconfirmed")+". Verify eligibility, dates and cost rules.",min(score,100))
def screen_feed(payload,programmes,now=None,previous=None):
 now=now or dt.datetime.fromisoformat(payload["generated_at"]);stamp=payload["generated_at"];previous=previous or payload
 old={key_for(l):l for l in previous.get("leads",[])}
 # Preserve previously notified group/revision times across equivalent links and reclassification.
 history=dict(previous.get("screening",{}).get("alert_history",{}))
 for l in payload["leads"]:
  prior=old.get(key_for(l),{})
  detail=l.get("detail") or prior.get("detail")
  if detail:l["detail"]=detail
  if prior.get("screening_note") and not l.get("screening_note"):l["screening_note"]=prior["screening_note"]
  l["screen"]=classify(l,programmes,now,detail)
 # Merge same named call or known alias into one candidate without dropping raw links.
 groups={}
 for l in payload["leads"]:
  if l["screen"]["bucket"] not in ("shortlist","watch") or l.get("stale"):continue
  # Only merge watches into a shortlisted family when a matching candidate exists.
  groups.setdefault(l["screen"]["group"],[]).append(l)
 # Do not merge distinct explicit annual rounds or conflicting same-title
 # deadlines into one alert. A yearless programme landing page is ambiguous
 # when several rounds are simultaneously present; leave it separately.
 refined={}
 for group,rows in groups.items():
  explicit={max(years(label_text(l))) for l in rows if years(label_text(l))}
  by_round={}
  for l in rows:
   ys=years(label_text(l))
   k=group+ (":"+str(max(ys)) if ys else ":undated") if len(explicit)>1 else group
   by_round.setdefault(k,[]).append(l)
  for k,round_rows in by_round.items():
   # Known family aliases can legitimately show several windows. For unknown
   # titles, separate links with disjoint explicit date sets rather than
   # guessing that differently parameterised calls are duplicates.
   distinct=[set(l["screen"]["deadline_signals"]) for l in round_rows if l["screen"]["bucket"]=="shortlist" and l["screen"]["deadline_signals"]]
   conflict=not any(family_match(l,programmes)[0] for l in round_rows) and any(a.isdisjoint(b) for i,a in enumerate(distinct) for b in distinct[i+1:])
   for l in round_rows:
    refined_key=k+"|"+canonical(l["url"]) if conflict else k
    l["screen"]["group"]=refined_key
    refined.setdefault(refined_key,[]).append(l)
 for group,rows in refined.items():
  candidates=[l for l in rows if l["screen"]["bucket"]=="shortlist"]
  if not candidates:continue
  rep=max(candidates,key=lambda l:(l["screen"]["score"],bool(years(label_text(l))),bool(l.get("detail")),l.get("first_seen",""),l["url"]))
  rep["screen"]["related_links"]=[{"title":l["title"],"url":l["url"]} for l in rows if l is not rep][:10]
  for l in rows:
   if l is not rep:l["screen"].update(bucket="duplicate",reason="Alternate link to shortlisted opportunity.",duplicate_of=rep["lead_id"])
  # Distinct dates/new cycle are material changes; textual hash changes alone are not.
  revision="|".join(rep["screen"]["deadline_signals"]) or "announcement"
  # A repeat of the same signal should not create a new alert.
  signal=hashlib.sha256((group+"|"+revision).encode()).hexdigest()[:24]
  first=history.setdefault(signal,stamp)
  rep["screen"].update(alert_key=signal,alert_at=first,provisional=provisional_summary(rep))
 history={k:v for k,v in history.items() if valid_age(v,now)<=730}
 counts=Counter(l["screen"]["bucket"] for l in payload["leads"])
 payload["schema"]=3
 payload["screening"]={"version":2,"counts":{k:counts[k] for k in ("shortlist","watch","known","filtered","duplicate")},"alert_history":history,"detail_limit":DETAIL_LIMIT}
 payload["leads"].sort(key=lambda l:(l["screen"]["bucket"]=="shortlist",l["screen"]["score"],not l.get("stale"),l.get("first_seen","")),reverse=True)
 return payload
def enrich_screening(payload,programmes,sources,old,now):
 old_rows={key_for(l):l for l in old.get("leads",[])};stamp=payload["generated_at"]
 hosts={host(s["url"]) for s in sources}
 to_check=[]
 for l in payload["leads"]:
  prior=old_rows.get(key_for(l),{})
  if prior.get("detail"):l["detail"]=prior["detail"]
  if prior.get("screening_note"):l["screening_note"]=prior["screening_note"]
  l["detail_attempted_at"]=prior.get("detail_attempted_at")
  base=classify(l,programmes,now)
  if not l.get("stale") and (base["bucket"] in ("shortlist","watch") or l.get("kind")=="page_change") and allowed_detail(l["url"],hosts):
   to_check.append((l,base))
 # Check unexamined and oldest leads first, then higher relevance. Bounded detail reads per daily run.
 to_check.sort(key=lambda pair:(pair[0].get("detail_attempted_at") or "",-pair[1]["score"]))
 selected=[l for l,_ in to_check[:DETAIL_LIMIT]]
 with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
  for l,detail in zip(selected,executor.map(lambda l:check_detail(l,hosts,stamp),selected)):
   l["detail_attempted_at"]=stamp
   if detail:
    # A successful recheck supersedes old automatic date signals. The
    # previous snapshot remains in Git history, but is not current evidence.
    l["detail"]=detail
 return screen_feed(payload,programmes,now,old)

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
AUTO_SOURCE_BUDGET=12
def rotation_budget(extensions):
 # Expand the batch as the network grows: aim to attempt each provider
 # within six daily runs, leaving one day of margin in a seven-day window.
 return min(32,max(AUTO_SOURCE_BUDGET,(extensions+5)//6))
def read_extensions(data,base,now):
 if not isinstance(data,dict) or data.get("schema")!=1 or not isinstance(data.get("sources"),dict):return []
 ids={s["id"] for s in base};urls={canonical(s["url"]) for s in base};out=[]
 for sid,r in sorted(data["sources"].items()):
  if not re.fullmatch(r"auto-[a-z0-9-]{1,90}",sid) or sid in ids or not isinstance(r,dict):continue
  if r.get("state")=="retired" and r.get("retirement_basis") in ("official_discontinued","official_replaced") and isinstance(r.get("retirement_evidence"),str) and r["retirement_evidence"].strip() and public_url(r.get("evidence_url","")):continue
  name=r.get("name");url=r.get("url");evidence=r.get("evidence_url");reason=r.get("reason")
  if not isinstance(name,str) or not name.strip() or len(name)>210 or not isinstance(reason,str) or not reason.strip():continue
  if not isinstance(url,str) or not isinstance(evidence,str) or not public_url(url) or not public_url(evidence):continue
  try:
   checked=dt.date.fromisoformat(r.get("checked",""));added=dt.datetime.fromisoformat(r.get("added_at","").replace("Z","+00:00"))
   if checked>now.date() or added.tzinfo is None or added>now:continue
  except (TypeError,ValueError,AttributeError):continue
  key=canonical(url)
  if key in urls:continue
  ids.add(sid);urls.add(key);out.append({"id":sid,"name":name,"url":url,"automatic":True})
 return out
def rotate_sources(base,extensions,old):
 history=old.get("source_scan_history",{})
 if not isinstance(history,dict):history={}
 selected=sorted(extensions,key=lambda s:(str(history.get(s["id"],"")),s["id"]))[:rotation_budget(len(extensions))]
 return base+selected
def parsed_stamp(value):
 try:
  stamp=dt.datetime.fromisoformat(str(value).replace("Z","+00:00"))
  return stamp if stamp.tzinfo is not None else None
 except (TypeError,ValueError):return None
def scan_coverage(sources,successes,now):
 ids={s["id"] for s in sources}
 recent={sid for sid in ids if (stamp:=parsed_stamp(successes.get(sid))) and now-dt.timedelta(days=7)<=stamp<=now}
 return {"window_days":7,"target_percent":95,"monitored":len(ids),"successful":len(recent),"percent":round(100*len(recent)/len(ids),1) if ids else None}
def source_scan_metadata(payload,all_sources,selected,old,now):
 stamp=now.isoformat();history=old.get("source_scan_history",{})
 history=dict(history) if isinstance(history,dict) else {}
 successes=old.get("source_last_success",{})
 successes=dict(successes) if isinstance(successes,dict) else {}
 # Migrate only explicit successful results from the preceding snapshot.
 # A failed/queued attempt must not turn into evidence of a successful scan.
 previous_time=parsed_stamp(old.get("generated_at"))
 if previous_time and previous_time<=now:
  for row in old.get("sources",[]):
   if str(row.get("status","")).startswith("Scanned:") and row["id"] not in successes:
    successes[row["id"]]=previous_time.isoformat()
 selected_ids={s["id"] for s in selected}
 for s in selected:history[s["id"]]=stamp
 for row in payload["sources"]:
  if row["id"] in selected_ids and str(row.get("status","")).startswith("Scanned:"):
   successes[row["id"]]=stamp
 ids={s["id"] for s in all_sources}
 payload["source_scan_history"]={sid:v for sid,v in history.items() if sid in ids}
 payload["source_last_success"]={sid:v for sid,v in successes.items() if sid in ids and (t:=parsed_stamp(v)) and t<=now}
 for s in all_sources:
  if s["id"] not in selected_ids:payload["sources"].append({"id":s["id"],"status":"Queued for rotating scan","last_attempt":history.get(s["id"])})
 payload["source_network"]={"curated":sum(not s.get("automatic") for s in all_sources),"automatic":sum(bool(s.get("automatic")) for s in all_sources),"scanned":len(selected),"rotation_budget":rotation_budget(sum(bool(s.get("automatic")) for s in all_sources))}
 payload["coverage"]=scan_coverage(all_sources,payload["source_last_success"],now)
def peer_register_audit(peer_data,programmes,now):
 # An award in a peer's published history is evidence of a route, not
 # evidence of present eligibility. Match precise curated programme families.
 families={p.get("peer_group") for p in programmes if p.get("peer_group")}
 families.update(p["id"] for p in programmes)
 rows=[r for r in peer_data.get("awards",[]) if r.get("trust") and "nanny-delvin" not in r["trust"].lower() and r.get("programme") and public_url(r.get("source",""))]
 unmatched=sorted({r["programme"] for r in rows if r["programme"] not in families})
 return {"checked":now.date().isoformat(),"evidence_checked":peer_data.get("checked"),"peers":len({r["trust"] for r in rows}),"awards":len(rows),"matched_awards":sum(r["programme"] in families for r in rows),"unmatched_families":unmatched}
def main():
 base=validate_sources(json.loads((DATA/"sources.json").read_text())["sources"])
 programmes=json.loads((DATA/"programmes.json").read_text())["programmes"]
 old=json.loads((DATA/"discovery.json").read_text()) if (DATA/"discovery.json").exists() else {"leads":[]}
 now=utc_now()
 try:network=json.loads((DATA/"intelligence.json").read_text())
 except (OSError,ValueError):network={};print("Automatic source network unavailable; using curated registry.")
 extensions=read_extensions(network,base,now);all_sources=base+extensions;sources=rotate_sources(base,extensions,old)
 with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
  results=list(executor.map(fetch,sources))
 try:
  now=utc_now();payload=merge(sources,programmes,old,results,now);payload=enrich_screening(payload,programmes,all_sources,old,now);source_scan_metadata(payload,all_sources,sources,old,now)
 except ValueError as exc:raise SystemExit(str(exc))
 try:payload["peer_register_audit"]=peer_register_audit(json.loads((DATA/"peer-awards.json").read_text()),programmes,now)
 except (OSError,ValueError,TypeError,KeyError):print("Peer register comparison unavailable.")
 tmp=DATA/"discovery.tmp";tmp.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+"\n");tmp.replace(DATA/"discovery.json")
 print(f"Scanned {len(sources)} of {len(all_sources)} sources; {len(payload['leads'])} raw leads; screening: {payload['screening']['counts']}; {payload['omitted_count']} omitted by cap.")
if __name__=="__main__":main()


