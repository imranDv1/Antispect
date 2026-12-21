import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getMatchState } from "@/lib/matchmaking";
import { connection } from "next/server";
export async function GET(request: Request) {
  await connection();
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const state = await getMatchState(session.user.id);

    return NextResponse.json(state ?? { status: "idle" });
  } catch (error) {
    console.error("Match status error:", error);

    return NextResponse.json(
      { error: "Unable to get match status" },
      { status: 500 },
    );
  }
}



