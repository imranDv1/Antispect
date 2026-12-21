import { redis } from "@/lib/redis";

const ONLINE_KEY = "antispect:presence:online";
const ONLINE_TIMEOUT = 60;

export async function heartbeat(userId: string) {
  const now = Date.now();

  await redis.zadd(ONLINE_KEY, {
    score: now,
    member: userId,
  });
}

export async function getOnlineCount() {
  const now = Date.now();
  const cutoff = now - ONLINE_TIMEOUT * 1000;

  await redis.zremrangebyscore(
    ONLINE_KEY,
    0,
    cutoff,
  );

  return redis.zcard(ONLINE_KEY);
}