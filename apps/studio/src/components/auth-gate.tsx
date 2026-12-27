import {
  Button,
  Card,
  Field,
  FieldDescription,
  FieldLabel,
  Input,
  LoomWordmark,
  OTPCodeInput,
  loomToast,
} from "@loom/ui";
import { ArrowLeftIcon, MailIcon, ShieldCheckIcon, SparklesIcon } from "lucide-react";
import * as React from "react";
import { authClient } from "../lib/auth-client.ts";

export interface StudioUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
}

export function AuthGate({
  children,
}: {
  readonly children: (user: StudioUser, signOut: () => Promise<void>) => React.ReactNode;
}) {
  const sessionQuery = authClient.useSession();
  const [step, setStep] = React.useState<"email" | "otp">("email");
  const [email, setEmail] = React.useState("");
  const [otp, setOtp] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const handleSendOtp = async (e?: React.FormEvent) => {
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
          description: `Check ${cleaned} for your 6-digit Loom Studio code.`,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send verification code.");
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (sessionQuery.isPending) {
    return (
      <div className="loom-weave-bg flex min-h-screen items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <LoomWordmark subtitle="Studio" />
          <p className="text-xs font-medium text-ink-500">Checking your session…</p>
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
    <div className="loom-weave-bg flex min-h-screen flex-col items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <LoomWordmark subtitle="Editorial Studio" />
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink-500">
            Self-hosted content management on Cloudflare D1, R2, and Images.
          </p>
        </div>

        <Card className="p-7 shadow-[0_14px_40px_-18px_rgba(22,21,19,0.16)]">
          {step === "email" ? (
            <form onSubmit={handleSendOtp} className="space-y-5">
              <div className="space-y-1">
                <h1 className="font-serif text-2xl font-semibold text-ink-950">
                  Sign in with email
                </h1>
                <p className="text-sm text-ink-500">
                  We’ll email you a 6-digit one-time code via Cloudflare Email Service — no
                  passwords to remember.
                </p>
              </div>

              <Field>
                <FieldLabel required>Work or editor email</FieldLabel>
                <Input
                  type="email"
                  autoComplete="email"
                  autoFocus
                  placeholder="you@yourdomain.com"
                  value={email}
                  onValueChange={(value) => {
                    setEmail(value);
                    if (error) setError(null);
                  }}
                />
                <FieldDescription>
                  Authorized editors receive a single-use code valid for 10 minutes.
                </FieldDescription>
              </Field>

              {error ? (
                <div
                  role="alert"
                  className="rounded-xl border border-terracotta-600/20 bg-terracotta-100 px-3.5 py-2.5 text-xs font-medium text-terracotta-600"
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
                <MailIcon className="h-4 w-4" aria-hidden="true" />
                {submitting ? "Sending code…" : "Send sign-in code"}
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
                className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-500 hover:text-ink-900 cursor-pointer"
              >
                <ArrowLeftIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Use a different email
              </button>

              <div className="space-y-1">
                <h1 className="font-serif text-2xl font-semibold text-ink-950">
                  Enter your 6-digit code
                </h1>
                <p className="text-sm text-ink-500">
                  Sent to <span className="font-medium text-ink-900">{email}</span>. Paste or type
                  the code below.
                </p>
              </div>

              <div className="flex justify-center py-2">
                <OTPCodeInput
                  aria-label="6-digit sign-in code"
                  autoFocus
                  value={otp}
                  onValueChange={(value) => {
                    setOtp(value);
                    if (error) setError(null);
                  }}
                  onValueCommit={(code) => {
                    void handleVerifyOtp(code);
                  }}
                />
              </div>

              {error ? (
                <div
                  role="alert"
                  className="rounded-xl border border-terracotta-600/20 bg-terracotta-100 px-3.5 py-2.5 text-xs font-medium text-terracotta-600"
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
                <ShieldCheckIcon className="h-4 w-4" aria-hidden="true" />
                {submitting ? "Verifying…" : "Verify & enter Studio"}
              </Button>

              <div className="flex items-center justify-between pt-1 text-xs text-ink-500">
                <span>Didn’t get the email?</span>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSendOtp()}
                  className="font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                >
                  Resend code
                </button>
              </div>
            </form>
          )}
        </Card>

        <div className="flex items-center justify-center gap-2 text-xs text-ink-500">
          <SparklesIcon className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
          <span>Local dev tip: OTP codes are also logged in your Alchemy terminal.</span>
        </div>
      </div>
    </div>
  );
}
