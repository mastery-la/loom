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
  <body style="margin:0;padding:32px;background:#f7f4ed;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1a1917;">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e5ded0;border-radius:16px;padding:32px;">
      <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#2b4778;">Loom Studio</p>
      <h1 style="margin:0 0 12px;font-size:24px;font-weight:600;color:#161513;">${purpose}</h1>
      <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#6c665c;">
        Enter this one-time code in Loom Studio to continue. It expires in 10 minutes.
      </p>
      <div style="background:#f7f4ed;border:1px solid #dfd6c5;border-radius:12px;padding:20px;text-align:center;font-family:ui-monospace,SFMono-Regular,monospace;font-size:32px;font-weight:700;letter-spacing:0.28em;color:#161513;">
        ${otp}
      </div>
      <p style="margin:24px 0 0;font-size:12px;line-height:1.5;color:#938c80;">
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
