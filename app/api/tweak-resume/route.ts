import { BoardInputError, readResumeRequest } from "@/lib/board-safety";
import { NextResponse } from "next/server";
import { tweakResume } from "@/lib/tweaker";

export async function POST(request: Request) {
  try {
    const body = await readResumeRequest(request);

    const resume = body.resume?.trim() || "";
    const jd = body.jd?.trim() || "";

    if (resume.length < 80 || jd.length < 100) {
      return NextResponse.json(
        { error: "Add a fuller resume and job description before tweaking." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      result: tweakResume(resume, jd, body.mode || "balanced")
    });
  } catch (error) {
    if (error instanceof BoardInputError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Could not tailor the resume." }, { status: 500 });
  }
}
