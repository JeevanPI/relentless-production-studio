import { beforeEach, describe, expect, it } from "vitest";
import { makeBuild, makeVariant } from "@/data/buildTemplate";
import { builtCode, builtParts } from "@/domain/built";
import { P, TPM_NAME } from "@/data/people";
import { draftMessage } from "@/domain/messages";
import { exampleAnswer, formPages, outcomeOf } from "@/domain/journey";
import * as store from "@/store/studio";
import { buildSignOffBlock, buildReadiness, currentBuildStep, documentsCovered, goLiveBlock, impactCounts, testBlock, testStatus } from "@/domain/rules";
import { addedClasses, allBuilds, allChanges, buildActions, checksFor, classOf, inbox, liveProducts, followUps, followUpsByPerson, matchClass, waitingOn } from "@/domain/studio";

const build = (id: string) => ({ b: allBuilds(store.getStudio()).find((x) => x.id === id)!, s: store.getStudio().builds[id] });
const change = (id: string) => ({ c: allChanges(store.getStudio()).find((x) => x.id === id)!, s: store.getStudio().changes[id] });

beforeEach(() => store.resetStudio());

/** Takes a new product from the brief to "ready for the TPM to sign". */
function readyProduct(trading: "referrals" | "aggregator" = "referrals") {
  const id = store.createProduct(
    { name: "Test product", line: "Cyber", carrier: "AXA", trading, brief: "x".repeat(130), variants: [makeVariant("Standard", trading)] },
    {},
  );
  const { b } = build(id);
  for (const a of b.artefacts) if (a.id !== "brief") store.addDocument(id, a.id, `${a.id}.pdf`);
  for (const i of b.issues) store.settleIssue(id, i.id, "accepted", i.suggestion);
  for (const c of b.concepts) if (c.verdict === "to_confirm") store.setConcept(id, c.id, "not_needed");
  for (const m of b.mapping) if (!m.suggested) store.setMapping(id, m.id, m.options[0]);
  for (const p of b.parts) store.approvePart(id, p.id);
  store.runBuildTests(id);
  store.fixBuildTest(id, "pricing");
  store.runBuildTests(id);
  return id;
}

