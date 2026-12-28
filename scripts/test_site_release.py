"""Reject inconsistent visible release labels and stale Board asset/cache keys."""
from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
paths=["index.html","citizen-science.html","news/index.html","news/julianstown/index.html","news/how-it-works/index.html","board/index.html","funding/peers/index.html","accessibility.html","privacy.html"]
pattern=r"Website release v(\d+\.\d+\.\d+) Web · (\d{1,2} [A-Za-z]{3} \d{4})"
labels={}
for f in paths:
 matches=re.findall(pattern,(root/f).read_text())
 assert len(matches)==1, f"Missing or duplicate release label: {f}"
 labels[f]=matches[0]
assert len(set(labels.values()))==1,labels
version,day=next(iter(labels.values()))
token=version.replace(".","")
board=(root/"board/index.html").read_text()
assert f"Board of Directors · v{version} Web" in board
for name in ("access.css","ndrt-compact.css","access.js"):
 assert f"{name}?v={token}" in board,name
access=(root/"board/access.js").read_text()
for name in ("funding-register.js","funding-plan.js"):
 assert f"{name}?v={token}" in access,name
assert f"board-web-{token}" in (root/"sw.js").read_text()
print(f"PASS consistent release v{version} · {day}, Board asset and service-worker cache versions.")
