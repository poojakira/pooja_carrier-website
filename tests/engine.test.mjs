import assert from "node:assert/strict";
import { test } from "node:test";

import { runAtsRobot } from "../lib/ats-robot.ts";
import { atsReadiness, evaluateRole } from "../lib/engine.ts";
import { tweakResume } from "../lib/tweaker.ts";

const resume = [
  "Security Engineer",
  "Experience",
  "- Built a Python IAM review tool with 25 rule checks in 2026.",
  "Education",
  "Master of Information Technology",
  "Skills",
  "Python, IAM, API security"
].join("\n");

test("explicit citizenship and no-sponsorship language blocks constrained candidates", () => {
  const job = "Security Engineer. US citizenship required. No visa sponsorship. Must use Python.";
  const result = evaluateRole(resume, job, true);
  assert.equal(result.verdict, "Do not apply");
  assert.equal(result.workAuth, "block");
  assert.equal(result.sponsorship.label, "Restrictive authorization language");
});

test("posting-based sponsorship support never becomes an employer guarantee", () => {
  const job = "Security Engineer. We will sponsor employment visas. Python experience required.";
  const result = evaluateRole(resume, job, true);
  assert.equal(result.sponsorship.label, "Explicit sponsorship support");
  assert.ok(result.sponsorship.reasons.length > 0);
  assert.match(result.roleAlignment.disclaimer, /cannot predict hiring/i);
});

test("missing sponsorship language remains a review requirement", () => {
  const result = evaluateRole(resume, "Security engineer role. Python required.", true);
  assert.equal(result.sponsorship.label, "Sponsorship unclear");
  assert.equal(result.workAuth, "review");
});

test("ATS evidence gate blocks newly fabricated numerical achievements", () => {
  const tailored = resume + "\n- Increased enterprise revenue by 999% in 2026.";
  const result = runAtsRobot(resume, tailored, "Security Engineer. Python required.");
  assert.equal(result.pass, false);
  assert.equal(result.verdict, "BLOCKED");
  assert.ok(result.checks.some((check) => check.id === "evidence" && check.status === "block"));
});

test("resume rewriting preserves existing numerical evidence", () => {
  const result = tweakResume(resume, "Security Engineer. Python and IAM required.");
  assert.match(result.rewrittenResume, /25 rule checks/);
  assert.equal(result.integrityScore, 100);
});

test("readiness evaluation stays bounded and signals missing sections", () => {
  const result = atsReadiness("Experience\n- Wrote software");
  assert.ok(result.score >= 0 && result.score <= 100);
  assert.ok(result.fixes.some((fix) => /education/i.test(fix)));
});

test("alignment explains overlap and uncertainty", () => {
  const job = "Security Engineer. Python, IAM and API security required. You will build tools for the team.";
  const result = evaluateRole(resume + "\nPython IAM API security tools team", job, false);
  assert.ok(!("percentage" in result.roleAlignment));
  assert.ok(["Partial role alignment", "Strong role alignment"].includes(result.roleAlignment.label));
  assert.match(result.roleAlignment.disclaimer, /cannot predict hiring/i);
});

test("sponsorship assessment is a posting-language category, never a company fact", () => {
  const labels = new Set();
  for (const jd of [
    "No visa sponsorship.",
    "We will sponsor employment visas.",
    "Sponsorship may be considered.",
    "Work authorization details discussed later.",
    "Python required."
  ]) {
    const s = evaluateRole(resume, jd, true).sponsorship;
    assert.equal(s.basis, "posting");
    labels.add(s.label);
  }
  assert.deepEqual([...labels].sort(), ["Conditional sponsorship language", "Explicit sponsorship support", "Restrictive authorization language", "Sponsorship unclear"]);
});

test("conflicts and vague sponsorship references never imply eligibility", () => {
  for (const input of [
    "We will sponsor employment visas. Visa sponsorship is not available for this role.",
    "We do not provide H-1B sponsorship.",
    "Must work without current or future sponsorship."
  ]) {
    assert.equal(evaluateRole(resume, input, true).sponsorship.label, "Restrictive authorization language");
  }
  for (const input of ["H-1B sponsorship?", "Immigration sponsorship", "We sponsor events."]) {
    assert.equal(evaluateRole(resume, input, true).sponsorship.label, "Sponsorship unclear");
  }
});

test("alignment has no numeric chance and stays separate from authorization", () => {
  const posting = "Python IAM API security. No visa sponsorship.";
  const result = evaluateRole(resume, posting, true);
  assert.ok(!("percentage" in result.sponsorship));
  assert.ok(!("roleChance" in result));
  assert.deepEqual(result.roleAlignment, evaluateRole(resume, posting, false).roleAlignment);
});

test("new employer and changed month fail the evidence gate", () => {
  const original = resume + "\nEngineer at Sample Systems | May 2026";
  for (const draft of [original.replace("Sample Systems", "Other Company"), original.replace("May", "June")]) {
    assert.ok(runAtsRobot(original, draft, "Security").checks.some(c => c.id === "evidence" && c.status === "block"));
  }
});
