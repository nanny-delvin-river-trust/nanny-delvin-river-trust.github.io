"""Offline regression of daily GitHub discovery and conservative deduplication."""
import sys, datetime as dt, json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from refresh_ndrt_funding import scan, merge, canonical
now=dt.datetime(2026,12,26,12,tzinfo=dt.timezone.utc)
sources=[{"id":"a","name":"Official A","url":"https://a.example/river"},{"id":"b","name":"Official B","url":"https://b.example/funding"}]
programmes=[{"url":"https://a.example/river","guidelines":"https://a.example/guide"}]
doc='<a href="https://a.example/grants?id=1&utm_source=test">River restoration funding call</a><a href="https://a.example/grants?id=2">River habitat grant programme</a><a href="https://a.example/guide">River funding guidelines for applicants</a>'
rows=scan(doc,sources[0],sources[0]["url"]);assert len(rows)==3
assert canonical('https://www.a.example/grants?id=1&utm_source=x')==canonical('https://a.example/grants?id=1')
assert canonical('https://a.example/grants?id=1')!=canonical('https://a.example/grants?id=2')
states=[({"id":"a","status":"Scanned: 3 candidate links","fingerprint":"f1","final_url":sources[0]["url"]},rows),({"id":"b","status":"Scanned: 1 candidate links"},[{**rows[0],"source":"Official B","source_id":"b","url":"https://www.a.example/grants?id=1"}])]
d1=merge(sources,programmes,{},states,now)
assert len(d1["leads"])==2 and len({l["lead_id"] for l in d1["leads"]})==2
one=next(l for l in d1["leads"] if 'id=1' in l["url"]);assert one["source_ids"]==["a","b"]
assert "deadline" not in one and "status" not in one
states2=[({"id":"a","status":"Scanned: 0 candidate links","fingerprint":"f2","final_url":sources[0]["url"]},[]),({"id":"b","status":"Source unavailable: OSError"},[])]
d2=merge(sources,programmes,d1,states2,now+dt.timedelta(days=1));assert len(d2["leads"])==3
assert sum(l["stale"] for l in d2["leads"])==2
change=next(l for l in d2["leads"] if l["kind"]=="page_change");assert change["revision"]=="f2"
states3=[({"id":"a","status":"Scanned: 0 candidate links","fingerprint":"f3","final_url":sources[0]["url"]},[]),states2[1]]
d3=merge(sources,programmes,d2,states3,now+dt.timedelta(days=2))
assert next(l for l in d3["leads"] if l["kind"]=="page_change")["revision"]=="f3"
assert len(d3["leads"])==3
assert d3["omitted_count"]==0
try:merge(sources,programmes,d3,[({"id":s["id"],"status":"Source unavailable: OSError"},[]) for s in sources],now)
except ValueError:pass
else:raise AssertionError("all-source outage must preserve previous snapshot")
d4=merge(sources,programmes,d3,states3,now+dt.timedelta(days=100));assert len(d4["leads"])==0
print("PASS discovery: query-aware dedup, 2 distinct calls, known URLs excluded, source provenance, stable leads, change revision, stale retention, complete-outage preservation.")


# Screening must not turn a listing into confirmed open funding.
from refresh_ndrt_funding import classify, screen_feed, detail_signals, dates_from, allowed_detail
assert dates_from("Deadline of January 29th, 2027. Submissions can be made until Tuesday September 22nd, 2026.")==["2026-09-22","2027-01-29"]
assert dates_from("News posted 2027-01-01. No date published.")==[]
assert not allowed_detail("https://fisheriesireland.ie.evil.test/apply",{"fisheriesireland.ie"})
assert not allowed_detail("https://user@fisheriesireland.ie/apply",{"fisheriesireland.ie"})
assert allowed_detail("https://www.fisheriesireland.ie/funding",{"fisheriesireland.ie"})
def fixture(title,url,kind="link",**kw):
 return {"title":title,"url":url,"kind":kind,"lead_id":url,"first_seen":now.isoformat(),"last_seen":now.isoformat(),"stale":False,**kw}
