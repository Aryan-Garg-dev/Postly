import { Resend } from "@convex-dev/resend";
import { components } from "./_generated/api";
import type { ActionCtx, MutationCtx } from "./_generated/server";

// Queued, retried and deduplicated email delivery through Resend.
// testMode is off so real addresses receive mail; Resend still only delivers to
// your own address until a sending domain is verified.
export const resend = new Resend(components.resend, { testMode: false });

const APP = "Postly";

function layout(title: string, body: string, cta?: { href: string; label: string }) {
  const button = cta
    ? `<p style="margin:28px 0"><a href="${cta.href}" style="background:#1f6f5c;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600">${cta.label}</a></p>
       <p style="color:#6b6b6b;font-size:13px">Or paste this link into your browser:<br><span style="word-break:break-all">${cta.href}</span></p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#f7f5f0;font-family:Inter,Segoe UI,Arial,sans-serif;color:#1d1b18">
  <div style="max-width:520px;margin:40px auto;background:#fff;border-radius:14px;padding:32px;border:1px solid #ece8df">
    <div style="font-family:Georgia,serif;font-size:26px;font-weight:600">${APP}<span style="color:#1f6f5c">.</span></div>
    <h1 style="font-family:Georgia,serif;font-size:22px;margin:24px 0 8px">${title}</h1>
    ${body}${button}
    <p style="color:#9a958c;font-size:12px;margin-top:32px">If you didn't request this, you can safely ignore this email.</p>
  </div></body></html>`;
}

type Ctx = ActionCtx | MutationCtx;

async function send(ctx: Ctx, to: string, subject: string, html: string, devLink?: string) {
  if (!process.env.RESEND_API_KEY) {
    // Local development without an email provider: surface the link in the
    // Convex logs instead of failing sign-up. Never reached once a key is set.
    console.warn(`[emails] RESEND_API_KEY not set; would send "${subject}" to ${to}.${devLink ? ` Link: ${devLink}` : ""}`);
    return;
  }
  await resend.sendEmail(ctx, {
    from: process.env.RESEND_FROM ?? `${APP} <onboarding@resend.dev>`,
    to,
    subject,
    html,
  });
}

export const sendVerificationEmail = (ctx: Ctx, to: string, url: string) =>
  send(ctx, to, `Verify your email for ${APP}`,
    layout("Confirm your email", `<p>Welcome to ${APP}! Confirm this address to finish creating your account.</p>`, { href: url, label: "Verify email" }),
    url);

export const sendResetPasswordEmail = (ctx: Ctx, to: string, url: string) =>
  send(ctx, to, `Reset your ${APP} password`,
    layout("Reset your password", `<p>Someone asked to reset the password for this account. The link expires in 1 hour.</p>`, { href: url, label: "Choose a new password" }),
    url);

export const sendExistingAccountEmail = (ctx: Ctx, to: string, signInUrl: string) =>
  send(ctx, to, `Someone tried to sign up with your email`,
    layout("You already have an account", `<p>Someone (hopefully you) tried to create a ${APP} account with this email. You already have one, so nothing was changed.</p><p>Forgot your password? You can reset it from the sign-in page.</p>`, { href: signInUrl, label: "Sign in" }));
