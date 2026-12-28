import { Context, Effect, Layer } from "effect";

import { LoomEnv } from "../env.ts";
import { EmailDeliveryError } from "../errors.ts";

export interface SendOtpInput {
  readonly email: string;
  readonly otp: string;
  readonly type: "sign-in" | "email-verification" | "forget-password" | "change-email";
}

function renderOtpHtml(otp: string, purpose: string): string {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:32px;background:#f5f5f7;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',sans-serif;color:#1d1d1f;">
    <div style="max-width:440px;margin:0 auto;background:#ffffff;border:1px solid rgba(0,0,0,0.08);border-radius:18px;padding:32px;">
      <p style="margin:0 0 6px;font-size:12px;font-weight:600;color:#6e6e73;">Loom Studio</p>
      <h1 style="margin:0 0 10px;font-size:22px;font-weight:600;letter-spacing:-0.02em;color:#1d1d1f;">${purpose}</h1>
      <p style="margin:0 0 24px;font-size:14px;line-height:1.55;color:#6e6e73;">
        Enter this one-time verification code to continue. It expires in 10 minutes.
      </p>
      <div style="background:#f5f5f7;border-radius:12px;padding:18px;text-align:center;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Display',sans-serif;font-variant-numeric:tabular-nums;font-size:32px;font-weight:600;letter-spacing:0.24em;color:#1d1d1f;">
        ${otp}
      </div>
      <p style="margin:24px 0 0;font-size:12px;line-height:1.5;color:#86868b;">
        If you didn't request this code, you can safely ignore this email.
      </p>
    </div>
  </body>
</html>`;
}

export class EmailService extends Context.Service<
  EmailService,
  {
    readonly sendOtp: (input: SendOtpInput) => Effect.Effect<void, EmailDeliveryError, LoomEnv>;
  }
>()("loom/api/services/EmailService") {
  static readonly layer = Layer.succeed(
    EmailService,
    EmailService.of({
      sendOtp: Effect.fn("EmailService.sendOtp")(function* (input: SendOtpInput) {
        const { env } = yield* LoomEnv;
        const from = env.LOOM_FROM_EMAIL || "auth@loom.local";
        const purpose =
          input.type === "sign-in"
            ? "Sign in to Loom Studio"
            : input.type === "email-verification"
              ? "Verify your email"
              : "Your Loom verification code";

        const subject = `${input.otp} is your Loom Studio sign-in code`;
        const text = `${purpose}\n\nYour one-time verification code is: ${input.otp}\n\nThis code expires in 10 minutes.`;
        const html = renderOtpHtml(input.otp, purpose);

        // Always surface the OTP in local development logs so developers can sign in immediately
        if (env.LOOM_ENV !== "production") {
          console.log(`\n[Loom Studio OTP] ${input.email} -> ${input.otp} (valid 10m)\n`);
          yield* Effect.logInfo(
            `[Loom Email OTP] to=${input.email} code=${input.otp} type=${input.type}`,
          );
        }

        const emailBinding = env.EMAIL;
        if (!emailBinding) {
          if (env.LOOM_ENV === "production") {
            return yield* new EmailDeliveryError({
              message: "Cloudflare EMAIL binding is not configured on this worker.",
            });
          }
          return;
        }

        yield* Effect.tryPromise({
          try: async () => {
            await emailBinding.send({
              from,
              to: input.email,
              subject,
              text,
              html,
            });
          },
          catch: (cause) =>
            new EmailDeliveryError({
              message:
                cause instanceof Error
                  ? `Cloudflare Email delivery failed: ${cause.message}`
                  : "Cloudflare Email delivery failed",
              cause,
            }),
        });
      }),
    }),
  );
}
