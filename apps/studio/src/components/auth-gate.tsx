import {
  Button,
  Card,
  Field,
  FieldLabel,
  Input,
  LoomMark,
  OTPCodeInput,
  loomToast,
} from "@loom/ui";
import { ArrowLeftIcon } from "lucide-react";
import { useState } from "react";

import { authClient } from "../lib/auth-client.ts";

import type { FormEvent, ReactNode } from "react";

export interface StudioUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
}

export function AuthGate({
  children,
}: {
  readonly children: (user: StudioUser, signOut: () => Promise<void>) => ReactNode;
}) {
  const sessionQuery = authClient.useSession();
  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSendOtp = async (e?: FormEvent) => {
    e?.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !cleaned.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const result = await authClient.emailOtp.sendVerificationOtp({
        email: cleaned,
        type: "sign-in",
      });
      if (result.error) {
        setError(result.error.message ?? "Could not send verification code.");
      } else {
        setEmail(cleaned);
        setOtp("");
        setStep("otp");
        loomToast("Verification code sent", {
          description: `Check ${cleaned} for your 6-digit code.`,
        });
      }
    } catch (error_) {
      setError(error_ instanceof Error ? error_.message : "Failed to send verification code.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (codeOverride?: string) => {
    const code = (codeOverride ?? otp).trim();
    if (code.length < 6) {
      setError("Enter all 6 digits from your email.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const result = await authClient.signIn.emailOtp({
        email,
        otp: code,
      });
      if (result.error) {
        setError(result.error.message ?? "That code is invalid or expired.");
      } else {
        loomToast("Signed in to Loom Studio");
        await sessionQuery.refetch();
      }
    } catch (error_) {
      setError(error_ instanceof Error ? error_.message : "Sign-in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (sessionQuery.isPending) {
    return (
      <div className="bg-canvas flex min-h-screen items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <LoomMark className="h-11 w-11" />
          <p className="text-label-secondary text-xs">Loading Studio…</p>
        </div>
      </div>
    );
  }

  if (sessionQuery.data?.user) {
    const u = sessionQuery.data.user;
    const handleSignOut = async () => {
      await authClient.signOut();
      await sessionQuery.refetch();
      setStep("email");
      setOtp("");
      loomToast("Signed out");
    };
    return <>{children({ id: u.id, email: u.email, name: u.name || u.email }, handleSignOut)}</>;
  }

  return (
    <div className="bg-canvas flex min-h-screen flex-col items-center justify-center p-6">
      <div className="w-full max-w-[23.5rem] space-y-6">
        <div className="flex flex-col items-center text-center">
          <LoomMark className="h-12 w-12 shadow-[0_6px_20px_-6px_rgba(0,0,0,0.28)]" />
          <h1 className="text-label-primary mt-4 text-[22px] font-semibold tracking-[-0.025em] text-balance">
            Sign in to Loom
          </h1>
          <p className="text-label-secondary mt-1 text-[13px] text-pretty">
            {step === "email"
              ? "Enter your email to receive a one-time sign-in code."
              : `Enter the 6-digit code sent to ${email}.`}
          </p>
        </div>

        <Card className="p-6 shadow-[0_12px_40px_-16px_rgba(0,0,0,0.12)]">
          {step === "email" ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <Field name="email">
                <FieldLabel>Email</FieldLabel>
                <Input
                  name="email"
                  type="email"
                  autoComplete="email"
                  spellCheck={false}
                  placeholder="name@example.com"
                  value={email}
                  onValueChange={(value) => {
                    setEmail(value);
                    if (error) {
                      setError(null);
                    }
                  }}
                />
              </Field>

              {error ? (
                <div
                  role="alert"
                  aria-live="polite"
                  className="bg-system-red-soft text-system-red rounded-xl px-3 py-2 text-xs font-medium"
                >
                  {error}
                </div>
              ) : null}

              <Button
                type="submit"
                variant="solid"
                size="lg"
                className="w-full"
                disabled={submitting}
              >
                {submitting ? "Sending Code…" : "Send Sign-In Code"}
              </Button>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleVerifyOtp();
              }}
              className="space-y-5"
            >
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setError(null);
                }}
                className="text-accent focus-visible:outline-accent inline-flex cursor-pointer items-center gap-1 rounded-md text-xs font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <ArrowLeftIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Change email
              </button>

              <div className="flex justify-center py-1">
                <OTPCodeInput
                  aria-label="6-digit sign-in code"
                  autoFocus
                  value={otp}
                  onValueChange={(value) => {
                    setOtp(value);
                    if (error) {
                      setError(null);
                    }
                  }}
                  onValueCommit={(code) => {
                    void handleVerifyOtp(code);
                  }}
                />
              </div>

              {error ? (
                <div
                  role="alert"
                  aria-live="polite"
                  className="bg-system-red-soft text-system-red rounded-xl px-3 py-2 text-xs font-medium"
                >
                  {error}
                </div>
              ) : null}

              <Button
                type="submit"
                variant="solid"
                size="lg"
                className="w-full"
                disabled={submitting || otp.length < 6}
              >
                {submitting ? "Verifying…" : "Verify & Sign In"}
              </Button>

              <div className="text-label-secondary flex items-center justify-between text-xs">
                <span>Didn’t receive a code?</span>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSendOtp()}
                  className="text-accent focus-visible:outline-accent cursor-pointer rounded-md font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  Resend code
                </button>
              </div>
            </form>
          )}
        </Card>

        <p className="text-label-tertiary text-center text-[11px]">
          In local dev, sign-in codes also appear in your terminal.
        </p>
      </div>
    </div>
  );
}
