import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export const EMAIL_FROM = "Antispect <no-reply@eduvorea.com>";

export async function sendVerificationEmail({
  to,
  url,
}: {
  to: string;
  url: string;
}) {
  const { error } = await resend.emails.send({
    from: EMAIL_FROM,
    to,
    subject: "Verify your email address",
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
        <h1 style="font-size: 20px; margin: 0 0 16px;">Verify your email address</h1>
        <p style="font-size: 14px; line-height: 1.6; color: #444; margin: 0 0 20px;">
          Thanks for signing up for Antispect. Click the button below to verify your email address.
        </p>
        <a href="${url}" style="display: inline-block; background: #9ae600; color: #111; font-weight: 600; text-decoration: none; padding: 12px 20px; border-radius: 6px;">
          Verify email
        </a>
        <p style="font-size: 12px; line-height: 1.6; color: #888; margin: 20px 0 0;">
          If you didn't create an account, you can safely ignore this email.
        </p>
      </div>
    `,
    text: `Verify your email address for Antispect by opening this link: ${url}`,
  });

  if (error) {
    console.error("Failed to send verification email:", error);
  }
}
