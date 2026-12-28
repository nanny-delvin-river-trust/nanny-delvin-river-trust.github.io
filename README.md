# Nanny-Delvin Rivers Trust Website 

> **The public website of the Nanny-Delvin Rivers Trust, supporting catchment restoration, stewardship and community-supported catchment intelligence.**

This repository contains the public website and supporting digital resources for the Nanny-Delvin Rivers Trust.

It demonstrates how community engagement, structured citizen science, ecological stewardship and nature-based solutions can contribute to better understanding and long-term management of a river catchment.

## Live website

https://nannydelvin.ie/

> **Status:** Live public website, continuously maintained through GitHub Pages.

## Why this repository exists

Healthy catchments depend on informed decisions.

The website aims to communicate environmental issues clearly, encourage responsible public participation and demonstrate practical approaches that connect community observations with ecological understanding.

Rather than presenting isolated pages, the repository explores how information, field observations and restoration activity can contribute to a broader picture of catchment condition.

It is intended to evolve alongside the Trust's work and future projects.

## Current components

- Trust homepage
- Nanny Watch citizen-science prototype
- CSSI stream-health guidance
- Seasonal ecological safeguards for community sampling
- Nature-based-solutions condition checks
- Spartina and estuary stewardship guidance
- News and project updates
- Shared website styles, scripts and images

## Key pages

| Page | Purpose |
|---|---|
| [Home](index.html) | Trust overview and main public landing page |
| [Citizen Science](citizen-science.html) | Nanny Watch and community-supported catchment intelligence prototype |
| [News](news/) | Ireland-first environmental news and evidence |
| [BoD](board/) | Board audience access, curated funding register, planning and verified discovery review |

## Community-supported catchment intelligence

A central purpose of Nanny Watch is to explore how structured community observations might complement professional and statutory monitoring.

The concept connects evidence such as:

- CSSI stream-health observations
- habitat and riparian-condition notes
- photographs and repeat photo points
- recent rainfall and visible flow conditions
- fine sediment, algae, outfalls and bank damage
- invasive-species observations
- barriers, culverts and habitat discontinuities
- checks on the condition and performance of nature-based measures

Citizen science does not replace EPA monitoring, laboratory analysis, regulatory investigation, formal ecological-status assessment or qualified ecological advice.

Its purpose is to extend the evidence network, support repeat observation and help identify where verification, maintenance, professional investigation or restoration planning may be required.

## Repository structure

```text
.
├── index.html               Main website homepage
├── citizen-science.html     Nanny Watch prototype
├── README.md                Repository documentation
├── LICENSE                  Copyright and reuse terms
├── .gitignore               Local files excluded from Git
├── assets/                  Shared styles, scripts and images
└── news/                    News and update pages
```

## Local development

From the repository root, start a local server:

```bash
python -m http.server 8000
```

Open:

- http://localhost:8000/
- http://localhost:8000/citizen-science.html

Stop the server with `Ctrl+C`.

No build step is currently required.

## Development workflow

Before editing:

```bash
git pull origin main
git status
```

After editing:

```bash
git diff --check
git diff
```

Preview the website locally before committing.

Stage only the files you intend to publish:

```bash
git add <file-name>
git commit -m "Describe the purpose of the change"
git push origin main
```

## Development principles

The website should remain:

- scientifically cautious
- understandable to non-specialists
- transparent about uncertainty and limitations
- explicit about the difference between citizen observation and statutory assessment
- careful about land access, personal safety and ecological disturbance
- clear about whether forms and reporting routes are live or demonstrative
- lightweight, accessible and maintainable
- usable on both desktop and mobile devices

## Ecological safeguards

Community field activity must not disturb spawning fish, lamprey redds, eggs, fry, protected habitats or sensitive species.

Access permission, weather, water depth, current velocity, tide, biological sensitivity and participant competence must be considered before field activity.

Where statutory, professional or specialist assessment is required, volunteers should defer to the relevant competent authority or qualified practitioner.

## Nature-based solutions

Nature-based measures should be assessed according to their intended ecological or hydrological function, site suitability, evidence of performance, maintenance requirements and possible effects beyond the intervention boundary.

Relevant questions include:

