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
