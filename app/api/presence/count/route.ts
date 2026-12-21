import { NextResponse } from "next/server";
import { getOnlineCount } from "@/lib/presence";

export async function GET() {
  const count = await getOnlineCount();

  return NextResponse.json({ count });
}