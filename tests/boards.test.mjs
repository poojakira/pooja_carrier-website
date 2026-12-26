import { test } from "node:test";
import assert from "node:assert/strict";
import { isSafeBoard, safeApply, fetchJson, requestBudget } from "../lib/board-safety.ts";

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