stamp=now.isoformat()
curated=[{"id":"rbms-csf-2027","name":"Catchment Support Fund 2027","url":"https://riverbasin.ie/csf","deadline":"2026-11-16"}]
known=fixture("Catchment Support Fund 2027","https://consult.riverbasin.ie/content/catchment-support-fund-2027")
future=fixture("Catchment Support Fund 2028 opens for applications","https://consult.riverbasin.ie/content/catchment-support-fund-2028")
award=fixture("Community river grant recipients 2027","https://a.example/awards")
expired=fixture("River restoration funding call","https://a.example/expired",detail=detail_signals("<main>Applications close on 22 September 2026</main>",stamp))
unconfirmed=fixture("River restoration funding call","https://a.example/undated")
route=fixture("Water grants and subsidies","https://a.example/subsidies")
staff=fixture("Community capacity building funding opens for applications","https://a.example/core",detail=detail_signals("<main>Community organisations can apply for funding. Closing date: 22 January 2027. Core costs and staff salaries are considered.</main>",stamp))
sponsor=fixture("IFI launches its €60,000 Sponsorship Programme for 2027","https://www.fisheriesireland.ie/news/sponsorship-programme-2027")
alternate=fixture("Inland Fisheries Ireland sponsorship programme","https://www.fisheriesireland.ie/funding/ifi-sponsorship-programme")
change=fixture("Programme page changed: Catchment Support Fund","https://riverbasin.ie/csf","page_change",detail=detail_signals("<main>Applications open. Deadline: 18 January 2027.</main>",stamp))
old_change=fixture("Programme page changed: Catchment Support Fund","https://riverbasin.ie/csf","page_change")
raw=[known,future,award,expired,unconfirmed,route,staff,sponsor,alternate,change]
screened=screen_feed({"generated_at":stamp,"leads":raw},curated,now)
bucket=lambda l:l["screen"]["bucket"]
assert bucket(known)=="known" and bucket(future)=="shortlist"
assert bucket(award)==bucket(expired)==bucket(route)=="filtered"
assert bucket(unconfirmed)=="watch" and bucket(staff)=="shortlist" and staff["screen"]["staff_signal"]
assert bucket(sponsor)=="shortlist" and bucket(alternate)=="duplicate"
assert bucket(change)=="shortlist" and classify(old_change,curated,now)["bucket"]=="watch"
assert sum(screened["screening"]["counts"].values())==len(raw)
assert all("status" not in l and "deadline" not in l for l in raw)
# Stable alert on repeated scan; different deadline produces a material change.
import copy
later=now+dt.timedelta(days=1)
refresh=copy.deepcopy(screened);refresh["generated_at"]=later.isoformat()
refresh=screen_feed(refresh,curated,later,screened)
newstaff=next(l for l in refresh["leads"] if l["url"]==staff["url"])
assert newstaff["screen"]["alert_at"]==stamp
newstaff["detail"]["dates"]=["2027-01-25"]
refresh=screen_feed(refresh,curated,later,screened)
assert newstaff["screen"]["alert_at"]==later.isoformat()
assert newstaff["screen"]["alert_key"]!=staff["screen"]["alert_key"]
print("PASS v7.5.5 screening: historical and duplicate exclusion, new round, relevant core cost signal, change evidence, stable alert and no automatic open status.")

from refresh_ndrt_funding import preliminary_signals
sig=preliminary_signals("Programme budget €60,000. Maximum €1,000 per event. Applicants must be a registered charity. Staff salaries are not eligible. Ireland.")
assert sig["caps"]==["€1,000"],sig
assert sig["registered_charity_requirement"] and sig["salary_or_core_exclusion"] and sig["ireland_mention"]
assert not preliminary_signals("Funding budget €60,000. This is not a grant cap.")["caps"]
assert screened["screening"]["version"]==2
assert staff["screen"]["provisional"]["objective"] in ("sustainable","community")
print("PASS v7.5.6: provisional hierarchy, cap signals separated from programme budget, charity and exclusion signals.")