- What function is being restored?
- What pressure or pathway is being addressed?
- What water movement is being slowed, blocked, diverted or reconnected?
- What evidence would demonstrate success?
- What risks or trade-offs exist?
- Who will monitor and maintain the measure?
- What happens if the intervention performs differently from expectations?

## Data protection

The current prototype does not establish an operational system for collecting personal or environmental reports.

Any future live reporting service will require:

- a clearly identified data controller
- a lawful basis for processing
- a privacy notice
- data-retention rules
- access controls
- consent and safeguarding procedures where appropriate
- a defined verification and response workflow

## Roadmap

Potential future development includes:

- interactive catchment mapping
- structured observation workflows
- downloadable field guides
- project-monitoring pages
- restoration case studies
- verified nature-based-solutions records
- official Trust email integration
- accessibility and performance review
- expanded community resources
- a catchment-intelligence dashboard

## Copyright and licence

Copyright © 2026 Nanny-Delvin Rivers Trust.

Unless explicitly stated otherwise, the original source code, text, graphics, documentation and design contained within this repository are protected by copyright.

This repository is published on an **All Rights Reserved** basis.

Public visibility on GitHub does not grant permission to reproduce, modify, distribute, republish or commercially exploit the repository contents.

Third-party material remains subject to its own copyright, licence and attribution requirements.

See the [LICENSE](LICENSE) file for details.

## Acknowledgements

The initial website architecture, citizen-science prototype and catchment-intelligence concept were developed by André C. Baumann in collaboration with the Nanny-Delvin Rivers Trust during 2026.

The repository is intended to evolve through future contributions by the Trust and its community.

## Contact

Public website: https://nannydelvin.ie/

Current Trust email: nannydelvin@gmail.com

The permanent domain email address info@nannydelvin.ie has been approved and will replace the current contact when the domain email service is operational.

Registered entity: The Nanny And Delvin Rivers Trust Company Limited By Guarantee, CRO 789559.

Registered office: National Ecology Centre Sonairte, Ninch, Laytown, Co. Meath, A92 D9XH, Ireland.

## NDRT funding radar

See `funding/data/programmes.json` for curated programme facts and `funding/data/sources.json` for monitored official sources. The daily workflow refreshes candidate leads, not verified permissions or deadlines. Review candidates manually before updating the register.

### Board web workspace (v7.5.3 Web)
The Board route is a static audience screen, not an authentication boundary. All
code and funding reference data are public. The interactive planner works
entirely in the browser: selection, strategy, dates, ownership, reviews and
approved additions are stored in browser-local storage, never uploaded by the
app. Back up the JSON and transfer it privately when directors agree a common
plan. Import replaces the receiving browser’s plan. Do not enter sensitive
personal, application or financial records. There is no central Board database,
no cross-device synchronisation, and no server-side password protection.

The existing single daily GitHub Actions refresh scans the public source list,
keeps dated evidence and deduplicated leads, and requests a fresh Pages build
after a successful refresh. Approved additions in the Board workspace are local,
not automatically published as verified facts. Only a human-reviewed update of
the curated public reference JSON can make a new official programme visible
to all visitors. Never upload Board plan exports or opinions to this repository.


### Board discovery indicators (v7.5.4 Web)
The summary separates fixed-deadline open calls, rolling calls and the subset of
open/rolling programmes where general administrator funding is allowed or
conditional. The discovery banner loads the current scan with the Board
workspace, highlights unreviewed non-stale leads first seen since the last
acknowledged scan, and provides a New-only inbox filter. The first visit shows
new entries from the latest scan rather than treating the entire backlog as
new. Marking leads seen clears their new indicator without changing their
review state; this preference is stored in the user's browser. Candidate links
and changed programme pages are not verified grants. Scan timestamps and
review counts remain visible.


### Board discovery screening (v7.5.5 Web)

