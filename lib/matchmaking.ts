import { redis } from "@/lib/redis";

const STATE_PREFIX = "antispect:match:state:";
const QUEUE_KEY = "antispect:match:queue";
const STATE_TTL = 120;
const MATCH_TTL = 300;

export type MatchState =
  | {
      status: "queued";
      filterCountry: string;
      actualCountry: string | null;
      createdAt: number;
    }
  | {
      status: "matched";
      roomName: string;
      partnerId: string;
      filterCountry: string;
      actualCountry: string | null;
      partnerCountry: string | null;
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
local filterCountry = ARGV[2]
local actualCountry = ARGV[3]
local roomName = ARGV[4]
local stateTtl = tonumber(ARGV[5])
local matchTtl = tonumber(ARGV[6])
local now = tonumber(ARGV[7])

if actualCountry == "" then
  actualCountry = nil
end

local current = redis.call("GET", userStateKey)

if current then
  local decoded = cjson.decode(current)

  if decoded.status == "matched" or decoded.status == "queued" then
    return current
  end
end

local function normalizeCountry(value)
  if value == nil or value == "" then
    return nil
  end
  return value
end

local function isCompatible(waiterFilter, waiterActual, joinerFilter, joinerActual)
  local waiterAcceptsJoiner
  local joinerAcceptsWaiter

  if waiterFilter == "ANY" then
    waiterAcceptsJoiner = true
  else
    waiterAcceptsJoiner = (joinerActual ~= nil and waiterFilter == joinerActual)
  end

  if joinerFilter == "ANY" then
    joinerAcceptsWaiter = true
  else
    joinerAcceptsWaiter = (waiterActual ~= nil and joinerFilter == waiterActual)
  end

  return waiterAcceptsJoiner and joinerAcceptsWaiter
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
      local candidateFilter = candidate.filterCountry or candidate.country or "ANY"
      local candidateActual = normalizeCountry(candidate.actualCountry)

      if candidate.status == "queued" and isCompatible(candidateFilter, candidateActual, filterCountry, actualCountry) then
        local userState = {
          status = "matched",
          roomName = roomName,
          partnerId = candidateId,
          filterCountry = filterCountry,
          actualCountry = actualCountry,
          partnerCountry = candidateActual,
          createdAt = now
        }

        local partnerState = {
          status = "matched",
          roomName = roomName,
          partnerId = userId,
          filterCountry = candidateFilter,
          actualCountry = candidateActual,
          partnerCountry = actualCountry,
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
  filterCountry = filterCountry,
  actualCountry = actualCountry,
  createdAt = now
}

redis.call("SET", userStateKey, cjson.encode(waitingState), "EX", stateTtl)
redis.call("RPUSH", queueKey, userId)

return cjson.encode(waitingState)
`;

const STOP_SCRIPT = `
local userStateKey = KEYS[1]
local queueKey = KEYS[2]
local raw = redis.call("GET", userStateKey)

if not raw then
  return "stopped"
end

local state = cjson.decode(raw)

if state.status == "queued" then
  redis.call("LREM", queueKey, 0, ARGV[1])

  -- Clean up legacy per-country queue entries if present.
  if state.country then
    redis.call("LREM", "antispect:match:queue:" .. state.country, 0, ARGV[1])
  end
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

export async function startMatching(
  userId: string,
  filterCountry: string,
  actualCountry: string | null,
) {
  const result = await redis.eval(
    START_SCRIPT,
    [QUEUE_KEY, `${STATE_PREFIX}${userId}`],
    [
      userId,
      filterCountry,
      actualCountry ?? "",
      crypto.randomUUID(),
      STATE_TTL,
      MATCH_TTL,
      Date.now(),
    ],
  );

  const state = (
    typeof result === "string" ? JSON.parse(result) : result
  ) as MatchState;

  return normalizeState(state);
}

export async function getMatchState(userId: string) {
  const key = `${STATE_PREFIX}${userId}`;
  const state = await redis.get<MatchState>(key);

  if (!state) return null;

  const normalized = normalizeState(state);

  // Refresh the state while the user is actively checking.
  if (normalized.status === "queued") {
    await redis.expire(key, STATE_TTL);
  }

  if (normalized.status === "matched") {
    await redis.expire(key, MATCH_TTL);
    await redis.expire(`${STATE_PREFIX}${normalized.partnerId}`, MATCH_TTL);
  }

  return normalized;
}

export async function stopMatching(userId: string) {
  return redis.eval(STOP_SCRIPT, [`${STATE_PREFIX}${userId}`, QUEUE_KEY], [
    userId,
    Date.now(),
  ]);
}

function normalizeState(state: MatchState): MatchState {
  if (state.status === "queued") {
    return {
      ...state,
      actualCountry:
        typeof state.actualCountry === "string" && state.actualCountry !== ""
          ? state.actualCountry
          : null,
    };
  }

  if (state.status === "matched") {
    return {
      ...state,
      actualCountry:
        typeof state.actualCountry === "string" && state.actualCountry !== ""
          ? state.actualCountry
          : null,
      partnerCountry:
        typeof state.partnerCountry === "string" && state.partnerCountry !== ""
          ? state.partnerCountry
          : null,
    };
  }

  return state;
}
