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


# Automatic source extension is separate from curator-owned source registry.
from refresh_ndrt_funding import public_url, read_extensions, rotate_sources, source_scan_metadata, AUTO_SOURCE_BUDGET, public_dns
assert not public_url("https://127.0.0.1/funding")
assert not public_url("https://sub.local/funding")
assert not public_url("https://user@example.org/funding")
assert not public_url("https://example.org:8080/funding")
assert not public_url("https://bad..example.org/funding")
assert not public_url("http://example.org/funding")
assert public_url("https://www.example.org/funding")
provider=lambda n: {"name":f"Official conservation provider {n}","url":f"https://provider{n}.example.org/grants","evidence_url":f"https://provider{n}.example.org/about","reason":"Irish nonprofit conservation eligibility (fixture)","checked":"2026-12-26","added_at":"2026-12-26T11:00:00Z"}
network={"schema":1,"sources":{f"auto-{i}":provider(i) for i in range(AUTO_SOURCE_BUDGET+3)}}
network["sources"]["auto-unsafe"]={**provider(50),"url":"https://127.0.0.1/grants"}
network["sources"]["auto-duplicate"]={**provider(51),"url":sources[0]["url"]}
network["sources"]["auto-missing"]={**provider(52),"evidence_url":""}
extension=read_extensions(network,sources,now)
assert len(extension)==AUTO_SOURCE_BUDGET+3
batch=rotate_sources(sources,extension,{})
assert len(batch)==len(sources)+AUTO_SOURCE_BUDGET
payload={"sources":[{"id":s["id"],"status":"Scanned: 0 candidate links"} for s in batch]}
source_scan_metadata(payload,sources+extension,batch,{},now)
next_batch=rotate_sources(sources,extension,payload)
assert {s["id"] for s in extension if s not in batch}.issubset({s["id"] for s in next_batch})
assert len(payload["sources"])==len(sources)+len(extension)
assert payload["source_network"]["automatic"]==len(extension)
assert read_extensions({"schema":1,"sources":[]},sources,now)==[]
from unittest.mock import patch
public_dns.cache_clear()
with patch("refresh_ndrt_funding.socket.getaddrinfo",return_value=[(2,1,6,"",("10.0.0.1",443))]):assert not public_dns("malicious.example.org")
public_dns.cache_clear()
print("PASS v7.5.8 automatic provider vetting, stable deduplication, rotation fairness, source health, private-address rejection.")

from refresh_ndrt_funding import governance_signals
assert governance_signals("The constitution of the organisation must prohibit the payment of remuneration to the directors.")["constitutional_prohibition"]
assert governance_signals("Directors must be unpaid.")["unpaid_directors"]
assert governance_signals("Payments to directors are not eligible.")["director_cost_exclusion"]
assert not governance_signals("Eligible staffing and administration costs; board directors are encouraged to register.")
assert detail_signals("<main>Applicants must have a constitution. The constitution must prohibit director remuneration.</main>",stamp)["preliminary"]["governance_signals"]
print("PASS governance: explicit wording signals, no inference from silence or ordinary staffing eligibility.")

# A closed or prospective call cannot be promoted just because its page
# contains a future deadline. Keep contradictory evidence visible for review.
closed_future=fixture("River conservation funding call","https://a.example/closed-future",
 detail=detail_signals("<main>We are currently not accepting applications. The next closing date is 5 March 2027.</main>",stamp))
assert closed_future["detail"]["closed"]
assert classify(closed_future,[],now,closed_future["detail"])["bucket"]=="watch"
# Two explicit years under one uncurated funder family are distinct rounds.
first=fixture("IFI Sponsorship Programme 2027 opens for applications","https://fisheriesireland.ie/news/sponsorship-2027",
 detail=detail_signals("<main>Closing date: 29 January 2027.</main>",stamp))
second=fixture("IFI Sponsorship Programme 2028 opens for applications","https://fisheriesireland.ie/news/sponsorship-2028",
 detail=detail_signals("<main>Closing date: 28 January 2028.</main>",stamp))
