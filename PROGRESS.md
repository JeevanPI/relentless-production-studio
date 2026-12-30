# Progress

Where Product Studio stands, what was decided and why, and what is still open. Newest work first.
Update it with every piece of work: add to the log, and move anything settled out of "Open questions".

**Last updated:** 30 December 2026

## Where it stands

- **Stage:** clickable frontend for the client demo. All data is made up, the seven agents are simulated, and nothing is
  sent or connected.
- **User stories:** 48 of 54 on screen, 4 partly, 2 changed by the client. See
  [story coverage](docs/STORY_COVERAGE.md).
- **Checks:** 53 unit tests, type check, lint and build all pass.
- **Branch:** `product-studio-ui`. Not merged into `main`.

## Decisions

| Decision | Why |
|---|---|
| The TPM is the only user. Nobody else signs in | The client confirmed it. The TPM asks people outside the app and records their replies |
| The client's "Userstory" documents are the source of truth | Anything not asked for there, or since, should be questioned |
| Products go live on Insly | It is the trading platform. Confirmed 30 December 2026 |
| No risk scoring or VRI in Product Studio | The Haulage system does that, for underwriters, before a quote. Product Studio builds the product itself |
| Steps only move forwards | Being sent back to Collect was confusing. Only a change, such as replacing a document, reopens a step |
| Source documents are approved in step 5, not step 1 | Otherwise Collect stays unfinished until everyone has replied. An approval can still be recorded early |
| Trading route stays on Create product | Story PS-1.1 asks for it, and it decides which questions, rules and documents are built |

## Open questions for the client

1. How does a finished product get into Insly: through an API, by importing a file, or by typing it in? (PS-0.2)
2. Is the lead underwriter interview required for every product? It can be skipped for now.
3. Who approves the underwriting guidelines, question set and rating workbook? Shown as "To confirm" (PS-0.3)
4. Which note-taker is used for calls, and how long should recordings be kept?
5. What does "live" mean, and when do the two weeks start and end?

## Known limits of the demo

- Speech-to-text isn't connected, so recordings show a sample transcript.
- Libraries in the knowledge base can be read but not edited (PS-0.4).
- Products that were live before Product Studio show a sample of their questions and rules, and say so. Products built in
  the app show everything.
- Work is saved in one browser only. **Start again with fresh data** clears it, including products you created.

## Next

- [ ] Walk through the whole flow and note any wording that is unclear
- [ ] Put the open questions to the client
- [ ] Open a pull request into `main`

## Log

### 30 December 2026

**What was built, and this progress file**
- Every live product has a "What was built" tab: counts, every question, rule and rating factor, hidden fields, tests and
  approvals.
- Each document can be previewed with a made-up customer, there and in Draft and build.
- The documentation can be downloaded as a page or as code.
- Drafted products now hold their full content, so the counts match what is listed.

**Forwards-only flow** (`a685e9b`)
- Read and check is no longer ticked while Collect is unfinished.
- Source document approvals moved to the Approve step.
- The interview can be skipped, and added later.
- Collect says what the agents found and what only the TPM can do.

**First version, with a wording and flow review** (`be6d828`)
- All screens for new products, changes to live products, sources, reports and the AI team.
- Lists show the step where the next task is.
- Nothing is shown as drafted until there is something to draft from.
- Manually traded products send every case that isn't declined to an underwriter.
- Plainer words throughout, such as "Resolve" for "Settle" and "Trading route" for "How will brokers mainly buy it?".
