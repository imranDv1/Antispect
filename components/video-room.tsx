"use client";

import AccountMenu from "@/components/account-menu";
import CountryFlag from "@/components/country-flag";
import CountrySelect from "@/components/country-select";
import GradientASCII from "@/components/GradientASCII";
import { Button } from "@/components/ui/button";
import { Room, RoomEvent, Track, type RemoteTrack } from "livekit-client";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

type MediaState = "requesting" | "ready" | "blocked";

type MatchStatus = "idle" | "searching" | "connecting" | "connected";

type ChatMessage = {
  id: string;
  sender: "you" | "stranger";
  text: string;
};

type PartnerProfile = {
  name: string;
  countryCode: string | null;
};

type MatchResponse =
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
    }
  | {
      status: "idle";
    };

function CameraIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

function MicIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0M12 17v5M9 22h6" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg
      className="size-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

export default function VideoRoom() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const remoteContainerRef = useRef<HTMLDivElement>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const roomRef = useRef<Room | null>(null);

  const pollingRef = useRef(false);
  const mountedRef = useRef(false);
  const operationRef = useRef(0);
  const autoRestartRef = useRef(false);
  const restartRef = useRef<() => Promise<void>>(async () => {});

  const [mediaState, setMediaState] = useState<MediaState>("requesting");

  const [matchStatus, setMatchStatus] = useState<MatchStatus>("idle");

  const [partner, setPartner] = useState<PartnerProfile | null>(null);

  const [country, setCountry] = useState("ANY");

  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [messageInput, setMessageInput] = useState("");
  const [error, setError] = useState("");

  // -----------------------------------------
  // Camera and microphone
  // -----------------------------------------

  const stopMedia = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => {
      track.stop();
    });

    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const requestMedia = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaState("blocked");
      return false;
    }

    setMediaState("requesting");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });

      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return false;
      }

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      setMediaState("ready");

      return true;
    } catch (error) {
      console.error("Media permission error:", error);

      setMediaState("blocked");
      setError("Camera and microphone access is required.");

      return false;
    }
  }, []);

  // -----------------------------------------
  // LiveKit connection
  // -----------------------------------------

  const disconnectRoom = useCallback(async () => {
    const room = roomRef.current;

    roomRef.current = null;

    if (room) {
      try {
        // Disconnect without stopping local camera/microphone tracks.
        await room.disconnect(false);
      } catch (error) {
        console.error("Room disconnect error:", error);
      }
    }

    remoteContainerRef.current?.replaceChildren();
    setPartner(null);
  }, []);

  const connectToMatch = useCallback(
    async (operationId: number) => {
      setMatchStatus("connecting");

      try {
        const response = await fetch("/api/match/token", {
          method: "POST",
          credentials: "same-origin",
        });

        if (!response.ok) {
          throw new Error("Could not get LiveKit token.");
        }

        const data = await response.json();

        if (
          !data.token ||
          !data.serverUrl ||
          typeof data.token !== "string" ||
          typeof data.serverUrl !== "string"
        ) {
          throw new Error("Invalid LiveKit credentials.");
        }

        if (!mountedRef.current || operationRef.current !== operationId) {
          return;
        }

        const remoteProfile = data.partner as PartnerProfile | undefined;

        setPartner({
          name:
            typeof remoteProfile?.name === "string" && remoteProfile.name.trim()
              ? remoteProfile.name
              : "Stranger",
          countryCode:
            typeof remoteProfile?.countryCode === "string"
              ? remoteProfile.countryCode
              : null,
        });

        const room = new Room({
          adaptiveStream: true,
          dynacast: true,

          // Keep camera and microphone tracks alive after unpublishing.
          stopLocalTrackOnUnpublish: false,
        });

        roomRef.current = room;

        room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
          if (!mountedRef.current || operationRef.current !== operationId) {
            return;
          }

          const element = track.attach();

          if (element instanceof HTMLVideoElement) {
            element.autoplay = true;
            element.playsInline = true;
          }

          if (track.kind === Track.Kind.Video) {
            element.className = "h-full w-full object-cover";
          } else if (track.kind === Track.Kind.Audio) {
            element.className = "hidden";
          }

          remoteContainerRef.current?.appendChild(element);
        });

        room.on(RoomEvent.TrackUnsubscribed, (track) => {
          track.detach().forEach((element) => {
            element.remove();
          });
        });

        room.on(RoomEvent.DataReceived, (payload) => {
          try {
            const data = JSON.parse(new TextDecoder().decode(payload));

            if (data.type !== "chat" || typeof data.text !== "string") {
              return;
            }

            if (data.text.length === 0 || data.text.length > 1000) {
              return;
            }

            setMessages((previous) => [
              ...previous,
              {
                id: crypto.randomUUID(),
                sender: "stranger",
                text: data.text,
              },
            ]);
          } catch {
            console.error("Invalid chat message.");
          }
        });

        room.on(RoomEvent.ParticipantDisconnected, () => {
          if (!mountedRef.current || operationRef.current !== operationId) {
            return;
          }

          // Like ome.tv, quietly move on to the next stranger.
          void restartRef.current();
        });

        room.on(RoomEvent.Disconnected, () => {
          if (!mountedRef.current || operationRef.current !== operationId) {
            return;
          }

          roomRef.current = null;
          remoteContainerRef.current?.replaceChildren();

          setPartner(null);
          setMatchStatus("idle");
          setMessages([]);
        });

        await room.connect(data.serverUrl, data.token);

        if (
          !mountedRef.current ||
          operationRef.current !== operationId ||
          roomRef.current !== room
        ) {
          await room.disconnect();
          return;
        }

        const stream = streamRef.current;

        if (!stream) {
          throw new Error("Camera stream is unavailable.");
        }

        const videoTrack = stream.getVideoTracks()[0];
        const audioTrack = stream.getAudioTracks()[0];

        if (videoTrack) {
          await room.localParticipant.publishTrack(videoTrack, {
            source: Track.Source.Camera,
          });
        }

        if (audioTrack) {
          await room.localParticipant.publishTrack(audioTrack, {
            source: Track.Source.Microphone,
          });
        }

        if (!mountedRef.current || operationRef.current !== operationId) {
          await room.disconnect();
          return;
        }

        setMessages([]);
        setMatchStatus("connected");
      } catch (error) {
        console.error("LiveKit connection error:", error);

        if (operationRef.current !== operationId || !mountedRef.current) {
          return;
        }

        await disconnectRoom();

        setMatchStatus("idle");

        setError(
          error instanceof Error
            ? error.message
            : "Unable to connect to stranger.",
        );
      }
    },
    [disconnectRoom],
  );

  // -----------------------------------------
  // Matchmaking status polling
  // -----------------------------------------

  const pollMatchStatus = useCallback(
    async (operationId: number) => {
      if (pollingRef.current) return;

      pollingRef.current = true;

      try {
        while (
          pollingRef.current &&
          mountedRef.current &&
          operationRef.current === operationId
        ) {
          const response = await fetch("/api/match/status", {
            cache: "no-store",
            credentials: "same-origin",
          });

          if (!response.ok) {
            throw new Error("Could not check matching status.");
          }

          const state = (await response.json()) as MatchResponse;

          if (!mountedRef.current || operationRef.current !== operationId) {
            return;
          }

          if (state.status === "matched") {
            pollingRef.current = false;

            await connectToMatch(operationId);

            return;
          }

          if (state.status === "ended") {
            pollingRef.current = false;

            void restartRef.current();

            return;
          }

          if (state.status === "idle") {
            pollingRef.current = false;

            setMatchStatus("idle");

            return;
          }

          await new Promise((resolve) => {
            setTimeout(resolve, 1200);
          });
        }
      } catch (error) {
        console.error("Match polling error:", error);

        if (mountedRef.current && operationRef.current === operationId) {
          pollingRef.current = false;
          setMatchStatus("idle");

          setError(
            error instanceof Error ? error.message : "Connection interrupted.",
          );
        }
      } finally {
        if (operationRef.current === operationId) {
          pollingRef.current = false;
        }
      }
    },
    [connectToMatch],
  );

  // -----------------------------------------
  // Start matchmaking
  // -----------------------------------------

  const startMatching = useCallback(async () => {
    if (mediaState !== "ready") {
      await requestMedia();
      return;
    }

    const operationId = ++operationRef.current;

    pollingRef.current = false;

    setError("");
    setMessages([]);
    setMessageInput("");
    setPartner(null);
    setMatchStatus("searching");

    try {
      const response = await fetch("/api/match/start", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          country,
        }),
      });

      if (!response.ok) {
        throw new Error("Could not start matching.");
      }

      const state = (await response.json()) as MatchResponse;

      if (!mountedRef.current || operationRef.current !== operationId) {
        return;
      }

      if (state.status === "matched") {
        await connectToMatch(operationId);
        return;
      }

      if (state.status === "ended" || state.status === "idle") {
        setMatchStatus("idle");
        return;
      }

      await pollMatchStatus(operationId);
    } catch (error) {
      console.error("Start matching error:", error);

      if (operationRef.current !== operationId || !mountedRef.current) {
        return;
      }

      pollingRef.current = false;
      setMatchStatus("idle");

      setError(
        error instanceof Error ? error.message : "Something went wrong.",
      );
    }
  }, [mediaState, requestMedia, country, connectToMatch, pollMatchStatus]);

  // -----------------------------------------
  // Stop matchmaking
  // -----------------------------------------

  const handleStop = useCallback(async () => {
    ++operationRef.current;

    pollingRef.current = false;

    setError("");
    setMessages([]);
    setMessageInput("");
    setMatchStatus("idle");

    await disconnectRoom();

    try {
      const response = await fetch("/api/match/stop", {
        method: "POST",
        credentials: "same-origin",
      });

      if (!response.ok) {
        throw new Error("Could not stop matching.");
      }
    } catch (error) {
      console.error("Stop matching error:", error);

      setError("Could not stop matchmaking. Try again.");
    }
  }, [disconnectRoom]);

  // -----------------------------------------
  // Next stranger
  // -----------------------------------------

  const startNewMatch = useCallback(async () => {
    const operationId = ++operationRef.current;

    pollingRef.current = false;

    setError("");
    setMessages([]);
    setMessageInput("");
    setMatchStatus("searching");

    await disconnectRoom();

    if (!mountedRef.current || operationRef.current !== operationId) {
      return;
    }

    try {
      const stopResponse = await fetch("/api/match/stop", {
        method: "POST",
        credentials: "same-origin",
      });

      if (!stopResponse.ok) {
        throw new Error("Could not leave the previous match.");
      }

      const response = await fetch("/api/match/start", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          country,
        }),
      });

      if (!response.ok) {
        throw new Error("Could not start matching.");
      }

      const state = (await response.json()) as MatchResponse;

      if (!mountedRef.current || operationRef.current !== operationId) {
        return;
      }

      if (state.status === "matched") {
        await connectToMatch(operationId);
        return;
      }

      if (state.status === "ended" || state.status === "idle") {
        setMatchStatus("idle");
        return;
      }

      await pollMatchStatus(operationId);
    } catch (error) {
      console.error("Next match error:", error);

      if (!mountedRef.current || operationRef.current !== operationId) {
        return;
      }

      pollingRef.current = false;
      setMatchStatus("idle");

      setError(
        error instanceof Error
          ? error.message
          : "Unable to find another stranger.",
      );
    }
  }, [country, connectToMatch, disconnectRoom, pollMatchStatus]);

  const restartMatching = useCallback(async () => {
    if (autoRestartRef.current) {
      return;
    }

    autoRestartRef.current = true;

    try {
      await startNewMatch();
    } finally {
      autoRestartRef.current = false;
    }
  }, [startNewMatch]);

  useEffect(() => {
    restartRef.current = restartMatching;
  }, [restartMatching]);

  const handleNext = useCallback(async () => {
    await startNewMatch();
  }, [startNewMatch]);

  // -----------------------------------------
  // Chat
  // -----------------------------------------

  const sendMessage = useCallback(async () => {
    const text = messageInput.trim();
    const room = roomRef.current;

    if (!text || text.length > 1000 || !room || matchStatus !== "connected") {
      return;
    }

    try {
      const payload = new TextEncoder().encode(
        JSON.stringify({
          type: "chat",
          text,
        }),
      );

      await room.localParticipant.publishData(payload, {
        reliable: true,
      });

      setMessages((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          sender: "you",
          text,
        },
      ]);

      setMessageInput("");
    } catch (error) {
      console.error("Message send error:", error);

      setError("Could not send message.");
    }
  }, [messageInput, matchStatus]);

  // -----------------------------------------
  // Component lifecycle
  // -----------------------------------------

  useEffect(() => {
    mountedRef.current = true;

    const timer = setTimeout(() => {
      void requestMedia();
    }, 0);

    return () => {
      clearTimeout(timer);

      mountedRef.current = false;
      ++operationRef.current;

      pollingRef.current = false;

      roomRef.current?.disconnect();
      roomRef.current = null;

      streamRef.current?.getTracks().forEach((track) => {
        track.stop();
      });

      streamRef.current = null;
    };
  }, [requestMedia]);

  // -----------------------------------------
  // UI
  // -----------------------------------------

  const isSearching = matchStatus === "searching";
  const isConnecting = matchStatus === "connecting";
  const isConnected = matchStatus === "connected";
  const isBusy = isSearching || isConnecting;

  // onlibe status
  const [onlineCount, setOnlineCount] = useState(0);
  useEffect(() => {
    const sendHeartbeat = () =>
      fetch("/api/presence/heartbeat", {
        method: "POST",
      });

    const fetchCount = async () => {
      const res = await fetch("/api/presence/count");
      if (!res.ok) return;

      const data = await res.json();
      setOnlineCount(data.count);
    };

    void sendHeartbeat();
    void fetchCount();

    const heartbeatInterval = setInterval(sendHeartbeat, 20_000);

    const countInterval = setInterval(fetchCount, 20_000);

    return () => {
      clearInterval(heartbeatInterval);
      clearInterval(countInterval);
    };
  }, []);

  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-neutral-950 text-white">
      {/* Navbar */}
      <header className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2">
          <Image
            src="/logo.png"
            alt="logo"
            width={100}
            height={100}
            className="w-5"
          />

          <span className="font-heading text-sm font-bold tracking-[-0.03em] sm:text-base">
            Antispect
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-2.5  px-3.5 py-2">
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#9ae600] opacity-50" />
              <span className="relative inline-flex size-2.5 rounded-full bg-[#9ae600]" />
            </span>

            <span className="text-sm font-medium text-white tabular-nums">
              {onlineCount.toLocaleString()}
            </span>

            <span className="text-sm text-zinc-400">online</span>
          </div>

          <AccountMenu />
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* Videos */}
        <section className="grid min-h-0 grid-cols-2 gap-2 p-2 sm:gap-3 sm:p-3">
          {/* Your video */}
          <div className="relative min-h-0 overflow-hidden rounded-md bg-neutral-900">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full -scale-x-100 object-cover"
            />

            {mediaState !== "ready" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-neutral-900 px-4 text-center">
                <div className="flex gap-2 text-white/40">
                  <CameraIcon className="size-7" />
                  <MicIcon className="size-7" />
                </div>

                <p className="font-heading text-sm font-semibold">
                  Camera &amp; microphone access required
                </p>

                <p className="max-w-[16rem] text-[0.6875rem] leading-4 text-white/50">
                  Allow access to start video chatting.
                </p>

                <Button
                  type="button"
                  variant="outline"
                  disabled={mediaState === "requesting"}
                  onClick={() => void requestMedia()}
                  className="h-8 border-white/20 bg-white/5 px-3 text-[0.6875rem] font-semibold text-white hover:bg-white/10"
                >
                  {mediaState === "requesting" ? "Waiting..." : "Allow access"}
                </Button>
              </div>
            )}

            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-linear-to-t from-black/70 to-transparent p-3">
              {/* <span className="text-xs font-medium text-white/90">You</span> */}
              {/* 
              <span className="flex items-center gap-1.5 text-[0.625rem] text-white/60">
                <span
                  className={`size-1.5 rounded-full ${
                    mediaState === "ready" ? "bg-[#9ae600]" : "bg-red-500"
                  }`}
                />

                {mediaState === "ready" ? "Camera on" : "Camera off"}
              </span> */}
            </div>
          </div>

          {/* Stranger video */}
          <div className="relative min-h-0 overflow-hidden rounded-md bg-neutral-900">
            {!isConnected && (
              <>
                <GradientASCII
                  colors={["#9AE600", "#9AE600", "#9ae600", "#9ae600"]}
                  shape="horizon"
                  characters=" =+xX0S8#@"
                  cellSize={16}
                  density={0.75}
                  className="absolute inset-0"
                />

                <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/80 via-black/20 to-transparent" />

                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 px-4 text-center">
                  <div
                    className={`flex size-11 items-center justify-center rounded-full border ${
                      isBusy
                        ? "border-[#9ae600]/40 bg-[#9ae600]/10"
                        : "border-white/15 bg-black/30"
                    }`}
                  >
                    <span
                      className={
                        isBusy ? "animate-spin text-[#9ae600]" : "text-white/40"
                      }
                    >
                      <ClockIcon />
                    </span>
                  </div>

                  <p className="font-heading text-sm font-semibold">
                    {isSearching
                      ? "Looking for someone..."
                      : isConnecting
                        ? "Connecting..."
                        : "No one here yet"}
                  </p>

                  <p className="max-w-[15rem] text-[0.6875rem] leading-4 text-white/50">
                    {isSearching
                      ? "Finding a random person for you."
                      : isConnecting
                        ? "Establishing video connection."
                        : "Press start to begin looking for a stranger."}
                  </p>
                </div>
              </>
            )}

            <div
              ref={remoteContainerRef}
              className={`absolute inset-0 overflow-hidden ${
                isConnected ? "block" : "hidden"
              }`}
            />

            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-3">
              <span className="flex min-w-0 items-center gap-1.5 rounded-sm  px-2 py-1 text-xs font-medium text-white/90 ">
                <CountryFlag
                  code={partner?.countryCode}
                  className="size-5"
                  width={80}
                />

                {/* <span className="max-w-32 truncate">
                  {partner?.name ?? "Stranger"}
                </span> */}
              </span>

              {/* <span className="flex items-center gap-1.5 rounded-sm bg-black/35 px-2 py-1 text-[0.625rem] text-white/70 backdrop-blur-sm">
                <span
                  className={`size-1.5 rounded-full ${
                    isConnected
                      ? "bg-[#9ae600]"
                      : isBusy
                        ? "animate-pulse bg-[#9ae600]"
                        : "bg-white/40"
                  }`}
                />

                {isConnected
                  ? "Connected"
                  : isSearching
                    ? "Searching"
                    : isConnecting
                      ? "Connecting"
                      : "Idle"}
              </span> */}
            </div>

            <div className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-1.5 rounded-sm bg-black/35 px-2 py-1 text-[0.625rem] font-medium text-white/80 backdrop-blur-sm">
              <Image
                src="/logo.png"
                alt="Antispect logo"
                width={40}
                height={40}
                className="size-3.5"
              />
              <span>antispect.com</span>
            </div>
          </div>
        </section>

        {/* Chat sidebar */}
        <aside className="flex min-h-0 flex-col border-t border-white/10 bg-neutral-900/60 lg:border-l lg:border-t-0">
          {/* Controls */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-3 py-3">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                onClick={() => {
                  if (matchStatus === "idle") {
                    void startMatching();
                  } else {
                    void handleNext();
                  }
                }}
                disabled={mediaState !== "ready" || isConnecting}
                className="h-9 min-w-16 bg-[#9ae600] px-3 text-xs font-semibold text-neutral-950 hover:bg-[#8ad100]"
              >
                {matchStatus === "idle" ? "Start" : "Next"}
              </Button>

              <Button
                type="button"
                onClick={() => void handleStop()}
                disabled={matchStatus === "idle"}
                variant="outline"
                className="h-9 min-w-16 border-white/20 bg-white/5 px-3 text-xs font-semibold text-white hover:bg-white/10"
              >
                Stop
              </Button>
            </div>

            <CountrySelect
              value={country}
              onChange={setCountry}
              disabled={matchStatus !== "idle"}
            />
          </div>

          {/* Error */}
          {error && (
            <div className="border-b border-red-500/20 bg-red-500/5 px-3 py-2">
              <p className="text-xs text-red-400">{error}</p>
            </div>
          )}

          {/* Chat */}
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-white/90">
                  Chat
                </span>

                <span
                  className={`rounded-sm px-1.5 py-0.5 text-[0.625rem] ${
                    isConnected
                      ? "bg-[#9ae600]/10 text-[#9ae600]"
                      : "bg-white/10 text-white/50"
                  }`}
                >
                  {isConnected ? "Connected" : "System"}
                </span>
              </div>

              <span className="text-[0.625rem] text-white/35">Messages</span>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
              {!isConnected && messages.length === 0 && (
                <div>
                  <div className="mb-1 flex items-center gap-2">
                    <Image
                      src="/logo.png"
                      alt="logo"
                      width={100}
                      height={100}
                      className="w-5"
                    />

                    <span className="text-[0.6875rem] font-semibold text-white/80">
                      Antispect
                    </span>

                    <span className="text-[0.625rem] text-white/30">
                      System
                    </span>
                  </div>

                  <div className="rounded-sm border border-white/10 bg-white/5 px-3 py-2 text-xs leading-5 mt-3 text-white/70">
                    <p>
                      By pressing Start, you agree to our rules. Rule violators
                      will be banned. Please keep your face visible in the
                      camera frame.
                    </p>

                    <p className="mt-2 font-semibold text-primary">
                      Safety Reminder
                    </p>
                  </div>
                </div>
              )}

              {messages.map((message) => (
                <div key={message.id}>
                  <div className="mb-1 flex items-center gap-2 ">
                    {message.sender === "stranger" ? (
                      <CountryFlag
                        code={partner?.countryCode}
                        className="size-5"
                      />
                    ) : (
                      <span className="flex size-5 items-center justify-center rounded-full bg-[#9ae600]/15 text-[0.625rem] font-bold text-[#9ae600]">
                        Y
                      </span>
                    )}

                    <span className="text-[0.6875rem] font-semibold text-white/80">
                      {message.sender === "you" ? "You" : null}
                    </span>
                  </div>

                  <div className="rounded-sm border border-white/10 bg-white/5 px-3 py-2 text-xs leading-5 text-white/70 mt-3">
                    {message.text}
                  </div>
                </div>
              ))}

              {isSearching && (
                <p className="text-center text-xs text-white/40">
                  Searching for someone...
                </p>
              )}
            </div>

            {/* Message input */}
            <div className="shrink-0 border-t border-white/10 px-3 py-2">
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void sendMessage();
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={messageInput}
                  onChange={(event) => {
                    setMessageInput(event.target.value);
                  }}
                  disabled={!isConnected}
                  maxLength={1000}
                  placeholder={
                    isConnected
                      ? "Type a message..."
                      : "Start chatting once you're connected..."
                  }
                  className="h-9 min-w-0 flex-1 rounded-none border border-white/10 bg-white/5 px-3 text-xs text-white placeholder:text-white/30 disabled:cursor-not-allowed"
                />

                <Button
                  type="submit"
                  disabled={!isConnected || !messageInput.trim()}
                  className="h-9 bg-[#9ae600] px-3 text-xs font-semibold text-neutral-950 hover:bg-[#8ad100]"
                >
                  Send
                </Button>
              </form>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