The same daily GitHub workflow now retains the raw discovery feed and publishes
screening decisions (schema 3). The default Board inbox and “NEW” counts show
only unreviewed, non-stale shortlisted leads. Other links are available through
Monitoring, Screened out / known / duplicate and All raw links (audit).
Each decision includes a screening reason and where available date evidence,
applicant/cost wording, related links and the last detail check. A current
published date, rolling wording or a clearly announced future call is required
for shortlisting; family aliases suppress known rounds without blocking
explicitly newer rounds. The screening checks a rotating, bounded set of up
to 24 candidate detail pages from configured HTTPS official domains per run;
details may be unavailable, PDFs may require manual verification and rules
may miss unusual wording. Staff/cost signals are mentions, not permission.
Eligibility and deadlines are never automatically asserted as verified grants.
Stable alert keys and timestamps identify new shortlisted opportunities or
new date evidence, not raw links or meaningless page fingerprint changes.
Source-assessed eligible opportunities enter the main funding hierarchy automatically. A director still verifies individual eligibility before applying. No changes to the existing Board plan storage or
daily scan schedule. Audit records are retained under the existing 90-day
stale-link policy and 500-link cap.


### Automatically integrated opportunities (v7.5.7 Web)

The existing Board funding table is the only day-to-day register. Source-assessed
likely and conditional fits appear automatically under the applicable strategic
focus. The separately displayed discovery strip and provisional cards have been
removed. A director only ticks **Consider** to include a programme in the
browser-local plan. Existing plan selections and owners are unchanged. Eligibility
conditions and detailed official evidence remain accessible by expanding the row.
Open/rolling counts include assessed calls when official dates/status support them.

The table displays the first addition timestamp in Irish time and offers
**Sort → Date added · newest / oldest**, with undated legacy records at the end.
The default target-date sort remains available. The Automatically added focus
shows only source-assessed discoveries; uncertain and unsuitable discoveries are
retained for audit, not presented as recommendations.

The 08:30 NDRT New Funding Alerts task researches new shortlist revisions and
updates only funding/data/assessments.json on main (schema 1, keyed by alert_key).
In addition to the v7.5.6 evidence fields, write:
* added_at: ISO timestamp of first admission to the main register, retained for
  later revisions; empty for a never-admitted unknown/unlikely candidate.
* assessed_at: ISO timestamp of the assessment/reassessment.
* call_status: open/rolling/closed/enquire/watch, supported by current rules;
  use enquire if uncertain. Open requires a published deadline.
* programme_id: optional stable board- plus eight hex characters; derive from
  canonical programme URL and title using planner stableId on initial admission,
  and preserve this ID, exact title/source identity and added_at for revisions
  of the same round. Different rounds need separate identities.

The assessment file is persistent independently of raw discovery retention.
Historical records must not be deleted on scan expiry. New status or eligibility
evidence can revise the same programme without resetting the date added or
creating another plan item. A source-specific cap, eligibility caveat and
appropriate action are mandatory; the scanner's raw language signals alone
do not qualify as a source assessment. If publishing fails, report that failure
rather than implying the programme is in the register. No new hosting or API key.
No grant is guaranteed; verify eligibility and submission rules before applying.


### v7.5.8: self-maintaining funding intelligence

The existing 05:21 UTC GitHub refresh scans all curated providers and a bounded
rotation (up to 12) of automatically discovered official source pages daily.
A persistent last-attempt map makes the rotation fair; an outage or unscanned
source is not evidence that a grant is discontinued. The extended provider
registry is separate from the 52 hand-curated sources. Automatic request URLs
must use HTTPS, public DNS and the verified provider's hostname (including
controlled redirects); login forms and private addresses are rejected. The
08:30 Irish-time NDRT New Funding Alerts task expands the provider network
through official-source web research, assesses directly announced calls as
well as the GitHub shortlist, and reviews existing programme lifecycle
evidence. This is bounded ongoing research, not a guarantee of total coverage.

The public intelligence.json (schema 1) has two maps: sources (auto-* IDs) and
programmes (exact persistent programme IDs). Sources require name, url,
evidence_url, reason, checked and added_at. A relocated/discontinued source
can be marked state=retired, retirement_basis=official_replaced or
official_discontinued, retirement_evidence and official evidence_url.
Programme review entries require state=current|recurring|uncertain|retired,
basis, checked, next_review (ISO dates), exact programme_url, source_url,
reason, call_status (empty, open, rolling, closed, enquire, watch), windows
(array of date/time objects, complete current-round official deadlines when
call_status=open), retirement_evidence and optional successor_url. Retirement
requires explicit official_discontinued, official_one_off_complete or
official_replaced basis and nonempty programme-specific evidence; URL and
programme ID must match. A known closing date, old year, lack of news, 404
or absent search result alone never establishes retirement.

