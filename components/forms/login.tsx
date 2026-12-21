"use client";

import GradientASCII from "@/components/GradientASCII";
import ShapeGrid from "../ShapeGridProps ";
import Link from "next/link";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Button } from "../ui/button";
import DeviconGoogle from "../icons";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "next/navigation";
import { useState } from "react";

const LoginForm = () => {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const { error } = await authClient.signIn.email({
      email,
      password,
      callbackURL: "/",
    });

    setLoading(false);

    if (error) {
      if (error.status === 403) {
        router.push(`/verify?email=${encodeURIComponent(email)}`);
        return;
      }
      setError(error.message ?? "Something went wrong. Please try again.");
      return;
    }

    router.push("/");
    router.refresh();
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);
    await authClient.signIn.social({
      provider: "google",
      callbackURL: "/",
    });
    setGoogleLoading(false);
  };

  return (
    <main className="grid min-h-dvh bg-background lg:grid-cols-2">
      <section className="sticky top-0 hidden h-dvh p-3 lg:block  z-99">
        <div className="relative h-full overflow-hidden rounded-md bg-neutral-950">
          <GradientASCII
            colors={["#9AE600", "#9AE600", "#9ae600", "#9ae600"]}
            shape="horizon"
            characters=" =+xX0S8#@"
            cellSize={18}
            density={0.8}
          />

          <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/70 via-black/15 to-transparent" />

          <div className="absolute inset-x-0 bottom-0 p-8 text-white xl:p-12">
            <h2 className="max-w-md font-heading text-3xl font-bold leading-[1.15] tracking-[-0.03em] xl:text-4xl">
              Stay close to the people who matter.
            </h2>

            <p className="mt-3 max-w-md text-sm leading-6 text-white/80 xl:text-base">
              Fast, simple, and private messaging for you, your friends, and
              your community.
            </p>
          </div>
        </div>
      </section>
      <section className="flex min-h-dvh justify-center px-4 py-6 sm:px-8 lg:h-dvh lg:overflow-y-auto lg:px-10 xl:px-14">
        <div className="absolute inset-0 z-0 opacity-20">
          <ShapeGrid
            shape="square"
            direction="diagonal"
            lineColor="#000000"
            hoverColor="#9ae600"
            hoverFillColor="red"
            fillOpacity={0.15}
            cellSize={40}
            speed={0.5}
            tiltX={0}
            tiltY={0}
            rainbow={false}
            lineWidth={1}
            radius={1.5}
            trail={0.6}
            glow={0.35}
            twinkle={0}
            fade={1}
            clickCascade
            intro
          />
        </div>
        <div className="my-auto w-full max-w-md relative isolate overflow-hidden">
          {/* bg effects  */}

          <div className="relative z-10">
            <header className="mb-5 space-y-1.5">
              <h1 className="font-heading text-2xl font-bold tracking-[-0.03em] sm:text-3xl">
                Welcom back!
              </h1>

              <p className="text-sm leading-6 text-muted-foreground">
                Login to your account to continue where you left
              </p>
            </header>
            <form className="space-y-5" onSubmit={handleSubmit}>
              {/* Email */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="email"
                    className="text-sm leading-none font-medium text-foreground"
                  >
                    Email
                  </Label>
                  <Link
                    href="/verify"
                    className="text-xs hover:underline text-muted-foreground hover:text-foreground"
                  >
                    Verify your email
                  </Link>
                </div>

                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 px-3.5 text-[0.9375rem] leading-6"
                />
              </div>

              {/* Password */}
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-3">
                  <div className="w-full flex items-center justify-between">
                    <Label
                      htmlFor="password"
                      className="text-sm leading-none font-medium text-foreground"
                    >
                      Password
                    </Label>

                    <Link
                      href="/forget-password"
                      className="text-xs text-muted-foreground hover:text-foreground hover:underline"
                    >
                      Forget your password
                    </Link>
                  </div>
                </div>

                <Input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  minLength={8}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 px-3.5 text-[0.9375rem] leading-6"
                />
              </div>

              {error ? (
                <p className="text-sm text-red-500" role="alert">
                  {error}
                </p>
              ) : null}

              {/* Submit */}
              <div className="bg-green-900 p-0.5">
                <Button
                  type="submit"
                  disabled={loading}
                  className="h-10 w-full font-semibold border-2 border-green-400 border-b-0 border-r-0 border-l-0"
                >
                  {loading ? "Signing in..." : "Sign in"}
                </Button>
              </div>
            </form>
            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-border" />

              <span className="text-[0.6875rem] font-medium tracking-[0.14em] uppercase text-muted-foreground">
                or
              </span>

              <div className="h-px flex-1 bg-border" />
            </div>
            {/* Google Sign-in */}
            <Button
              type="button"
              variant="outline"
              disabled={googleLoading}
              onClick={handleGoogleSignIn}
              className="h-11 w-full gap-3 text-sm font-medium tracking-normal"
            >
              <DeviconGoogle />
              {googleLoading ? "Connecting..." : "Continue with Google"}
            </Button>
            <div className="mt-3 flex items-center justify-center gap-2 w-full">
              <p className="text-sm text-muted-foreground">
                New to Antispect ?
              </p>
              <Link href="/register" className="text-sm hover:underline">
                Create account
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

export default LoginForm;
