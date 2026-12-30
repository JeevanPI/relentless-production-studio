import { beforeEach, describe, expect, it } from "vitest";
import { P } from "@/data/people";
import * as store from "@/store/studio";
import { findConflict } from "@/domain/conflicts";
import { coverGuide, draftGuide, emailLines, parseEmail, parseTranscript, placeOf, sortFile, usedFrom } from "@/domain/sources";
import { allBuilds, followUps, inbox } from "@/domain/studio";

beforeEach(() => store.resetStudio());
const get = (id: string) => store.getStudio().sources.find((i) => i.id === id)!;

describe("reading transcripts", () => {
  it("reads WebVTT with speaker names, joining cut sentences", () => {
    const { lines, speakers } = parseTranscript(
      "WEBVTT\n\n1\n00:00:05.000 --> 00:00:08.000\n<v Priya Nair>Refer anyone with\n\n2\n00:00:08.000 --> 00:00:10.000\n<v Priya Nair>two claims.</v>\n\n00:01:00.000 --> 00:01:02.000\n<v Alex>Thanks.</v>",
    );
    expect(lines).toMatchObject([{ at: 5, text: "Refer anyone with two claims." }, { at: 60, text: "Thanks." }]);
    expect(Object.values(speakers)).toEqual(["Priya Nair", "Alex"]);
  });
  it("reads SRT, inline names, and name-then-time exports", () => {
    expect(parseTranscript("1\n00:00:01,000 --> 00:00:02,000\nHello there.").lines[0]).toMatchObject({ at: 1, text: "Hello there." });
    expect(parseTranscript("[02:10] Priya: Decline it.\nAlex: Why?").lines).toMatchObject([{ at: 130, text: "Decline it." }, { text: "Why?" }]);
    const otter = parseTranscript("Priya Nair  0:12\nWe need run-off.\n\nAlex Morgan  0:20\nUnderstood.");
    expect(otter.lines).toMatchObject([{ at: 12 }, { at: 20 }]);
    expect(Object.values(otter.speakers)).toEqual(["Priya Nair", "Alex Morgan"]);
  });
});

