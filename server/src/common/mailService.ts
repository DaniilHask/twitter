import nodemailer from 'nodemailer';

const hasSmtp = Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

const transporter = hasSmtp
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.ethereal.email',
      port: Number(process.env.SMTP_PORT) || 587,
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    })
  : null;

export async function sendVerificationEmail(to: string, token: string) {
  const verifyUrl = `${process.env.CLIENT_URL}/verify-email?token=${token}`;

  if (!transporter) {
    console.log(`[DEV MAIL] Email confirmation for ${to}: ${verifyUrl}`);
    return;
  }

  await transporter.sendMail({
    from: '"Twitter Clone" <noreply@twitter-clone.local>',
    to,
    subject: 'Verify your email',
    html: `<p>Click the link to verify your email:</p><a href="${verifyUrl}">${verifyUrl}</a>`,
  });
}

export async function sendPasswordResetEmail(to: string, token: string) {
  const resetUrl = `${process.env.CLIENT_URL}/reset-password?token=${token}`;

  if (!transporter) {
    console.log(`[DEV MAIL] Password reset for ${to}: ${resetUrl}`);
    return;
  }

  await transporter.sendMail({
    from: '"Twitter Clone" <noreply@twitter-clone.local>',
    to,
    subject: 'Password Reset',
    html: `<p>Password reset link (valid for 15 minutes):</p><a href="${resetUrl}">${resetUrl}</a>`,
  });
}