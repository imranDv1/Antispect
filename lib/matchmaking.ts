
import { redis } from "@/lib/redis";

const STATE_PREFIX = "antispect:match:state:";
const QUEUE_PREFIX = "antispect:match:queue:";
const STATE_TTL = 120;
const MATCH_TTL = 300;

export type MatchState =
  | {
      status: "queued";
      country: string;
      createdAt: number;
    }
  | {
      status: "matched";
      roomName: string;
      partnerId: string;
      country: string;
      createdAt: number;
    }
  | {
      status: "ended";
      createdAt: number;
    };

const START_SCRIPT = `
local queueKey = KEYS[1]
local userStateKey = KEYS[2]

local userId = ARGV[1]
local country = ARGV[2]
local roomName = ARGV[3]
local stateTtl = tonumber(ARGV[4])
local matchTtl = tonumber(ARGV[5])

local current = redis.call("GET", userStateKey)

if current then
  local decoded = cjson.decode(current)

  if decoded.status == "matched" or decoded.status == "queued" then
    return current
  end
end

for i = 1, 50 do
  local candidateId = redis.call("LPOP", queueKey)

  if not candidateId then
    break
  end

  if candidateId ~= userId then
    local candidateKey = "${STATE_PREFIX}" .. candidateId
    local candidateRaw = redis.call("GET", candidateKey)

    if candidateRaw then
      local candidate = cjson.decode(candidateRaw)

      if candidate.status == "queued" and candidate.country == country then
        local now = tonumber(ARGV[6])

        local userState = {
          status = "matched",
          roomName = roomName,
          partnerId = candidateId,
          country = country,
          createdAt = now
        }

        local partnerState = {
          status = "matched",
          roomName = roomName,
          partnerId = userId,
          country = country,
          createdAt = now
        }

        redis.call("SET", userStateKey, cjson.encode(userState), "EX", matchTtl)
        redis.call("SET", candidateKey, cjson.encode(partnerState), "EX", matchTtl)

        return cjson.encode(userState)
      end
    end
  end
end

local waitingState = {
  status = "queued",
  country = country,
  createdAt = tonumber(ARGV[6])
}

redis.call("SET", userStateKey, cjson.encode(waitingState), "EX", stateTtl)
redis.call("RPUSH", queueKey, userId)

return cjson.encode(waitingState)
`;

const STOP_SCRIPT = `
local userStateKey = KEYS[1]
local raw = redis.call("GET", userStateKey)

if not raw then
  return "stopped"
end

local state = cjson.decode(raw)

if state.status == "queued" then
  local queueKey = "${QUEUE_PREFIX}" .. state.country
  redis.call("LREM", queueKey, 0, ARGV[1])
elseif state.status == "matched" then
  local partnerKey = "${STATE_PREFIX}" .. state.partnerId
  local partnerRaw = redis.call("GET", partnerKey)

  if partnerRaw then
    local partner = cjson.decode(partnerRaw)

    if partner.status == "matched" and partner.roomName == state.roomName then
      local endedState = {
        status = "ended",
        createdAt = tonumber(ARGV[2])
      }

      redis.call("SET", partnerKey, cjson.encode(endedState), "EX", 30)
    end
  end
end

redis.call("DEL", userStateKey)

return "stopped"
`;



export async function startMatching(userId: string, country: string) {
  const result = await redis.eval(
    START_SCRIPT,
    [
      `${QUEUE_PREFIX}${country}`,
      `${STATE_PREFIX}${userId}`,
    ],
    [
      userId,
      country,
      crypto.randomUUID(),
      STATE_TTL,
      MATCH_TTL,
      Date.now(),
    ],
  );

  return (
    typeof result === "string"
      ? JSON.parse(result)
      : result
  ) as MatchState;
}


export async function getMatchState(userId: string) {
  const key = `${STATE_PREFIX}${userId}`;
  const state = await redis.get<MatchState>(key);

  if (!state) return null;

  // Refresh the state while the user is actively checking.
  if (state.status === "queued") {
    await redis.expire(key, STATE_TTL);
  }

  if (state.status === "matched") {
    await redis.expire(key, MATCH_TTL);
    await redis.expire(`${STATE_PREFIX}${state.partnerId}`, MATCH_TTL);
  }

  return state;
}

export async function stopMatching(userId: string) {
  return redis.eval(
    STOP_SCRIPT,
    [`${STATE_PREFIX}${userId}`],
    [userId, Date.now()],
  );
}




