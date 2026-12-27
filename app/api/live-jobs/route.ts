import { acceptBoardRequest, BoardInputError, readLiveBoardRequest } from "@/lib/board-safety";
import { NextResponse } from "next/server";
import { loadLiveJobs } from "@/lib/live-jobs";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!acceptBoardRequest()) return NextResponse.json({ error: "Try again in a minute." }, { status: 429 });
  try {
    const body = await readLiveBoardRequest(request);
    const jobs = await loadLiveJobs(body.source, body.resume, body.needsSponsorship, body.maxJobs, body.roleQuery);
    return NextResponse.json({
      jobs,
      fetchedAt: new Date().toISOString(),
      sourceCount: jobs.length
    });
  } catch (error) {
    if (error instanceof BoardInputError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const message = "Check the supported HTTPS board URL or try again later.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