describe("using a source", () => {
  it("needs people to have been told before a recording is used", () => {
    expect(store.captureSource("int-pi", { method: "upload", file: "a.m4a", notes: "" })).toMatch(/told/);
    expect(get("int-pi").status).toBe("planned");
  });

  it("settles gaps, concepts and parts, and creates questions and actions, without retyping", () => {
    store.markNotNeeded("pi-tech", "interview", true); // skipped first, then held after all
    expect(store.captureSource("int-pi", { method: "upload", file: "call.m4a", notes: "Wants a referral report each month", told: "At the start" })).toBeNull();
    const i = get("int-pi");
    expect(i.sample).toBe(true);
    const targets = i.findings.map((f) => ("id" in f.target ? f.target.id : f.target.type));
    expect(targets).toEqual(expect.arrayContaining(["contract", "us", "sof", "mi"]));
    expect(i.findings.filter((f) => !f.fromNotes).every((f) => i.transcript.some((l) => l.id === f.lineId))).toBe(true);
    expect(store.applySource("int-pi")).toBe(false); // nothing checked yet
    store.acceptAllFindings("int-pi");
    expect(store.applySource("int-pi")).toBe(false); // the limit doesn't match the authority letter
    store.askAboutFinding("int-pi", get("int-pi").findings.find((f) => f.status === "open")!.id);
    expect(store.applySource("int-pi")).toBe(true);
    const pi = store.getStudio().builds["pi-tech"];
    expect(pi.issues.contract.status).toBe("settled");
    expect(pi.issues.us.status).toBe("settled");
    expect(pi.concepts.sof).toBe("needed");
    expect(pi.artefacts.interview.status).toBe("draft");
    expect(pi.artefacts.interview.notNeeded).toBe(false);
    expect(pi.questions.length).toBeGreaterThan(0);
    expect(followUps(store.getStudio()).some((w) => w.type === "action")).toBe(true);
    expect(store.applySource("int-pi")).toBe(false); // only once
  });

  it("sends a question to the insurer when that's who has to answer it", () => {
    store.captureSource("int-pi", { method: "upload", file: "call.m4a", notes: "", told: "At the start" });
    const question = get("int-pi").findings.find((f) => f.kind === "question");
    expect(question?.target).toEqual({ type: "person", party: { role: "insurer", carrier: "Zurich" } });
  });

  it("only takes audio and video as a recording", () => {
    const word = { method: "upload" as const, file: "Fleet proposal.docx", notes: "", told: "At the start" };
    expect(store.captureSource("int-pi", word)).toMatch(/isn't a recording/);
    expect(get("int-pi").status).toBe("planned");
    expect(store.addSource({ type: "voice", title: "Fleet", with: P.underwriter, at: new Date().toISOString() }, word).error).toBeTruthy();
  });

  it("says where each item went, and what each part came from", () => {
    const before = usedFrom(store.getStudio().sources, "pi-tech", { type: "issue", id: "us" });
    expect(before).toEqual([]);
    store.captureSource("int-pi", { method: "notes", notes: "Always decline US customers\nWants a referral report each month" });
    store.acceptAllFindings("int-pi");
    store.applySource("int-pi");
    const { sources } = store.getStudio();
    const build = allBuilds(store.getStudio()).find((b) => b.id === "pi-tech")!;
    expect(get("int-pi").findings.map((f) => placeOf(f, build)?.to)).toEqual(["/builds/pi-tech/check", "/builds/pi-tech/build"]);
    const from = (type: "issue" | "part", id: string, decision?: string) => usedFrom(sources, "pi-tech", { type, id }, decision).map((s) => s.id);
    expect(from("issue", "us", "Always decline US customers")).toEqual(["int-pi"]);
    expect(from("issue", "us", "Something decided later")).toEqual([]);
    expect(from("part", "mi")).toEqual(["int-pi"]);
  });

  describe("undoing it", () => {
    const pi = () => store.getStudio().builds["pi-tech"];
    const take = (notes: string) => {
      const { id } = store.addSource({ type: "interview", title: notes.slice(0, 12), with: P.underwriter, buildId: "pi-tech", at: new Date().toISOString() }, { method: "notes", notes });
      store.acceptAllFindings(id!);
      expect(store.applySource(id!)).toBe(true);
      return id!;
    };
    const ALL = "Always decline US customers\nWe need run-off cover\nWants a referral report each month\nQuestion: how long does it last\nAction: ask for the claims figures";

    it("puts the product back, and returns the items to be checked", () => {
      const before = pi();
      const actions = store.getStudio().actions;
      const id = take(ALL);
      expect(pi().issues.us.status).toBe("settled");
      expect(pi().questions.length).toBe(before.questions.length + 1);
      expect(store.getStudio().actions.length).toBe(actions.length + 1);
      expect(store.undoSource(id)).toBe(true);
      const after = pi();
      expect(after.issues).toEqual(before.issues);
      expect(after.concepts).toEqual(before.concepts);
      expect(after.questions).toEqual(before.questions);
      expect(after.artefacts).toEqual(before.artefacts);
      expect(store.getStudio().actions).toEqual(actions);
      expect(after.parts.mi).toMatchObject({ status: "drafted" });
      expect(after.parts.mi.history.at(-1)!.note).toMatch(/^Took out/);
      expect(get(id)).toMatchObject({ status: "review" });
      expect(store.undoSource(id)).toBe(false);
      expect(store.applySource(id)).toBe(true); // can be used again
    });

    it("works for a source used before Undo existed", () => {
      const before = pi();
      const id = take(ALL);
      store.editSource(id, { use: undefined } as never);
      expect(store.undoSource(id)).toBe(true);
      expect(pi().issues).toEqual(before.issues);
      expect(pi().concepts).toEqual(before.concepts);
      expect(pi().questions).toEqual(before.questions);
      expect(pi().artefacts.interview.status).toBe("missing");
    });

    it("leaves alone what was decided or asked since", () => {
      const id = take(ALL);
      store.settleIssue("pi-tech", "us", "own", "Refer them instead");
      const q = pi().questions.at(-1)!;
      store.answerQuestion("pi-tech", q.id, "Six years");
      store.undoSource(id);
      expect(pi().issues.us.decision).toBe("Refer them instead");
      expect(pi().questions.find((x) => x.id === q.id)?.answer).toBe("Six years");
      store.applySource(id);
      expect(pi().questions.filter((x) => x.text === q.text)).toHaveLength(1);
    });

    it("gives the same result whichever of two sources is undone first", () => {
      const before = pi();
      for (const flip of [false, true]) {
        const ids = [take("Always decline US customers"), take("Never quote for US clients based there")];
        expect(pi().issues.us.decision).toMatch(/US/);
        for (const id of flip ? ids.reverse() : ids) store.undoSource(id);
        expect(pi().issues).toEqual(before.issues);
        expect(pi().artefacts.interview).toEqual(before.artefacts.interview);
      }
    });

    it("makes a new version once tested, and isn't offered on a live product", () => {
      const id = take("Always decline US customers");
      const b = allBuilds(store.getStudio()).find((x) => x.id === "pi-tech")!;
      store.addDocument(b.id, "rating", "workbook.xlsx");
      for (const i of b.issues) if (i.id !== "us") store.settleIssue(b.id, i.id, "accepted", i.suggestion);
      for (const c of b.concepts) store.setConcept(b.id, c.id, "needed");
      for (const p of b.parts) store.approvePart(b.id, p.id);
      expect(store.runBuildTests(b.id)).toBe(true);
      const { version } = pi();
      store.undoSource(id);
      expect(pi().version).toBe(version + 1);
      const studio = store.getStudio();
      const live = { ...studio, builds: { ...studio.builds, "mlp-startups": { ...studio.builds["mlp-startups"], liveAt: "2026-01-01" } } };
      expect(store.canUndoSource(studio, get("int-startups"))).toBe(true);
      expect(store.canUndoSource(live, get("int-startups"))).toBe(false);
    });
  });

  it("discarded items are never used", () => {
    store.captureSource("int-pi", { method: "notes", notes: "Refer one contract above 40% of fee income\nMonthly report please" });
    const [first, second] = get("int-pi").findings;
    expect(first.target).toEqual({ type: "issue", id: "contract" });
    store.updateFinding("int-pi", first.id, { status: "discarded" });
    store.updateFinding("int-pi", second.id, { status: "accepted" });
    store.applySource("int-pi");
    expect(store.getStudio().builds["pi-tech"].issues.contract).toBeUndefined();
  });

  it("must be linked to a product first, and shows in the inbox", () => {
    store.acceptAllFindings("int-charity");
    expect(store.applySource("int-charity")).toBe(false);
    expect(inbox(store.getStudio()).some((x) => x.id === "int-charity-review")).toBe(true);
  });
});

describe("what doesn't match the documents", () => {
  const pi = () => ({ b: allBuilds(store.getStudio()).find((x) => x.id === "pi-tech")!, s: store.getStudio().builds["pi-tech"] });
  const check = (text: string, context = "") => findConflict(text, pi().b, pi().s, context);

  it("finds a figure or territory that differs", () => {
    expect(check("Limits can go up to £10m")).toMatchObject({ source: "Authority letter", says: "Highest limit: £5m", final: true, ask: { role: "insurer" } });
    expect(check("We only want limits up to £2 million")).toMatchObject({ final: false });
    expect(check("Accept fee income up to £15m")).toMatchObject({ source: "Authority letter, section 3", final: true });
    expect(check("We're happy to write US clients")).toMatchObject({ topic: "US and Canada" });
    expect(check("Up to £10m", "How high can the limit go?")).toBeTruthy();
  });
  it("says nothing when it matches, is about something else, or no document covers it", () => {
    for (const text of [
      "The highest limit is £5m", "The limit is £5,000,000", "Never go above a £5m limit", "Refer limits above £2m", "Decline US clients",
      "That limit has served us well", "The maximum fee income for contractors is £1m", "Up to £10m", "Refer 3 or more claims in 5 years",
      "Refer if one contract is over 40% of fee income", "The excess is £10,000",
    ]) expect(check(text), text).toBeUndefined();
  });
  it("follows a replaced document, and one that isn't there says nothing", () => {
    store.replaceDocument("pi-tech", "authority", "v2.pdf");
    expect(check("The highest limit is £5m")).toMatchObject({ says: "Highest limit: £3m" });
    expect(check("The minimum premium is £300")).toBeUndefined();
    store.addDocument("pi-tech", "rating", "workbook.xlsx");
    expect(check("The minimum premium is £300")).toMatchObject({ source: "Rating workbook", final: false });
    store.replaceDocument("pi-tech", "guidelines", "v2.pdf");
    expect(check("Refer anyone with two claims in five years")).toMatchObject({ says: "Previous claims: Refer 1 or more in 5 years" });
  });
  it("compares with what the TPM decided", () => {
    const id = store.createProduct({ name: "C", line: "Cyber", carrier: "AXA", trading: "referrals", brief: "x", variants: [] }, { guidelines: "g.pdf" });
    const at = (text: string) => findConflict(text, allBuilds(store.getStudio()).find((x) => x.id === id)!, store.getStudio().builds[id]);
    expect(at("Refer 3 or more claims in 5 years")).toBeUndefined();
    store.settleIssue(id, "claims", "accepted", "Refer 2 or more claims in 5 years, as REF-07 does on other products.");
    expect(at("Refer 3 or more claims in 5 years")?.source).toMatch(/^Your decision/);
    expect(at("Refer more than one claim, so 2 claims, in 5 years")).toBeUndefined();
    expect(at("Refer two claims in five years")).toBeUndefined();
  });

  const only = () => get("int-pi").findings[0];
  it("has to be decided before anything is used, and can't overrule the authority", () => {
    store.captureSource("int-pi", { method: "notes", notes: "Limits can go up to £10m\nWants a referral report each month" });
    store.acceptAllFindings("int-pi");
    expect(get("int-pi").findings.map((f) => f.status)).toEqual(["open", "accepted"]);
    store.updateFinding("int-pi", only().id, { status: "accepted" });
    expect(store.applySource("int-pi")).toBe(false);
    store.updateFinding("int-pi", only().id, { status: "discarded" });
    expect(store.applySource("int-pi")).toBe(true);
  });
  it("can be asked about, and put back", () => {
    store.captureSource("int-pi", { method: "transcript", text: "Alex: How high can the limit go?\nPriya Nair: Up to £10m.", told: "x", notes: "" });
    expect(only()).toMatchObject({ text: "Highest limit: up to £10m.", status: "open" });
    const before = only();
    store.askAboutFinding("int-pi", before.id);
    expect(only().text).toBe('Authority letter says "Highest limit: £5m", but Priya Nair said "Highest limit: up to £10m". Which is right?');
    store.reopenFinding("int-pi", before.id);
    expect(only()).toEqual(before);
    store.askAboutFinding("int-pi", before.id);
    expect(store.applySource("int-pi")).toBe(true);
    expect(pi().s.questions.at(-1)).toMatchObject({ to: { role: "insurer", carrier: "Zurich" } });
  });
  it("checks an item again when it's edited or picked by hand", () => {
    store.captureSource("int-pi", { method: "notes", notes: "The highest limit is £5m" });
    store.acceptAllFindings("int-pi");
    expect(only().status).toBe("accepted");
    store.updateFinding("int-pi", only().id, { text: "The highest limit is £8m" });
    expect(only().status).toBe("open");
    store.addFinding("int-pi", { kind: "requirement", text: "Limits up to £9m", status: "accepted", target: { type: "part", id: "rules" } });
    expect(get("int-pi").findings.at(-1)!.status).toBe("open");
  });
});

describe("which planned questions were covered", () => {
  const ask = (question: string, notes: string, transcript = "") =>
    coverGuide([{ id: "q", text: question }], { lines: parseTranscript(transcript).lines, notes }, [])[0].covered;
  const US = "Should clients in the US or Canada be declined?";
  const captured = () => get("int-pi").guide.filter((g) => g.covered).map((g) => g.id);

  it("counts an answer in different words", () => {
    expect(ask(US, "Always decline US customers")).toBe(true);
    expect(ask("Which customers should always be declined?", "Never write scaffolders")).toBe(true);
    expect(ask("When should a case be referred to you instead of quoted?", "Refer 2 or more claims in 5 years")).toBe(true);
    expect(ask("Is run-off cover needed when a firm closes?", "Run off for six years")).toBe(true);
  });
  it("doesn't count a different answer, or words scattered across the conversation", () => {
    expect(ask(US, "Always decline drone work")).toBe(false);
    expect(ask(US, "That limit has served us well\nDecline drone work\nCanada is a big market")).toBe(false);
    expect(ask("Who do you want to write, and who do you want to avoid?", "Always decline US customers")).toBe(false);
  });
  it("doesn't count a question nobody could answer", () => {
    expect(ask(US, "Not sure if US clients are declined")).toBe(false);
    expect(ask(US, "", `Alex: ${US}\nPriya: I need to check that.`)).toBe(false);
    expect(ask(US, "", `Alex: ${US}`)).toBe(false);
  });
  it("counts a question that was asked and answered", () => {
    expect(ask(US, "", `Alex: ${US}\nPriya: Yes, every time.`)).toBe(true);
  });
  it("counts a gap that something found will settle", () => {
    store.captureSource("int-pi", { method: "notes", notes: "Refer 2 or more claims in 5 years\nAlways decline US customers" });
    expect(captured()).toEqual(["g2"]);
    store.resetStudio();
    store.captureSource("int-pi", { method: "upload", file: "call.m4a", notes: "", told: "At the start" });
    expect(captured()).toEqual(["g1", "g2", "g3", "g4", "g5"]);
  });
  it("starts with nothing covered on suggested questions", () => {
    const guide = draftGuide(P.underwriter);
    expect(coverGuide(guide, { lines: [], notes: "" }, []).some((g) => g.covered)).toBe(false);
  });
});

describe("reading emails", () => {
  it("reads a saved email, without the greeting, signature or older messages", () => {
    const raw = [
      "From: Tom Whitfield <tom@example.com>", "Subject: =?utf-8?Q?Fees_up_to_=C2=A31m?=", "Date: Mon, 5 Jan 2026 09:10:00 +0000",
      'Content-Type: multipart/alternative; boundary="b1"', "", "--b1", "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: quoted-printable", "",
      "Hi Alex,", "", "The maximum fee income is =C2=A31m for =", "contractors.", "", "- Decline US clients.", "- I'll send the letter by Friday.", "", "Kind regards", "Tom", "",
      "On Fri, 2 Jan 2026 Alex wrote:", "> Never mind this", "--b1", "Content-Type: text/html", "", "<p>Same again</p>", "--b1--",
    ].join("\r\n");
    expect(parseEmail(raw)).toMatchObject({ from: "Tom Whitfield", subject: "Fees up to £1m", sentAt: "2026-01-05T09:10:00.000Z" });
    const { lines, speakers } = emailLines(raw, "Someone");
    expect(lines.map((l) => l.text)).toEqual(["The maximum fee income is £1m for contractors.", "Decline US clients.", "I'll send the letter by Friday."]);
    expect(speakers.s1).toBe("Tom Whitfield");
  });

  it("reads one pasted with no headings", () => {
    expect(emailLines("Hello Alex,\nRefer anyone with\ntwo claims.\n\nThanks,\nPriya", "Priya Nair").lines.map((l) => l.text)).toEqual(["Refer anyone with two claims."]);
  });

  it("puts an email's items where they belong on the product", () => {
    const { id } = store.addSource(
      { type: "email", title: "Contracts", with: P.underwriter, buildId: "pi-tech", at: new Date().toISOString() },
      { method: "email", text: "Refer one contract above 40% of fee income.", notes: "" },
    );
    expect(get(id!).findings[0].target).toEqual({ type: "issue", id: "contract" });
  });

  it("keeps nothing when an email has no words", () => {
    const before = store.getStudio().sources.length;
    expect(store.addSource({ type: "email", title: "Empty", with: P.underwriter, at: new Date().toISOString() }, { method: "email", text: "Hi,", notes: "" }).error).toBeTruthy();
    expect(store.getStudio().sources).toHaveLength(before);
  });
});

describe("sorting what the TPM adds", () => {
  const ids = ["authority", "rating", "guidelines", "questions", "wording", "templates"];
  it.each([
    ["Zurich authority letter v2.pdf", "", "doc:authority"],
    ["PI rating workbook.xlsx", "", "doc:rating"],
    ["policy-wording.docx", "", "doc:wording"],
    ["scan0001.pdf", "", ""],
    ["Teams call.mp4", "", "interview"],
    ["WhatsApp voice note.ogg", "", "voice"],
    ["call.vtt", "", "transcript"],
    ["Re fees.eml", "", "email"],
    ["export.txt", "From: Tom\nSubject: Fees\n\nHello", "email"],
    ["otter.txt", "Priya Nair  0:12\nRefer it.\n\nAlex Morgan  0:20\nWhy?", "transcript"],
    ["thoughts.txt", "Refer big contracts", "notes"],
  ])("%s", (name, text, what) => expect(sortFile(name, text, ids)).toBe(what));
});
