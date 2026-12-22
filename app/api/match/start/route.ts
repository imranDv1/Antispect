import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { COUNTRIES } from "@/lib/countries";
import { detectCountryFromRequest } from "@/lib/location";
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
    const filterCountry = body?.country;

    if (
      typeof filterCountry !== "string" ||
      !ALLOWED_COUNTRIES.has(filterCountry)
    ) {
      return NextResponse.json({ error: "Invalid country" }, { status: 400 });
    }

    // Detect location on every match attempt (do not persist it).
    const actualCountry = await detectCountryFromRequest(request);

    const state = await startMatching(
      session.user.id,
      filterCountry,
      actualCountry,
    );

    return NextResponse.json(state);
  } catch (error) {
    console.error("Match start error:", error);

    return NextResponse.json(
      { error: "Unable to start matching" },
      { status: 500 },
    );
  }
}
