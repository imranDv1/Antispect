import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { startMatching } from "@/lib/matchmaking";

const ALLOWED_COUNTRIES = new Set([
  "ANY",
  "US",
  "GB",
  "CA",
  "AU",
  "DE",
  "FR",
  "ES",
  "IT",
  "NL",
  "SE",
  "NO",
  "DK",
  "FI",
  "PL",
  "BR",
  "MX",
  "AR",
  "IN",
  "JP",
  "KR",
  "SG",
  "PH",
  "ID",
  "NG",
  "ZA",
  "AE",
  "TR",
]);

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
