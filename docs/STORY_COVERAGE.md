# User story coverage

All 54 stories from "Product Studio high-level user stories", and where each one is in the app. This is a frontend on
mock data, so "Yes" means the TPM can do it on screen, not that a real system is connected.

**Yes: 48. Partly: 4** (PS-0.2, PS-0.3, PS-0.4 and PS-1.3). **Changed by the client: 2** (PS-8.2 and PS-10.1).

The client has since confirmed that the TPM is the only user. Stories that have other people sign, answer or look at
something are met by the TPM asking them outside Product Studio and recording the result.

| Story | What it needs | Where | On screen |
|---|---|---|---|
| PS-0.1 | Product structure in one place | Knowledge base, Product structure | Yes |
| PS-0.2 | Agents read and write the platform's configuration | Knowledge base, Connections | Partly: an open client question, shown as "To confirm" |
| PS-0.3 | Who signs off what | Knowledge base, Contacts and approvals | Partly: read only, and three rows are still to confirm |
| PS-0.4 | Question, referral, template and concept libraries | Knowledge base | Partly: they can be read, but not edited here |
| PS-1.1 | Start a product from a brief | Create product | Yes |
| PS-1.2 | Upload the source documents | Add information; workspace, Collect | Yes |
| PS-1.3 | Interview recorded, transcribed, answers pulled out | Sources, Plan an interview; Add information | Partly: speech-to-text isn't connected |
| PS-1.4 | Completeness scores | Collect | Yes |
| PS-1.5 | Sign-off per document | Approve: each person's one approval is recorded against each of their documents (or early, in Collect) | Yes |
| PS-1.6 | Replace a document and see what changed | Collect, Replace | Yes |
| PS-2.1 | Gaps and clashes with a suggested fix | Read and check | Yes |
| PS-2.2 | Accept, ask, or decide | Read and check | Yes |
| PS-2.3 | Insurance concepts with evidence | Read and check | Yes |
| PS-2.4 | Variants and what differs | Create product; Read and check | Yes |
| PS-2.5 | Questions tracked until answered | Read and check; To do, Follow-ups | Yes |
| PS-3.1 | Definition written as code | Draft and build, Code | Yes |
| PS-3.2 | Questions, forms and broker's journey | Draft and build | Yes |
| PS-3.3 | Rules tied into the referral library | Draft and build | Yes |
| PS-3.4 | Rating model from the workbook | Draft and build | Yes |
| PS-3.5 | Document templates | Draft and build | Yes |
| PS-3.6 | Hidden fields for reporting | Draft and build | Yes |
| PS-3.7 | Approve or send back for a new version | Draft and build | Yes |
| PS-3.8 | Clickable prototype | Draft and build, Preview as a broker; Progress reports | Yes |
| PS-3.9 | Map onto an aggregator's definition | Draft and build, Aggregator mapping | Yes |
| PS-4.1 | Prices tested to the penny | Test | Yes |
| PS-4.2 | Rules tested, overlaps checked | Test | Yes |
| PS-4.3 | Journeys and documents tested | Test | Yes |
| PS-4.4 | Send a failure to the Builder agent, re-test | Test | Yes |
| PS-4.5 | Test record per version | Test, Download record | Yes |
| PS-5.1 | Sign-offs in a fixed order after tests | Approve | Yes |
| PS-5.2 | A change clears the sign-offs | Approve | Yes |
| PS-5.3 | Approval pack for the insurer | Approve, Download pack | Yes |
| PS-5.4 | Everything recorded | Audit trail | Yes |
| PS-6.1 | Release on a set date | Go live and watch | Yes |
| PS-6.2 | Documentation in line with live | Existing product, What was built | Yes |
| PS-6.3 | Regression pack after each platform release | Platform checks | Yes |
| PS-6.4 | Suggestions from usage | Platform checks, Suggestions | Yes |
| PS-7.1 | Raise a change from any source | Changes, Raise a change | Yes |
| PS-7.2 | Impact across every live product | Change, Impact check | Yes |
| PS-7.3 | Conflicts and a suggested order | Changes; change, Plan | Yes |
| PS-7.4 | Reuse existing referral rules | Change, Plan | Yes |
| PS-7.5 | People's tasks hold the release | Change, Plan and Release | Yes |
| PS-7.6 | Workbook swap, old prices proved first | Change, Regression test (CH-103) | Yes |
| PS-7.7 | New reporting field end to end | Change (CH-103) | Yes |
| PS-7.8 | Released together, then watched | Change, Release and watch | Yes |
| PS-8.1 | One view of all work | Progress reports; Dashboard | Yes |
| PS-8.2 | Plain progress for stakeholders | Progress reports, Report to share | Changed: the TPM downloads and sends it |
| PS-8.3 | Time per step and per product | Progress reports, Time | Yes |
| PS-8.4 | Training and process with each release | Progress reports, Training and process | Yes |
| PS-9.1 | What each agent read and changed | AI team; Audit trail | Yes |
| PS-9.2 | Nothing live or sent without the TPM | Release and pack steps | Yes |
| PS-9.3 | Guardrails that can't be switched off | AI team, Guardrails | Yes |
| PS-9.4 | Corrections taught to the agents | Knowledge base, Lessons | Yes |
| PS-10.1 | Each person sees and signs only their part | Not built | Changed: nobody but the TPM signs in |
