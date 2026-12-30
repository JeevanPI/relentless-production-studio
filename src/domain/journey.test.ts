import { describe, expect, it } from "vitest";
import { BUILDS } from "@/data/builds";
import { makeBuild } from "@/data/buildTemplate";
import type { InsuranceClass, TradingRoute } from "@/data/types";
import { CLASS_RULES } from "@/data/definitionContent";
import { documentHtml } from "@/features/products/documents";
import { documentsSent, exampleAnswer, filledFrom, formPages, outcomeOf } from "@/domain/journey";
import { daysAgo, inputDate } from "@/lib/dates";

const make = (line: InsuranceClass = "Cyber", trading: TradingRoute = "referrals") =>
  makeBuild({ name: "X", line, carrier: "AXA", trading, brief: "", variants: [] });
const filled = (b = make()) => Object.fromEntries(formPages(b).flatMap((p) => p.fields).map((f) => [f.id, exampleAnswer(b, f)]));
const LINES: InsuranceClass[] = ["Cyber", "Management Liability", "Professional Indemnity", "Haulage Motor Fleet", "Property", "Other"];

describe("the preview as a broker", () => {
  it("asks every question in the draft once, for every class and trading route", () => {
    for (const line of LINES)
      for (const trading of ["automatic", "referrals", "aggregator", "manual"] as const) {
        const b = make(line, trading);
        const fields = formPages(b).flatMap((p) => p.fields);
        expect(fields.map((f) => f.text)).toEqual(b.parts.find((p) => p.id === "questions")!.rows.map((r) => r[1]));
        expect(new Set(fields.map((f) => f.id)).size).toBe(fields.length);
        for (const f of fields) if (f.kind === "choice") expect(f.options.length, f.text).toBeGreaterThan(0);
      }
  });

  it("gives a price for the example answers, unless every case goes to an underwriter", () => {
    for (const line of LINES)
      for (const trading of ["automatic", "referrals", "aggregator", "manual"] as const) {
        const b = make(line, trading);
        expect(outcomeOf(b, filled(b)).result, `${line} ${trading}`).toBe(trading === "manual" ? "refer" : "quote");
      }
  });

  it("applies the draft's own rules, and a decline wins over a referral", () => {
    const b = make();
    const ids = (change: Record<string, string>) => outcomeOf(b, { ...filled(b), ...change }).rules.map((r) => r.id);
    expect(ids({ "Q-CLM-01": "2 or more" })).toEqual(["REF-07"]);
    expect(ids({ "Q-CLM-01": "2 or more", "Q-TER-01": "US or Canada" })).toEqual(["DEC-01"]);
    expect(ids({ limit: "£5m" })).toEqual(["REF-21", "REF-N09"]);
    expect(ids({ "Q-COV-01": inputDate(daysAgo(10)) })).toEqual(["REF-N08"]);
    expect(ids({ "Q-COV-01": inputDate(daysAgo(40)) })).toEqual(["DEC-08"]);
    expect(ids({ paid: "5000" })).toEqual(["REF-N10"]);
    // A rule taken out of the draft stops applying.
    const without = { ...b, parts: b.parts.map((p) => (p.id === "rules" ? { ...p, rows: p.rows.filter((r) => r[0] !== "REF-07") } : p)) };
    expect(outcomeOf(without, { ...filled(b), "Q-CLM-01": "2 or more" }).result).toBe("quote");
  });

  it("sends an empty building on Small landlords to an underwriter, as its brief asks", () => {
    const b = BUILDS.find((x) => x.id === "property-landlords")!;
    const answers = { ...filled(b), "Is any property empty for more than 30 days?": "Yes" };
    expect(outcomeOf(b, answers)).toMatchObject({ result: "refer", rules: [{ id: "REF-PRP-01" }] });
  });

  it("can set off every rule for a class on its own, from a question that's really on the form", () => {
    const tries = ["Yes", "No", "Less often", "Directly", "Never", "Abroad", "Red", "-1", "1800", "99", "200000"];
    for (const line of LINES) {
      const b = make(line);
      const fields = formPages(b).flatMap((p) => p.fields);
      for (const rule of CLASS_RULES[line]) {
        const field = fields.find((f) => f.id === rule.question);
        expect(field, rule.question).toBeDefined();
        const fires = tries
          .filter((v) => field!.kind === "number" || field!.options.includes(v))
          .some((v) => outcomeOf(b, { ...filled(b), [rule.question]: v }).rules.map((r) => r.id).join() === rule.id);
        expect(fires, rule.id).toBe(true);
      }
    }
  });

  it("declines an automatic product when a statement isn't true", () => {
    const b = make("Cyber", "automatic");
    expect(outcomeOf(b, { ...filled(b), "SOF-02": "False" })).toMatchObject({ result: "decline", rules: [{ id: "DEC-03" }] });
  });

  it("prices from the drafted factors, never below the minimum", () => {
    const b = make();
    const price = (change: Record<string, string>) => outcomeOf(b, { ...filled(b), "Q-BUS-04": "Medium-risk trade", ...change }).premium;
    expect(price({})).toBe(250);
    expect(price({ "Q-BUS-04": "Low-risk trade" })).toBe(250);
    expect(price({ limit: "£2m", optional: "1" })).toBeCloseTo(370);
  });

  it("shows the documents the draft sends at each point, filled in from the answers", () => {
    const b = make();
    expect(documentsSent(b, "quote")).toEqual(["Quote summary"]);
    expect(documentsSent(b, "refer")).toEqual(["Referred quote"]);
    expect(documentsSent(b, "bound")).toEqual(["Policy schedule", "Policy wording"]);
    expect(documentsSent(b, "decline")).toEqual([]);
    const answers = { ...filled(b), "Q-BUS-01": "Smith & <Sons>", "Q-BUS-04": "Medium-risk trade", limit: "£2m", excess: "£1,000", "Q-COV-01": "2027-02-01" };
    const schedule = documentHtml("Policy schedule", { ...b, version: 1 }, filledFrom(b, answers));
    // 250 x 1.3 x 0.95 = 308.75, plus 12% tax of 37.05.
    for (const text of ["Smith &amp; &lt;Sons&gt;", "£2,000,000", "£1,000 for each claim", "£308.75", "£37.05", "£345.80", "1 Feb 2027"]) expect(schedule).toContain(text);
    const referred = documentHtml("Referred quote", { ...b, version: 1 }, filledFrom(b, { ...answers, "Q-CLM-01": "2 or more" }));
    expect(referred).toContain("2 or more claims in 5 years");
  });
});
