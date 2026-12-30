const apis = new Set(["boards-api.greenhouse.io", "api.lever.co", "api.ashbyhq.com", "api.smartrecruiters.com"]);
const publicSites: Record<string, readonly string[]> = {
  greenhouse: ["boards.greenhouse.io", "job-boards.greenhouse.io"],
  lever: ["jobs.lever.co"],
  ashby: ["jobs.ashbyhq.com"],
  smartrecruiters: ["jobs.smartrecruiters.com", "careers.smartrecruiters.com"]
};
const workday = /^[a-z0-9-]+\.wd\d+\.myworkdayjobs\.com$/;
const maxBytes = 5 * 1024 * 1024;

function secure(url: URL) {
  return url.protocol === "https:" && !url.username && !url.password && !url.port;
}

export function isSafeBoard(url: URL) {
  return secure(url) && (apis.has(url.hostname) || workday.test(url.hostname) ||
    Object.values(publicSites).some(hosts => hosts.includes(url.hostname)));
}

export function safeApply(value: string, source: string, board: URL) {
  try {
    const link = new URL(value);
    if (!secure(link) || link.pathname === "/") return false;
    if (source === "workday") return workday.test(link.hostname) && link.hostname === board.hostname;
    return publicSites[source]?.includes(link.hostname) === true;
  } catch {
    return false;
  }
}

export async function fetchJson(value: string, init: RequestInit = {}) {
  const url = new URL(value);
  if (!secure(url) || !(apis.has(url.hostname) || workday.test(url.hostname))) {
    throw new Error("Unsupported board API.");
  }
  if (!acceptOutbound()) throw new Error("Board request budget exhausted.");
  const response = await fetch(url, {
    ...init,
    headers: { accept: "application/json", "user-agent": "CarrierOS/1.1", ...init.headers },
    signal: AbortSignal.timeout(8000),
    redirect: "error",
    cache: "no-store",
    credentials: "omit"
  });
  if (!response.ok || response.redirected || !response.body) throw new Error("Board request failed.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  let size = 0;
  try {
    if (Number(response.headers.get("content-length")) > maxBytes) throw new Error("Board response too large.");
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw new Error("Board response too large.");
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode()) as unknown;
  } finally {
    await reader.cancel();
  }
}

// A shared process budget limits outbound fan-out even on unauthenticated deployments.
export function requestBudget(limit: number, period: number) {
  let start = 0;
  let remaining = limit;
  return (now = Date.now()) => {
    if (now - start >= period) {
      start = now;
      remaining = limit;
    }
    if (remaining <= 0) return false;
    remaining -= 1;
    return true;
  };
}

export const acceptBoardRequest = requestBudget(12, 60_000);
const acceptOutbound = requestBudget(160, 60_000);

const maxRequestBytes = 1024 * 1024;

export class BoardInputError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

async function readObject(request: Request) {
  const claimed = request.headers.get("content-length");
  if (claimed !== null) {
    if (!/^\d+$/.test(claimed)) throw new BoardInputError("Invalid Content-Length.");
    if (Number(claimed) > maxRequestBytes) {
      throw new BoardInputError("Request exceeds 1 MiB.", 413);
    }
  }
  if (!request.body) throw new BoardInputError("JSON body required.");
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  let parsed: unknown;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxRequestBytes) {
        throw new BoardInputError("Request exceeds 1 MiB.", 413);
      }
      text += decoder.decode(value, { stream: true });
    }
    parsed = JSON.parse(text + decoder.decode()) as unknown;
  } catch (error) {
    void reader.cancel().catch(() => undefined);
    if (error instanceof BoardInputError) throw error;
    throw new BoardInputError("Invalid JSON body.");
  } finally {
    reader.releaseLock();
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new BoardInputError("JSON object required.");
  }
  return parsed as Record<string, unknown>;
}

export async function readResumeRequest(request: Request) {
  const body = await readObject(request);
  function text(key: string, max = 100000) {
    const value = body[key];
    if (value === undefined) return undefined;
    if (typeof value !== "string") throw new BoardInputError("Expected a text field.");
    if (value.length > max) throw new BoardInputError("Text field too long.", 413);
    return value;
  }
  const { mode, needsSponsorship } = body;
  if (mode !== undefined && mode !== "balanced" && mode !== "ats" &&
      mode !== "concise" && mode !== "impact") {
    throw new BoardInputError("Invalid tailoring mode.");
  }
  if (needsSponsorship !== undefined && typeof needsSponsorship !== "boolean") {
    throw new BoardInputError("Expected a sponsorship preference flag.");
  }
  return {
    resume: text("resume"), jd: text("jd"), sourceResume: text("sourceResume"),
    tailoredResume: text("tailoredResume"), filename: text("filename", 255),
    mode, needsSponsorship
  } as const;
}

export async function readLiveBoardRequest(request: Request) {
  const body = await readObject(request);
  if (
    typeof body.source !== "string" || typeof body.resume !== "string" ||
    (body.roleQuery !== undefined && typeof body.roleQuery !== "string") ||
    (body.needsSponsorship !== undefined && typeof body.needsSponsorship !== "boolean") ||
    (body.maxJobs !== undefined && (
      typeof body.maxJobs !== "number" || !Number.isSafeInteger(body.maxJobs) ||
      body.maxJobs < 1 || body.maxJobs > 100
    ))
  ) throw new BoardInputError("Invalid live request fields.");
  const source = body.source.trim();
  const resume = body.resume.trim();
  const roleQuery = typeof body.roleQuery === "string" ? body.roleQuery.trim() : "";
  if (!source || source.length > 2048 || resume.length < 80 || resume.length > 100000 || roleQuery.length > 500) {
    throw new BoardInputError("Add a supported job-board URL and a fuller resume first.");
  }
  return {
    source, resume, roleQuery,
    needsSponsorship: body.needsSponsorship === true,
    maxJobs: typeof body.maxJobs === "number" ? body.maxJobs : 100
  };
}

// Treat saved roles as untrusted input. A prior review is scoped to one session.
export function restoredApplication(value: unknown, source: unknown, boardHost: unknown) {
  if (typeof value !== "string" || typeof source !== "string") return undefined;
  try {
    const provider = source.toLowerCase();
    if (provider === "workday" && (typeof boardHost !== "string" || !workday.test(boardHost))) return undefined;
    const link = new URL(value);
    const board = provider === "workday" ? new URL("https://" + boardHost) : link;
    return safeApply(value, provider, board) ? link.href : undefined;
  } catch {
    return undefined;
  }
}