describe("new products", () => {
  it("goes from brief to live, and joins the live products", () => {
    const id = readyProduct();
    store.signBuild(id, "tpm");
    store.signBuild(id, "underwriter");
    expect(store.signBuild(id, "insurer")).toBe(false); // no pack yet
    const pack = followUps(store.getStudio()).filter((f) => f.workId === id && f.pack);
    expect(pack).toHaveLength(1);
    store.markAsked(pack);
    expect(store.signBuild(id, "insurer")).toBe(true);
    expect(store.goLive(id)).toBe(false); // no date yet
    store.setBuildDate(id, new Date().toISOString());
    expect(store.goLive(id)).toBe(true);
    expect(liveProducts(store.getStudio())).toHaveLength(8);
    expect(buildActions(build(id).b, build(id).s)).toHaveLength(0);
  });

  it("has no draft to approve until the document it's built from is added", () => {
    const id = store.createProduct({ name: "Empty", line: "Cyber", carrier: "AXA", trading: "referrals", brief: "Cyber", variants: [makeVariant("Standard", "referrals")] }, {});
    for (const p of build(id).b.parts) store.approvePart(id, p.id);
    expect(build(id).b.parts.every((p) => build(id).s.parts[p.id].status === "drafted")).toBe(true);
    store.addDocument(id, "rating", "workbook.xlsx");
    store.approvePart(id, "rating"); // drafted now, but the other documents are still missing
    expect(build(id).s.parts.rating.status).toBe("drafted");
  });

  it("can't move on without each approval", () => {
    const id = store.createProduct({ name: "Gates", line: "Cyber", carrier: "AXA", trading: "referrals", brief: "x".repeat(130), variants: [makeVariant("Standard", "referrals")] }, {});
    const { b } = build(id);
    const [first, ...others] = b.parts;
    const tries = () => { store.approvePart(id, first.id); store.runBuildTests(id); };
    const nothing = () => { tries(); expect(build(id).s.parts[first.id].status).toBe("drafted"); expect(build(id).s.runs).toEqual([]); };
    nothing();
    for (const a of b.artefacts) if (a.id !== "brief" && a.id !== "interview") store.addDocument(id, a.id, "a.pdf");
    nothing();
    store.markNotNeeded(id, "interview", true);
    nothing();
    for (const i of b.issues) store.settleIssue(id, i.id, "accepted", i.suggestion);
    nothing();
    for (const c of b.concepts) if (c.verdict === "to_confirm") store.setConcept(id, c.id, "not_needed");
    tries();
    expect(build(id).s.parts[first.id].status).toBe("approved");
    expect(build(id).s.runs).toEqual([]);
    for (const p of others) store.approvePart(id, p.id);
    store.runBuildTests(id);
    expect(build(id).s.runs).toHaveLength(1);
    expect(store.signBuild(id, "tpm")).toBe(false); // one test still fails
    store.reopenIssue(id, b.issues[0].id);
    expect(testBlock(b, build(id).s)).toMatch(/still open/);
  });

  it("doesn't test a change to live products before its edits are approved", () => {
    const runs = change("ch-105").s.runs.length;
    expect(store.runChangeTests("ch-105")).toBe(false);
    expect(change("ch-105").s.runs).toHaveLength(runs);
  });

  it("sends every case on a manually traded product to an underwriter, unless it's declined", () => {
    const b = makeBuild({ name: "Fleet", line: "Haulage Motor Fleet", carrier: "Zurich", trading: "manual", brief: "Fleet", variants: [makeVariant("Standard", "manual")] });
    expect(b.concepts.find((c) => c.id === "sof")!.verdict).toBe("not_needed");
    expect(b.parts.find((p) => p.id === "rules")!.rows.filter((r) => r[2] === "Refer")).toHaveLength(1);
    const answers = Object.fromEntries(formPages(b).flatMap((p) => p.fields).map((f) => [f.id, exampleAnswer(b, f)]));
    expect(outcomeOf(b, answers)).toMatchObject({ result: "refer", rules: [{ id: "REF-ALL" }] });
  });

  it("shows everything in a finished product, and the counts match what's listed", () => {
    for (const trading of ["automatic", "referrals", "aggregator", "manual"] as const) {
      const b = makeBuild({ name: "X", line: "Cyber", carrier: "AXA", trading, brief: "", variants: [] });
      const rows = (id: string) => b.parts.find((p) => p.id === id)!.rows;
      expect(rows("questions")).toHaveLength(trading === "automatic" ? 19 : 35);
      expect(rows("questions").filter((r) => r[3].startsWith("Library"))).toHaveLength(trading === "automatic" ? 13 : 21);
      expect(rows("rules").filter((r) => r[2] === "Decline")).toHaveLength(9);
      expect(rows("rules").filter((r) => r[2] === "Refer")).toHaveLength({ automatic: 0, manual: 1, referrals: 21, aggregator: 21 }[trading]);
      expect(rows("rating")).toHaveLength(10); // nine factors and the minimum premium
    }
    for (const p of liveProducts(store.getStudio())) {
      const built = builtParts(store.getStudio(), p);
      const list = built.find((x) => x.id === "rules")!;
      expect(list.sample ? list.rows.length < p.declineRules + p.referralRules : list.rows.length === p.declineRules + p.referralRules).toBe(true);
      expect(built.find((x) => x.id === "documents")!.rows).toHaveLength(p.documents.length);
      // Not on live products until that change is released.
      expect(builtCode(p, built)).not.toContain("VULN");
    }
  });

  it("keeps the sign-off order and stops the pack going early", () => {
    const id = readyProduct();
    expect(store.signBuild(id, "underwriter")).toBe(false);
    const approvals = () => followUps(store.getStudio()).filter((f) => f.workId === id && f.type === "signoff");
    expect(approvals()).toHaveLength(0);
    store.signBuild(id, "tpm");
    expect(approvals().map((f) => f.party.role)).toEqual(["underwriter"]);
  });

  it("won't let anyone sign while a test fails", () => {
    const { b, s } = build("mlp-startups");
    expect(testStatus(s)).toBe("failed");
    expect(buildSignOffBlock(b, s, "tpm")).toBe("Some tests are failing");
  });

  it("clears sign-offs and makes tests stale when a part is sent back", () => {
    store.sendBackPart("property-landlords", "rules", "Refer flats above shops", true);
    const { b, s } = build("property-landlords");
    expect(s.signedOff).toEqual({});
    expect(s.asked).toEqual({});
    expect(testStatus(s)).toBe("stale");
    expect(currentBuildStep(b, s)).toBe("build");
    expect(store.getStudio().lessons[0]).toMatchObject({ text: "Refer flats above shops", status: "proposed" });
  });

  it("clears sign-offs when a document is replaced, and reopens only the parts it affects", () => {
    store.replaceDocument("property-landlords", "rating", "v2.xlsx");
    const { s } = build("property-landlords");
    expect(s.signedOff).toEqual({});
    expect(s.parts.rating.status).toBe("drafted");
    expect(s.parts.questions.status).toBe("approved");
  });

  it("covers each person's documents with their one approval of the product", () => {
    const id = readyProduct();
    const status = (doc: string) => build(id).s.artefacts[doc].status;
    expect(buildReadiness(build(id).b, build(id).s)).toBeNull(); // no document approvals first
    store.signBuild(id, "tpm");
    expect([status("brief"), status("templates"), status("guidelines")]).toEqual(["signed_off", "signed_off", "draft"]);
    const [ask] = followUps(store.getStudio()).filter((f) => f.workId === id);
    expect(ask.ask).toContain("Underwriting guidelines, version 1 (guidelines.pdf)");
    expect(ask.ask).not.toContain("Policy wording");
    store.signBuild(id, "underwriter", 'Email, 3 Jan: "Approved"');
    for (const doc of ["guidelines", "questions", "rating"]) expect(build(id).s.artefacts[doc]).toMatchObject({ status: "signed_off", evidence: 'Email, 3 Jan: "Approved"' });
    expect([status("authority"), status("wording")]).toEqual(["draft", "draft"]);
  });

  it("covers every document that needs approving exactly once, and never the interview", () => {
    for (const b of allBuilds(store.getStudio())) {
      const s = store.getStudio().builds[b.id];
      const covered = b.signOffs.flatMap((x) => documentsCovered(b, s, x.id).map((a) => a.id));
      const expected = b.artefacts.filter((a) => a.id !== "interview" && s.artefacts[a.id].status !== "missing").map((a) => a.id);
      expect([...covered].sort()).toEqual([...expected].sort());
    }
  });

  it("clears approvals when any document changes, even if the agents find no differences", () => {
    const id = readyProduct();
    store.signBuild(id, "tpm");
    store.replaceDocument(id, "wording", "v2.pdf");
    store.approvePart(id, "documents");
    store.runBuildTests(id);
    store.signBuild(id, "tpm");
    expect(build(id).s.signedOff).toHaveProperty("tpm");
    store.replaceDocument(id, "wording", "v3.pdf"); // the mock has no differences left to show
    expect(build(id).s.signedOff).toEqual({});
    expect(testStatus(build(id).s)).toBe("stale");
  });

  it("keeps several files for one document, as one new version", () => {
    const id = readyProduct();
    const before = build(id).s.version;
    store.replaceDocument(id, "wording", "wording.pdf");
    store.attachFile(id, "wording", "endorsement-1.pdf");
    store.attachFile(id, "wording", "endorsement-2.pdf");
    expect(build(id).s.artefacts.wording).toMatchObject({ file: "wording.pdf", extra: ["endorsement-1.pdf", "endorsement-2.pdf"] });
    expect(build(id).s.version).toBe(before + 1);
  });

  it("only chases a document's own approval if the TPM asked for it early", () => {
    const names = (id: string) => followUpsByPerson(store.getStudio()).flatMap((p) => p.items).filter((f) => f.workId === id && f.type === "review").map((f) => f.refId);
    expect(names("pi-tech").sort()).toEqual(["authority", "wording"]);
  });

  it("needs every aggregator field matched before the mapping is approved", () => {
    expect(store.approvePart("cyber-sole", "aggregator")).toBe(false);
    store.setMapping("cyber-sole", "territory", "post_code");
    expect(store.approvePart("cyber-sole", "aggregator")).toBe(true);
  });

  it("closes a gap when the TPM records the answer", () => {
    store.addQuestion("pi-tech", P.underwriter, "What threshold?", "contract");
    const question = () => followUps(store.getStudio()).find((f) => f.type === "question")!;
    expect(question().askedAt).toBeUndefined();
    store.markAsked([question()]);
    expect(waitingOn(store.getStudio()).some((f) => f.id === question().id)).toBe(true);
    store.answerQuestion("pi-tech", build("pi-tech").s.questions[0].id, "40%");
    expect(build("pi-tech").s.issues.contract).toMatchObject({ status: "settled", decision: "40%" });
  });

  it("can't go live without sign-offs", () => {
    const { b, s } = build("property-landlords");
    expect(goLiveBlock(b, s)).toBe("2 approvals still needed");
  });
});

