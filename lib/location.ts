import { redis } from "@/lib/redis";

const LOCATION_PREFIX = "antispect:location:";
const LOCATION_TTL_SECONDS = 60 * 60 * 24 * 7;

function cleanCountryCode(value: string | null | undefined) {
  if (!value) return null;

  const code = value.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) ? code : null;
}

function countryFromPlatform(request: Request) {
  return cleanCountryCode(
    request.headers.get("x-vercel-ip-country") ??
      request.headers.get("cf-ipcountry") ??
      request.headers.get("x-country-code"),
  );
}

function ipFromRequest(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const candidate =
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    request.headers.get("cf-connecting-ip");

  if (!candidate) return null;

  const ip = candidate.replace(/^\[|\].*$/g, "");

  if (
    ip === "::1" ||
    ip === "127.0.0.1" ||
    ip === "0.0.0.0" ||
    ip.startsWith("10.") ||
    ip.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
  ) {
    return null;
  }

  return ip;
}

async function countryFromIp(ip: string) {
  try {
    const response = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(2500),
      cache: "no-store",
    });

    if (!response.ok) return null;

    const data = (await response.json()) as { country_code?: string };
    return cleanCountryCode(data.country_code);
  } catch {
    return null;
  }
}

export async function getUserCountry(userId: string) {
  try {
    return await redis.get<string>(`${LOCATION_PREFIX}${userId}`);
  } catch (error) {
    console.error("Location lookup error:", error);
    return null;
  }
}

export async function rememberUserLocation(userId: string, request: Request) {
  const cached = await getUserCountry(userId);
  if (cached) return cached;

  const countryCode =
    countryFromPlatform(request) ??
    (await (async () => {
      const ip = ipFromRequest(request);
      return ip ? countryFromIp(ip) : null;
    })());

  if (!countryCode) return null;

  try {
    await redis.set(`${LOCATION_PREFIX}${userId}`, countryCode, {
      ex: LOCATION_TTL_SECONDS,
    });
  } catch (error) {
    console.error("Location save error:", error);
  }

  return countryCode;
}
