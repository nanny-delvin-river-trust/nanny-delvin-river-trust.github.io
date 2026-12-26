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
