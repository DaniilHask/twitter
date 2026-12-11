import nodemailer from 'nodemailer';

function getClientUrl() {
  return (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');
}

function getFromAddress() {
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

export async function sendVerificationEmail(to: string, token: string) {
  const verifyUrl = `${getClientUrl()}/verify-email?token=${encodeURIComponent(token)}`;
  const transporter = createTransporter();

  if (!transporter) {
    console.log(`[DEV MAIL] Email confirmation for ${to}: ${verifyUrl}`);
    return;
  }

  const info = await transporter.sendMail({
    from: getFromAddress(),
    to,
    subject: 'Verify your email',
    html: `<p>Click the link to verify your email:</p><a href="${verifyUrl}">${verifyUrl}</a>`,
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);
  if (previewUrl) {
    console.log(`[MAIL PREVIEW] ${previewUrl}`);
  }
}

export async function sendPasswordResetEmail(to: string, token: string) {
  const resetUrl = `${getClientUrl()}/reset-password?token=${encodeURIComponent(token)}`;
  const transporter = createTransporter();

  if (!transporter) {
    console.log(`[DEV MAIL] Password reset for ${to}: ${resetUrl}`);
    return;
  }

  const info = await transporter.sendMail({
    from: getFromAddress(),
    to,
    subject: 'Password Reset',
    html: `<p>Password reset link (valid for 15 minutes):</p><a href="${resetUrl}">${resetUrl}</a>`,
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);
  if (previewUrl) {
    console.log(`[MAIL PREVIEW] ${previewUrl}`);
  }
}