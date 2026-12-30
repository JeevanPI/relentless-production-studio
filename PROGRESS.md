# Progress

Where Product Studio stands, what was decided and why, and what is still open. Newest work first.
Update it with every piece of work: add to the log, and move anything settled out of "Open questions".

**Last updated:** 30 December 2026

## Where it stands

- **Stage:** clickable frontend for the client demo. All data is made up, the seven agents are simulated, and nothing is
  sent or connected.
- **User stories:** 48 of 54 on screen, 4 partly, 2 changed by the client. See
  [story coverage](docs/STORY_COVERAGE.md).
- **Checks:** 89 unit tests, type check, lint and build all pass.
- **Branch:** `product-studio-ui`. Not merged into `main`.

## Decisions

| Decision | Why |
|---|---|
| The TPM is the only user. Nobody else signs in | The client confirmed it. The TPM asks people outside the app and records their replies |
| The client's "Userstory" documents are the source of truth | Anything not asked for there, or since, should be questioned |
| Products go live on Insly | It is the trading platform. Confirmed 30 December 2026 |
| No risk scoring or VRI in Product Studio | The Haulage system does that, for underwriters, before a quote. Product Studio builds the product itself |
| Steps only move forwards | Being sent back to Collect was confusing. Only a change, such as replacing a document, reopens a step |
| One approval per person, covering the product and their documents | Asking for each document, then the product, asked the same people twice. Who approved each document version is still recorded (PS-1.5), and one can still be recorded early |
| Interviews, emails and notes aren't approved | They are evidence. The TPM checks what was found in them |
| Any new or replaced file after testing makes a new version | People approve the documents with the product, so a changed document has to clear the approvals |
| Trading route stays on Create product | Story PS-1.1 asks for it, and it decides which questions, rules and documents are built |

## Open questions for the client

1. How does a finished product get into Insly: through an API, by importing a file, or by typing it in? (PS-0.2)
2. Is the lead underwriter interview required for every product? It can be skipped for now.
3. Who approves the underwriting guidelines, question set and rating workbook? Shown as "To confirm" (PS-0.3)
4. Which note-taker is used for calls, and how long should recordings be kept?
5. What does "live" mean, and when do the two weeks start and end?
6. Is one approval per person, covering their documents, acceptable to the insurers and to Compliance?
7. Should the approval pack hold a target market statement and a fair value assessment? UK product rules (FCA PROD 4) expect
   the maker of a product to have these, unless the product is exempt. Compliance needs to say what applies, and who is the lead manufacturer.
8. Are the referral rules for each class right, and their thresholds? They are examples, for the lead underwriter to confirm.
9. Which other classes of insurance should be in the list, with questions and rules of their own? The TPM can add any class by name.

## Known limits of the demo

- The check against documents uses simple rules on example contents, because Word, PDF and Excel files aren't read. It only runs while
  a source is being checked: a document added later isn't compared with sources already used.
- Speech-to-text isn't connected, so recordings show a sample transcript.
- Libraries in the knowledge base can be read but not edited (PS-0.4).
- Products that were live before Product Studio show a sample of their questions and rules, and say so. Products built in
  the app show everything.
- Sending a part back makes a new version, but the simulated agents don't rewrite its questions. The preview reads the draft,
  so it will follow when they do.
- Added documents can be opened until the page is refreshed. After that an example is shown, and says so.
- Work is saved in one browser only. **Start again with fresh data** clears it, including products you created.

## Next

- [ ] Walk through the whole flow and note any wording that is unclear
- [ ] Put the open questions to the client
- [ ] Open a pull request into `main`

## Log

### 30 December 2026

**What was said is checked against the documents**
- Limits, fee income and turnover caps, minimum premium, claims thresholds and loadings, and US or Canadian customers are compared with
  the authority letter, the other documents and the TPM's own decisions. This covers interviews, emails, voice notes and notes.
- Anything that doesn't match is listed first, next to what the document says. The TPM keeps the document, uses what was said, or asks
  the person who can settle it. Nothing from the source is used until each one is decided, and "Keep all" leaves them out.
- The insurer's authority can't be overruled, only asked about.
- The sample call now has one mismatch, a £10m limit, to show this.

**A clearer overview for live products**
- Says first whether anything is wrong or in progress. Then what's in the product, how a case moves through it, how it's selling, and
  who approved it or its latest versions. Each figure opens the part it counts.
- The blue frame that could appear around a whole tab is gone, on every page with tabs.

**Nothing moves on without approval**
- Parts can't be approved while something is missing, a gap is open or a concept isn't confirmed. Tests can't run until every part is
  approved. Before, both were allowed early on a new product. Changes to live products already worked this way on screen.
- "Look ahead" at the bottom of a step is now "Continue", locked until the step is finished, and says what is left. The steps at the
  top still open, to look only. Collect still leads on freely, because collecting and checking overlap.
- Follows the user stories: the TPM approves every step (overview, PS-3.7), and sign-off gates can't be switched off (PS-9.3).

**The interview stands out in Collect**
- It has its own highlighted section above the documents, with the questions that are ready and how many gaps it can settle. Before,
  it was one more row in the document list.
- It is marked as recommended, not required, until the client answers question 2. It isn't counted as a document any more.

**Adding a class of insurance**
- Create product has "Add another class" in place of "Other". The name shows on the product and in filters, and is offered next time.
- A new class starts with the general questions, referral rules and price bands. Typing one that's already there uses that one.

**Where each source was used**
- A used source lists where each item went, with a link. Parts and decided gaps on the product link back to the source.
- Only audio and video can be added as a recording or voice note. A Word file added as a voice note used to get a sample transcript,
  whose made-up items could then be used on the product.
- The audio player is no longer cut off.
- **Undo** takes what a source added back off the product, and the items can be checked again or the source deleted. Anything
  decided since, and any question someone has already been asked, is left alone. Live products need a change instead.

**Interviews are part of the product, not a separate flow**
- The interview page shows the product's own six steps, with Collect open, instead of three steps of its own. So do emails and notes.
- Using what was found goes straight back to the product, at the step that needs the TPM next.
- Adding the conversation comes first. The questions are an optional list to have on the call, and can be copied.
- The questions can't be ticked any more. The Analyst agent works out which were covered, and replaced the ticks anyway.
- A planned question counts as covered when it was answered: by something that settles its gap, by one sentence on the same
  point, or by a reply when it was asked. Before, it only counted shared words, and missed "decline" for "declined".

**Referral rules for each class**
- Each class now has 4 to 7 referral rules of its own, such as empty buildings for Property. They show in Draft and build and
  decide the result in the preview.
- Automatic products don't ask these questions, and manual ones already send every case to an underwriter, so neither changes.
- Rule counts are worked out from the rules, not typed in.

**Preview as a broker** (was "Try the broker journey")
- Asks every question in the draft, page by page, and applies the draft's own rules and prices. Before, it was five fixed questions.
- Names the rules behind a decline or referral. Example answers can fill one page or every page.
- Buttons at the top jump to any page. The result opens once every question is answered.
- The result shows the documents the broker would receive, filled in from the answers.
- The territory question now offers US or Canada. The rule that declines them had no answer to act on.

**One approval per person**
- Step 5 has three approvals, however many files were added. Each lists the documents it covers, and each document opens.
- Early document approvals are optional, under More in Collect, and are no longer listed as something to chase.
- Files added together for one document are kept together. Before, the second replaced the first.
- The approval pack says which documents aren't approved yet, instead of naming the approver as if they were.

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