describe("changes", () => {
  it("counts the impact of the vulnerable-customer change", () => {
    const counts = impactCounts(change("ch-104").c);
    expect(counts).toMatchObject({ products: 7, agent: 21, people: 16 });
  });

  it("holds the release until people's tasks and the earlier change are done", () => {
    const { c } = change("ch-104");
    for (const f of c.findings) store.decideFinding(c.id, f.id, "accepted", f.suggestion);
    store.approveEdits(c.id);
    store.runChangeTests(c.id);
    store.fixChangeTest(c.id, "referral");
    store.runChangeTests(c.id);
    for (const s of c.signOffs) expect(store.signChange(c.id, s.id)).toBe(true);
    store.setChangeDate(c.id, new Date().toISOString());
    expect(store.releaseChange(c.id)).toBe(false);
    for (const t of c.tasks) store.completeTask(c.id, t.id, true);
    expect(checksFor(store.getStudio(), c).filter((x) => !x.done).map((x) => x.id)).toEqual(["after-ch-103"]);
    store.signChange("ch-103", "axa");
    store.completeTask("ch-103", "rates", true);
    store.setChangeDate("ch-103", new Date().toISOString());
    expect(store.releaseChange("ch-103")).toBe(true);
    expect(store.releaseChange(c.id)).toBe(true);
    const mlp = liveProducts(store.getStudio()).find((p) => p.id === "mlp-companies")!;
    expect(mlp).toMatchObject({ version: 11, questions: 48, ratingVersion: "MLP workbook v5" });
  });

  it("re-tests a platform fix once its edits are approved", () => {
    store.decideFinding("ch-105", "cause", "accepted", "ok");
    store.approveEdits("ch-105");
    expect(testStatus(change("ch-105").s)).toBe("stale");
    store.runChangeTests("ch-105");
    expect(testStatus(change("ch-105").s)).toBe("passed");
  });

  it("flags work in progress on the same products when a change is raised", () => {
    const id = store.raiseChange({ title: "New rule", summary: "", source: "Authority change", kind: "rule", raisedBy: "Me", productIds: ["mlp-companies"] });
    const { c } = change(id);
    expect(c.ref).toBe("CH-106");
    expect(c.findings.filter((f) => f.after)).toHaveLength(2);
  });
});

