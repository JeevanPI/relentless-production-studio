import { beforeEach, describe, expect, it } from "vitest";
import * as store from "@/store/studio";
import { buildGuide, buildSteps, changeGuide, landingStep } from "@/domain/guide";
import { BUILD_STEPS, CHANGE_STEPS } from "@/domain/rules";
import { allBuilds, allChanges, buildActions, inbox, shownBuildStep } from "@/domain/studio";

beforeEach(() => store.resetStudio());
const s = () => store.getStudio();
const build = (id: string) => allBuilds(s()).find((b) => b.id === id)!;

/** Adds whatever is missing, so the product can leave Collect. */
const collectAll = (id: string) => {
  store.markNotNeeded(id, "interview", true);
  store.addDocument(id, "rating", "workbook.xlsx");
};

describe("the guide at the top of every workspace", () => {
  it("never offers a button to the step that's already open", () => {
    for (const b of allBuilds(s()))
      for (const step of BUILD_STEPS) expect(buildGuide(s(), b, step.key).go?.to ?? "").not.toMatch(new RegExp(`/${step.key}$`));
    for (const c of allChanges(s()))
      for (const step of CHANGE_STEPS) expect(changeGuide(s(), c, step.key).go?.to ?? "").not.toMatch(new RegExp(`/${step.key}$`));
  });

  it("always says where to go when there is nothing to do on this step", () => {
    for (const b of allBuilds(s()))
      for (const step of BUILD_STEPS) {
        const g = buildGuide(s(), b, step.key);
        if (g.status === "later" || g.status === "done") expect(g.go, `${b.id} ${step.key}`).toBeDefined();
      }
  });

  it("opens a product where its next action is, not at the first unfinished step", () => {
    const b = build("pi-tech");
    expect(landingStep(buildSteps(s(), b), buildActions(b, s().builds[b.id]))).toBe("start");
  });

  it("lists a product at the step its next action is on", () => {
    for (const b of allBuilds(s())) {
      const next = buildActions(b, s().builds[b.id])[0];
      if (next) expect(next.to).toBe(`/builds/${b.id}/${shownBuildStep(b, s().builds[b.id])}`);
    }
    expect(shownBuildStep(build("pi-tech"), s().builds["pi-tech"])).toBe("start");
  });

  it("only moves forwards: no step is done, or needs the TPM, before the ones ahead of it are finished", () => {
    const id = "pi-tech";
    const b = build(id);
    const at = () => BUILD_STEPS.findIndex((x) => x.key === shownBuildStep(b, s().builds[id]));
    const seen = [at()];
    const status = (key: string) => buildSteps(s(), b).find((x) => x.key === key)!.status;
    const act = (fn: () => void) => { fn(); seen.push(at()); };
    // Resolving things early doesn't tick step 2 while step 1 is open.
    for (const i of b.issues) act(() => store.settleIssue(id, i.id, "accepted", "Yes"));
    for (const c of b.concepts) act(() => store.setConcept(id, c.id, "needed"));
    expect(status("check")).toBe("later");
    act(() => store.markNotNeeded(id, "interview", true));
    act(() => store.addDocument(id, "rating", "workbook.xlsx"));
    expect(status("start")).toBe("done");
    expect(status("check")).toBe("done");
    for (const p of b.parts) act(() => store.approvePart(id, p.id));
    act(() => store.runBuildTests(id));
    for (const t of b.tests) if (t.failsFirst) act(() => store.fixBuildTest(id, t.id));
    act(() => store.runBuildTests(id));
    expect(at()).toBe(BUILD_STEPS.findIndex((x) => x.key === "approve"));
    expect(buildActions(b, s().builds[id])[0].title).toMatch(/source documents? approved/);
    expect(seen).toEqual([...seen].sort((x, y) => x - y));
  });

  it("says whose reply it needs", () => {
    const g = buildGuide(s(), build("property-landlords"), "approve");
    expect(g.status).toBe("waiting");
    expect(g.headline).toBe("Waiting to hear from Priya Nair");
  });

  it("keeps asking on a step until everything on it is settled", () => {
    const b = build("pi-tech");
    collectAll(b.id);
    for (const i of b.issues) store.settleIssue(b.id, i.id, "accepted", "Yes");
    const g = buildGuide(s(), b, "check");
    expect(g.tasks.map((t) => t.done)).toEqual([true, false]);
    expect(g.status).toBe("you");
    for (const c of b.concepts) store.setConcept(b.id, c.id, "needed");
    expect(buildGuide(s(), b, "check").headline).toBe("This step is done");
  });

  it("counts down as decisions are made", () => {
    const b = build("pi-tech");
    const left = () => buildGuide(s(), b, "check").tasks[0].note;
    const before = left();
    store.settleIssue(b.id, b.issues[0].id, "accepted", "Yes");
    expect(left()).not.toBe(before);
  });

  it("keeps an unfinished new product on the to-do list", () => {
    store.saveDraft({ step: 0, name: "Cyber for schools", line: "", carrier: "", trading: "referrals", variants: [], brief: "", files: {} });
    expect(inbox(s()).some((i) => i.title === "Finish creating Cyber for schools")).toBe(true);
    store.saveDraft(null);
    expect(inbox(s()).some((i) => i.id === "draft")).toBe(false);
  });
});
