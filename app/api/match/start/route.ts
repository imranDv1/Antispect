import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { COUNTRIES } from "@/lib/countries";
import { rememberUserLocation } from "@/lib/location";
import { startMatching } from "@/lib/matchmaking";

const ALLOWED_COUNTRIES = new Set(["ANY", ...COUNTRIES.map((item) => item.code)]);

export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const country = body?.country;

    if (typeof country !== "string" || !ALLOWED_COUNTRIES.has(country)) {
      return NextResponse.json({ error: "Invalid country" }, { status: 400 });
    }

    // Remember where the user is connecting from so their partner can see it.
    await rememberUserLocation(session.user.id, request);

    const state = await startMatching(session.user.id, country);

    return NextResponse.json(state);
  } catch (error) {
    console.error("Match start error:", error);

    return NextResponse.json(
      { error: "Unable to start matching" },
      { status: 500 },
    );
  }
}
