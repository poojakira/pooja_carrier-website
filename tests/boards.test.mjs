import { test } from "node:test";
import assert from "node:assert/strict";
import { readResumeRequest, restoredApplication, isSafeBoard, safeApply, fetchJson, requestBudget, readLiveBoardRequest } from "../lib/board-safety.ts";

test("only approved HTTPS boards and provider links are accepted", () => {
  const board = new URL("https://example.wd5.myworkdayjobs.com/Careers");
  assert.ok(isSafeBoard(board));
  for (const link of ["https://jobs.lever.co.invalid/x", "https://a@jobs.lever.co/x",
    "http://api.lever.co/x", "https://api.lever.co:9999/x", "https://wd2.myworkdayjobs.com/x"]) {
    assert.equal(isSafeBoard(new URL(link)), false);
  }
  assert.ok(safeApply(board.href, "workday", board));
  assert.equal(safeApply("https://elsewhere.wd5.myworkdayjobs.com/Careers", "workday", board), false);
  assert.equal(safeApply("javascript:void(0)", "lever", board), false);
  assert.ok(safeApply("https://jobs.lever.co/board/job", "lever", board));
});

test("requests cannot follow redirects, use an unapproved host, or read an oversized stream", async t => {
  const api = "https://api.lever.co/v0/postings/sample";
  const stub = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(init.redirect, "error");
    assert.ok(init.signal instanceof AbortSignal);
    assert.equal(init.credentials, "omit");
    return Response.json({ ok: true });
  });
  await assert.rejects(fetchJson("https://example.org/jobs"), /Unsupported/);
  assert.equal(stub.mock.callCount(), 0);
  assert.deepEqual(await fetchJson(api), { ok: true });
  stub.mock.mockImplementation(async () => Response.redirect("https://example.org/"));
  await assert.rejects(fetchJson(api), /failed/);
  stub.mock.mockImplementation(async () => new Response("{}", { headers: { "content-length": "9000000" } }));
  await assert.rejects(fetchJson(api), /too large/);
  stub.mock.mockImplementation(async () => new Response(new Uint8Array(5242881)));
  await assert.rejects(fetchJson(api), /too large/);
});

test("the board request limit holds until the window expires", () => {
  const accept = requestBudget(2, 1000);
  assert.ok(accept(1000));
  assert.ok(accept(1001));
  assert.equal(accept(1999), false);
  assert.ok(accept(2000));
});

test("live board input is bounded before parsing or fetching", async () => {
  const url = "https://example.test/live";
  const data = { source: "https://jobs.lever.co/example", resume: "x".repeat(100) };
  const valid = new Request(url, { method: "POST", body: JSON.stringify(data) });
  assert.deepEqual(await readLiveBoardRequest(valid), {
    ...data, roleQuery: "", needsSponsorship: false, maxJobs: 100
  });
  for (const extra of [{ maxJobs: -1 }, { maxJobs: 101 }, { maxJobs: 1.5 },
    { needsSponsorship: "false" }, { source: [] }, { roleQuery: {} }]) {
    const bad = new Request(url, { method: "POST", body: JSON.stringify({ ...data, ...extra }) });
    await assert.rejects(readLiveBoardRequest(bad), error => error.status === 400);
  }
  const tooLarge = new Request(url, {
    method: "POST", body: "{}", headers: { "content-length": "1048577" }
  });
  await assert.rejects(readLiveBoardRequest(tooLarge), error => error.status === 413);
  const streamed = new Request(url, {
    method: "POST", duplex: "half",
    body: new ReadableStream({ start(controller) {
      controller.enqueue(new Uint8Array(1048577));
      controller.close();
    } })
  });
  await assert.rejects(readLiveBoardRequest(streamed), error => error.status === 413);
  const malformed = new Request(url, { method: "POST", body: new Uint8Array([0xff]) });
  await assert.rejects(readLiveBoardRequest(malformed), error => error.status === 400);
});

test("saved application links require a provider and the original Workday host", () => {
  const host = "example.wd5.myworkdayjobs.com";
  const good = "https://" + host + "/job/synthetic";
  assert.equal(restoredApplication(good, "Workday", host), good);
  for (const [link, source, original] of [
    [good, "Workday", "other.wd5.myworkdayjobs.com"],
    [good, "Workday", undefined],
    ["https://jobs.lever.co.invalid/a", "Lever"],
    ["https://jobs.lever.co/a", "Sample"],
    ["javascript:void(0)", "Lever"]
  ]) assert.equal(restoredApplication(link, source, original), undefined);
});

test("resume and evaluation routes bound JSON and validate fields before scoring", async () => {
  const make = body => new Request("https://example.test/fixture", { method: "POST", body });
  const valid = { resume: "synthetic", jd: "test", mode: "ats", needsSponsorship: false };
  const accepted = await readResumeRequest(make(JSON.stringify(valid)));
  assert.equal(accepted.mode, "ats");
  assert.equal(accepted.needsSponsorship, false);
  for (const record of [{ sourceResume: 42 }, { jd: [] }, { filename: null },
    { mode: "admin" }, { needsSponsorship: "false" }]) {
    await assert.rejects(readResumeRequest(make(JSON.stringify(record))), e => e.status === 400);
  }
  await assert.rejects(readResumeRequest(make(new Uint8Array([0xff]))), e => e.status === 400);
  for (const field of ["resume", "jd", "sourceResume", "tailoredResume", "filename"]) {
    const record = { [field]: "x".repeat(field === "filename" ? 256 : 100001) };
    await assert.rejects(readResumeRequest(make(JSON.stringify(record))), e => e.status === 413);
  }
  const stream = new ReadableStream({ start(controller) {
    controller.enqueue(new Uint8Array(524288));
    controller.enqueue(new Uint8Array(524289));
    controller.close();
  } });
  const request = new Request("https://example.test/fixture", { method: "POST", duplex: "half", body: stream });
  await assert.rejects(readResumeRequest(request), e => e.status === 413);
});
