"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Feedback = { type: "success" | "error"; text: string } | null;

const inputClass =
  "h-9 border-white/15 bg-white/5 text-sm text-white placeholder:text-white/30 focus-visible:border-[#9ae600]/60 focus-visible:ring-[#9ae600]/20 dark:border-white/15 dark:bg-white/5";

function FeedbackMessage({ feedback }: { feedback: Feedback }) {
  if (!feedback) return null;

  return (
    <p
      className={`mt-3 text-xs ${
        feedback.type === "error" ? "text-red-400" : "text-[#9ae600]"
      }`}
    >
      {feedback.text}
    </p>
  );
}

export default function SettingsForm() {
  const { data: session, isPending, refetch } = authClient.useSession();

  const [name, setName] = useState("");
  const [nameFeedback, setNameFeedback] = useState<Feedback>(null);
  const [savingName, setSavingName] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordFeedback, setPasswordFeedback] = useState<Feedback>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (session?.user?.name) setName(session.user.name);
  }, [session?.user?.name]);

  const handleNameSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNameFeedback(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setNameFeedback({ type: "error", text: "Name cannot be empty." });
      return;
    }

    setSavingName(true);
    const { error } = await authClient.updateUser({ name: trimmedName });
    setSavingName(false);

    if (error) {
      setNameFeedback({
        type: "error",
        text: error.message ?? "Could not update your name.",
      });
      return;
    }

    await refetch();
    setNameFeedback({ type: "success", text: "Name updated." });
  };

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordFeedback(null);

    if (newPassword.length < 8) {
      setPasswordFeedback({
        type: "error",
        text: "New password must be at least 8 characters.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: "error",
        text: "New passwords do not match.",
      });
      return;
    }

    if (!currentPassword) {
      setPasswordFeedback({
        type: "error",
        text: "Enter your current password.",
      });
      return;
    }

    setSavingPassword(true);

    const { error } = await authClient.changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions: true,
    });

    setSavingPassword(false);

    if (error) {
      setPasswordFeedback({
        type: "error",
        text: error.message ?? "Could not update your password.",
      });
      return;
    }

    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordFeedback({
      type: "success",
      text: "Password changed. Other sessions were signed out.",
    });
  };

  if (isPending) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-neutral-950 px-4 text-white">
        <div className="size-8 animate-pulse rounded-full bg-white/10" />
      </main>
    );
  }

  if (!session?.user) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-neutral-950 px-4 text-white">
        <section className="w-full max-w-md rounded-md border border-white/10 bg-neutral-900 p-6">
          <h1 className="font-heading text-2xl font-bold tracking-[-0.03em]">
            Sign in to manage settings
          </h1>
          <p className="mt-2 text-sm leading-6 text-white/55">
            You need an active session to edit your account.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-flex h-9 items-center rounded-none bg-[#9ae600] px-4 text-xs font-semibold text-neutral-950 transition hover:bg-[#8ad100]"
          >
            Go to login
          </Link>
        </section>
      </main>
    );
  }

  const user = session.user;

  return (
    <main className="min-h-dvh bg-neutral-950 px-4 py-8 text-white sm:py-12">
      <div className="mx-auto w-full max-w-2xl space-y-4">
        <header>
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-[#9ae600]">
            Account
          </p>
          <h1 className="mt-2 font-heading text-2xl font-bold tracking-[-0.03em] sm:text-3xl">
            Settings
          </h1>
          <p className="mt-2 text-sm leading-6 text-white/55">
            Signed in as <span className="text-white/80">{user.email}</span>
          </p>
        </header>

        <section className="rounded-md border border-white/10 bg-neutral-900 p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="font-heading text-base font-semibold">Display name</h2>
            <p className="mt-1 text-xs leading-5 text-white/45">
              This name is shown in the header and chat.
            </p>
          </div>

          <form onSubmit={handleNameSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-white/65">
                Name
              </Label>
              <Input
                id="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                className={inputClass}
                placeholder="Your display name"
              />
            </div>

            <Button
              type="submit"
              disabled={savingName}
              className="h-9 bg-[#9ae600] px-4 text-xs font-semibold text-neutral-950 hover:bg-[#8ad100]"
            >
              {savingName ? "Saving..." : "Save name"}
            </Button>

            <FeedbackMessage feedback={nameFeedback} />
          </form>
        </section>

        <section className="rounded-md border border-white/10 bg-neutral-900 p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="font-heading text-base font-semibold">Password</h2>
            <p className="mt-1 text-xs leading-5 text-white/45">
              Enter your current password, then choose a new one.
            </p>
          </div>

          <form onSubmit={handlePasswordSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="current-password" className="text-white/65">
                Current password
              </Label>
              <Input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                autoComplete="current-password"
                className={inputClass}
                placeholder="Enter current password"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="new-password" className="text-white/65">
                  New password
                </Label>
                <Input
                  id="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  autoComplete="new-password"
                  className={inputClass}
                  placeholder="At least 8 characters"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirm-password" className="text-white/65">
                  Confirm password
                </Label>
                <Input
                  id="confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  className={inputClass}
                  placeholder="Repeat new password"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={savingPassword}
              className="h-9 bg-[#9ae600] px-4 text-xs font-semibold text-neutral-950 hover:bg-[#8ad100]"
            >
              {savingPassword ? "Saving..." : "Change password"}
            </Button>

            <FeedbackMessage feedback={passwordFeedback} />
          </form>
        </section>

        <Link
          href="/"
          className="inline-flex h-9 items-center rounded-none border border-white/15 bg-white/5 px-4 text-xs font-semibold text-white transition hover:bg-white/10"
        >
          Back to video chat
        </Link>
      </div>
    </main>
  );
}