Archived opportunities are excluded from normal focus views and upcoming
counts; **Focus → Archived funding** opens all historical records. An archived
programme cannot be newly selected with Consider; existing selections,
notes, owners, application references, awards and receipts are kept. Past
applications can be followed up; do not make a new application against a
retired route. Grouped records are only retired when all underlying members
have official retirement evidence. Official reopening can restore the same
programme without resetting its ID or date added. Newly adverse eligibility
is recorded as excluded, not deleted. Uncertain grants are monitored and
ineligible ones excluded from active recommendations. Original programmes,
assessments, and browser-local plan records are never deleted or rewritten
by lifecycle automation. Last validated public feeds can be used if
network refresh fails, with warning; they are separate from Board plan
data.

New providers and lifecycle evidence are written by the existing scheduled
task only to intelligence.json and assessments.json, with optimistic SHA
checks. The GitHub workflow reads extensions in its next regular scan; the
site reads both evidence files directly. The first seed demonstrates a real
new provider: EOCA's announced March 2027 conservation funding round.
The exact future closing date is unconfirmed and the entry is monitored,
not marked open. No original programme is archived without funder evidence.
No new host, secret, administrative review queue or extra scheduled task.

### v7.5.10: verified application windows and release consistency

The release footer, Board asset query versions and service-worker cache name
are validated together by `scripts/test_site_release.py`. The current release
preserves the existing browser-local plan and its stable programme IDs.

The register accepts 24–64 hexadecimal assessment identifiers (including
legacy direct-source records), or `direct-` plus 24 hexadecimal characters.
Discovery alert IDs remain 24 hexadecimal characters. Source assessments
with valid evidence are not silently dropped solely because a direct-source
identifier has a different hash length. Direct assessments match discovered
leads only by official URL and compatible round/deadline evidence; an altered
deadline is not treated as already reviewed.

A source-assessed prospective call may include an ISO `opens` date as well as
its advertised closing date. It remains "Monitor" until the opening/status is
verified. Closed and unconfirmed calls cannot expose an actionable application
window. Selecting Consider on a new single-window opportunity selects that one
date; multiple windows require explicit selection. Existing choices are not
silently moved on a date revision, and printing still emits one row per selected
programme. Saved notes, owners, objectives and history are retained. The
scheduled scanner separates conflicting round years, avoids merging same-title
unrelated dated calls, and does not carry a disappeared deadline through a
successful detail refresh. Explicitly closed pages with future date signals
remain for rechecking, not application.

28 December 2026 verification: all eight fixed-deadline programmes in the
current register matched the published funder dates at the time checked.
European Open Rivers Programme announces 1 February–5 March 2027, but is not
currently accepting applications. Dates and eligibility must be rechecked
before an application is submitted. The scanner coverage is limited to
accessible providers; absence of a lead is not evidence that no funding exists.

### v7.5.11: discovery coverage and reverse funding intelligence

The existing collapsed Funding discovery & review section shows the number
and percentage of monitored source pages successfully retrieved in the prior
seven days, aiming for at least 95%. This is coverage of the known network,
not a guarantee of all grant calls. Newly discovered, failed and queued
pages remain in the denominator; the expanded view separates latest
failures, queued sources, stale snapshots and dated last successes.
The scanner records successful retrievals independently of attempts, and
preserves the last dated success through failures. An all-source outage
preserves the prior dated snapshot, which subsequently ages out.

The scanner compares the published peer-award dataset with precise
programme families on each refresh; this is a historical cross-check, not
an eligibility determination. The existing official-source research task
maintains the evidence-only intelligence.coverage_audit object: schema 1,
peer_checked, peer_findings (peer, route, source_url, official_url, finding)
and retrospective (null until investigated, or checked, period_start,
limitations, calls [{title,source_url,outcome,finding}]). Outcomes are
caught, missed, ineligible or uncertain; a missed call requires confirmed
eligible call evidence and reliable dated discovery history. A sampled
retrospective cannot establish that no opportunities were missed outside
its evidence. Two additional peer funding evidence pages and an official
agricultural EIP support page were added from initial peer research.
Only an assessed eligible/conditional call enters the main register;
human planning and printing are unchanged.