feed=screen_feed({"generated_at":stamp,"leads":[first,second]},[],now)
assert all(x["screen"]["bucket"]=="shortlist" for x in feed["leads"])
assert len({x["screen"]["alert_key"] for x in feed["leads"]})==2
# Generic same-title links with distinct query IDs and deadlines are not merged.
a1=fixture("River restoration funding call","https://a.example/grants?id=1",detail=detail_signals("<main>Deadline: 20 January 2027.</main>",stamp))
a2=fixture("River restoration funding call","https://a.example/grants?id=2",detail=detail_signals("<main>Deadline: 20 February 2027.</main>",stamp))
out=screen_feed({"generated_at":stamp,"leads":[a1,a2]},[],now)
assert sum(x["screen"]["bucket"]=="shortlist" for x in out["leads"])==2
assert len({x["screen"]["alert_key"] for x in out["leads"]})==2
# A fresh successful detail read without a date must not carry a previously
# extracted date forward as if it were present on the current source.
from refresh_ndrt_funding import enrich_screening
previous_lead=fixture("River restoration funding call","https://a.example/grants",
 detail=detail_signals("<main>Applications open. Deadline: 20 January 2027.</main>",stamp))
refresh_now=now+dt.timedelta(days=1);refresh_stamp=refresh_now.isoformat()
new_lead={**previous_lead,"last_seen":refresh_stamp}
with patch("refresh_ndrt_funding.check_detail",return_value=detail_signals("<main>We are not currently accepting applications.</main>",refresh_stamp)):
 refreshed=enrich_screening({"generated_at":refresh_stamp,"leads":[new_lead]},[],sources,{"leads":[previous_lead]},refresh_now)
assert refreshed["leads"][0]["detail"]["dates"]==[]
assert refreshed["leads"][0]["screen"]["bucket"]!="shortlist"
print("PASS prospective/closed calls, distinct annual rounds, parameter-specific deadlines, and no stale deadline carry-forward.")

# Rolling success is distinct from attempts and remains dated after an outage.
from refresh_ndrt_funding import scan_coverage, peer_register_audit
roster=[{"id":"a"},{"id":"b"},{"id":"new"}]
old={"generated_at":(now-dt.timedelta(days=2)).isoformat(),"sources":[{"id":"a","status":"Scanned: 0 candidate links"},{"id":"b","status":"Source unavailable: HTTPError"}],"source_scan_history":{"a":(now-dt.timedelta(days=2)).isoformat(),"b":(now-dt.timedelta(days=2)).isoformat()}}
snapshot={"sources":[{"id":"a","status":"Source unavailable: HTTPError"},{"id":"b","status":"Scanned: 0 candidate links"}]}
source_scan_metadata(snapshot,roster,roster[:2],old,now)
assert snapshot["coverage"]["successful"]==2 and snapshot["coverage"]["monitored"]==3
assert snapshot["source_last_success"]["a"]==old["generated_at"]
assert snapshot["source_last_success"]["b"]==now.isoformat()
assert "new" not in snapshot["source_last_success"]
assert scan_coverage(roster,snapshot["source_last_success"],now+dt.timedelta(days=6))["successful"]==1
assert scan_coverage(roster,snapshot["source_last_success"],now+dt.timedelta(days=8))["successful"]==0
assert scan_coverage([{"id":"a"}],{"a":(now+dt.timedelta(days=1)).isoformat()},now)["successful"]==0
peer_fixture={"checked":"2026-12-23","awards":[{"trust":"Other Rivers Trust","programme":"known","source":"https://example.org/award"},{"trust":"Other Rivers Trust","programme":"unknown","source":"https://example.org/award2"},{"trust":"Nanny-Delvin Rivers Trust","programme":"known","source":"https://example.org/award3"}]}
audit=peer_register_audit(peer_fixture,[{"id":"known-2027","peer_group":"known"}],now)
assert audit["peers"]==1 and audit["awards"]==2 and audit["matched_awards"]==1 and audit["unmatched_families"]==["unknown"]
print("PASS rolling coverage: successes survive outage, queued sources count, old/future scans excluded, peer families compared without assuming eligibility.")
from refresh_ndrt_funding import rotation_budget
assert rotation_budget(4)==12 and rotation_budget(90)==15 and rotation_budget(192)==32 and rotation_budget(240)==32
