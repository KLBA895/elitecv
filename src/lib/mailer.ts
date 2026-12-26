import nodemailer, { type SendMailOptions } from "nodemailer";

export async function sendMail(options: SendMailOptions) {
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;

  if (!smtpHost) throw new Error("SMTP_HOST fehlt.");
  if (!smtpUser) throw new Error("SMTP_USER fehlt.");
  if (!smtpPass) throw new Error("SMTP_PASS fehlt.");

  if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
    throw new Error("SMTP_PORT ist ungültig.");
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  try {
    return await transporter.sendMail({
      ...options,
      from: options.from ?? `"EliteCV" <${smtpUser}>`,
    });
  } finally {
    transporter.close();
  }
}