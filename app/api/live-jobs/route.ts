import { acceptBoardRequest } from "@/lib/board-safety";
import { NextResponse } from "next/server";
import { loadLiveJobs } from "@/lib/live-jobs";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!acceptBoardRequest()) return NextResponse.json({ error: "Try again in a minute." }, { status: 429 });
  try {
    const body = (await request.json()) as {
      source?: string;
      resume?: string;
      needsSponsorship?: boolean;
      roleQuery?: string;
      maxJobs?: number;
    };

    const source = body.source?.trim() || "";
    const resume = body.resume?.trim() || "";

    if (!source || source.length > 2048 || resume.length < 80 || resume.length > 100000 || (body.roleQuery?.length || 0) > 500) {
      return NextResponse.json(
        { error: "Add a supported job-board URL and a fuller resume first." },
        { status: 400 }
      );
    }

    const jobs = await loadLiveJobs(source, resume, Boolean(body.needsSponsorship), body.maxJobs || 100, body.roleQuery || "");
    return NextResponse.json({
      jobs,
      fetchedAt: new Date().toISOString(),
      sourceCount: jobs.length
    });
  } catch {
    const message = "Check the supported HTTPS board URL or try again later.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