describe("one user", () => {
  it("records everything as done by the TPM or an agent, never by anyone else", () => {
    const { b } = build("property-landlords");
    store.signBuild(b.id, "underwriter", 'Email, 3 Jan: "Approved"');
    expect(build(b.id).s.evidence.underwriter).toContain("Email");
    expect(new Set(store.getStudio().events.filter((e) => !e.agent).map((e) => e.person))).toEqual(new Set([TPM_NAME]));
  });

  it("puts everything needed from one person in one message, and notes when it was sent", () => {
    const zurich = followUpsByPerson(store.getStudio()).find((p) => p.party.carrier === "Zurich")!;
    expect(zurich.items.length).toBeGreaterThan(1);
    const text = draftMessage(zurich.items);
    expect(text).toMatch(/^Hi Tom,/);
    for (const i of zurich.items) expect(text).toContain(i.ask);
    store.markAsked(zurich.items);
    const after = followUpsByPerson(store.getStudio()).find((p) => p.party.carrier === "Zurich")!;
    expect(after.items.every((i) => i.askedAt)).toBe(true);
  });

  it("reminds the TPM to chase late replies", () => {
    expect(inbox(store.getStudio()).some((i) => i.kind === "chase" && i.title === "Chase Priya Nair")).toBe(true);
  });

  it("clears approvals on a new version, but not the tasks people were asked to do", () => {
    store.sendBackEdit("ch-104", change("ch-104").c.edits[0].id, "Shorter");
    expect(change("ch-104").s.asked).toHaveProperty("task:training");
  });
});

describe("inbox", () => {
  it("puts a break on live products first", () => {
    expect(inbox(store.getStudio())[0].workId).toBe("ch-105");
  });

  it("writes every action to the audit trail", () => {
    const before = store.getStudio().events.length;
    store.setConcept("pi-tech", "sof", "needed");
    expect(store.getStudio().events.length).toBe(before + 1);
  });
});

describe("adding a class of insurance", () => {
  const add = (customClass: string) =>
    store.createProduct({ name: "Cargo", line: "Other", customClass, carrier: "AXA", trading: "referrals", brief: "Cargo", variants: [makeVariant("Standard", "referrals")] }, {});

  it("keeps its name on the product and offers it again", () => {
    store.resetStudio();
    expect(addedClasses(store.getStudio())).toEqual([]);
    const id = add(" Marine Cargo ");
    const b = store.getStudio().customBuilds.find((x) => x.id === id)!;
    expect(classOf(b)).toBe("Marine Cargo");
    expect(b.parts.find((p) => p.id === "questions")!.rows.length).toBe(35);
    expect(addedClasses(store.getStudio())).toEqual(["Marine Cargo"]);
  });
  it("uses the class that's already there, however it's typed", () => {
    expect(matchClass(" cyber ", [])).toEqual({ line: "Cyber", customClass: undefined });
    expect(matchClass("marine  cargo", ["Marine Cargo"])).toEqual({ line: "Other", customClass: "Marine Cargo" });
    expect(matchClass("Travel", ["Marine Cargo"])).toEqual({ line: "Other", customClass: "Travel" });
  });
});
