import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { stopMatching } from "@/lib/matchmaking";

export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await stopMatching(session.user.id);

    return NextResponse.json({ status: "stopped" });
  } catch (error) {
    console.error("Match stop error:", error);

    return NextResponse.json(
      { error: "Unable to stop matching" },
      { status: 500 },
    );
  }
}
