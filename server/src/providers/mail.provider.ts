import nodemailer from 'nodemailer';

function getClientUrl(): string {
  return (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');
}

function getFromAddress(): string {
  return (
    process.env.SMTP_FROM ||
    process.env.SMTP_USER ||
    '"Twitter Clone" <noreply@example.com>'
  );
}

function createTransporter() {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) return null;

  const port = Number(process.env.SMTP_PORT) || 587;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.ethereal.email',
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

function buildEmailTemplate(params: {
  title: string;
  description: string;
  buttonText: string;
  actionUrl: string;
  footerNote?: string;
}): string {
  const { title, description, buttonText, actionUrl, footerNote } = params;

  return `
    <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; line-height: 1.5; color: #0f172a;">
      <h2 style="margin-bottom: 12px;">${title}</h2>
      <p style="margin-bottom: 20px;">${description}</p>
      <a
        href="${actionUrl}"
        style="display: inline-block; padding: 12px 24px; background-color: #0d9488; color: #ffffff; text-decoration: none; border-radius: 10px; font-weight: 600;"
      >
        ${buttonText}
      </a>
      <p style="margin-top: 20px; font-size: 12px; color: #64748b; word-break: break-all;">
        If the button doesn't work, copy this link into your browser:<br/>
        ${actionUrl}
      </p>
      ${
        footerNote
          ? `<p style="margin-top: 12px; font-size: 12px; color: #64748b;">${footerNote}</p>`
          : ''
      }
    </div>
  `;
}

export async function sendVerificationEmail(to: string, token: string): Promise<void> {
  const verifyUrl = `${getClientUrl()}/verify-email?token=${encodeURIComponent(token)}`;
  const transporter = createTransporter();

  if (!transporter) {
    console.log(`[DEV MAIL] Email confirmation for ${to}: ${verifyUrl}`);
    return;
  }

  const info = await transporter.sendMail({
    from: getFromAddress(),
    to,
    subject: 'Email Verification',
    html: buildEmailTemplate({
      title: 'Email Verification',
      description:
        'To complete your registration and verify your email address, please click the button below:',
      buttonText: 'Verify Email',
      actionUrl: verifyUrl,
    }),
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);
  if (previewUrl) {
    console.log(`[MAIL PREVIEW] ${previewUrl}`);
  }
}

export async function sendPasswordResetEmail(to: string, token: string): Promise<void> {
  const resetUrl = `${getClientUrl()}/reset-password?token=${encodeURIComponent(token)}`;
  const transporter = createTransporter();

  if (!transporter) {
    console.log(`[DEV MAIL] Password reset for ${to}: ${resetUrl}`);
    return;
  }

  const info = await transporter.sendMail({
    from: getFromAddress(),
    to,
    subject: 'Password update',
    html: buildEmailTemplate({
      title: 'Password reset',
      description: 'Click the button below to set a new password for your account:',
      buttonText: 'Reset Password',
      actionUrl: resetUrl,
      footerNote: 'The link is valid for 15 minutes.',
    }),
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);
  if (previewUrl) {
    console.log(`[MAIL PREVIEW] ${previewUrl}`);
  }
}