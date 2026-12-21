import { NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db/db";
import { user as userTable } from "@/lib/db/schema";
import { getUserCountry } from "@/lib/location";
import { getMatchState } from "@/lib/matchmaking";

export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const state = await getMatchState(session.user.id);

    if (!state || state.status !== "matched") {
      return NextResponse.json({ error: "No active match" }, { status: 409 });
    }

    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const serverUrl = process.env.LIVEKIT_URL;

    if (!apiKey || !apiSecret || !serverUrl) {
      console.error("LiveKit environment variables are missing");

      return NextResponse.json(
        { error: "Video service is not configured" },
        { status: 500 },
      );
    }

    const accessToken = new AccessToken(apiKey, apiSecret, {
      identity: session.user.id,
      ttl: "10m",
    });

    accessToken.addGrant({
      roomJoin: true,
      room: state.roomName,
      canPublish: true,
      canSubscribe: true,
    });

    const token = await accessToken.toJwt();

    let partner = {
      name: "Stranger",
      countryCode: null as string | null,
    };

    try {
      const [partnerUser] = await db
        .select({ name: userTable.name })
        .from(userTable)
        .where(eq(userTable.id, state.partnerId))
        .limit(1);

      partner = {
        name: partnerUser?.name?.trim() || "Stranger",
        countryCode: await getUserCountry(state.partnerId),
      };
    } catch (error) {
      console.error("Partner lookup error:", error);
    }

    return NextResponse.json({
      token,
      serverUrl,
      roomName: state.roomName,
      partner,
    });
  } catch (error) {
    console.error("LiveKit token error:", error);

    return NextResponse.json(
      { error: "Unable to create video token" },
      { status: 500 },
    );
  }
}
