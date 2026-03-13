import nodemailer from "nodemailer";
import twilio from "twilio";

const DEV_MODE = !process.env["GMAIL_USER"] || !process.env["GMAIL_APP_PASSWORD"];
const SMS_DEV_MODE = !process.env["TWILIO_ACCOUNT_SID"] || !process.env["TWILIO_AUTH_TOKEN"] || !process.env["TWILIO_PHONE_NUMBER"];

function getEmailTransporter() {
  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env["GMAIL_USER"],
      pass: process.env["GMAIL_APP_PASSWORD"],
    },
  });
}

function getTwilioClient() {
  return twilio(process.env["TWILIO_ACCOUNT_SID"]!, process.env["TWILIO_AUTH_TOKEN"]!);
}

export async function sendEmailOTP(email: string, otp: string, name?: string): Promise<{ sent: boolean; devOtp?: string }> {
  if (DEV_MODE) {
    console.log(`[DEV] Email OTP for ${email}: ${otp}`);
    return { sent: false, devOtp: otp };
  }

  const transporter = getEmailTransporter();
  await transporter.sendMail({
    from: `"KodaguEWS" <${process.env["GMAIL_USER"]}>`,
    to: email,
    subject: "KodaguEWS – Your Email Verification Code",
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:auto;padding:32px;background:#0a1a0f;color:#fff;border-radius:16px;">
        <h2 style="color:#10b981;margin:0 0 8px">KodaguEWS</h2>
        <p style="color:#94a3b8;margin:0 0 24px;font-size:13px">Kodagu Landslide Early Warning System</p>
        <p style="margin:0 0 16px">Hi ${name || "there"},</p>
        <p style="margin:0 0 24px">Use the code below to verify your email address. It expires in <strong>10 minutes</strong>.</p>
        <div style="background:#1a2e1f;border:2px dashed #10b981;border-radius:12px;padding:24px;text-align:center;margin:0 0 24px">
          <span style="font-size:40px;font-weight:bold;letter-spacing:12px;color:#10b981;font-family:monospace">${otp}</span>
        </div>
        <p style="color:#94a3b8;font-size:12px;margin:0">If you did not request this, please ignore this email.</p>
      </div>
    `,
  });

  return { sent: true };
}

export async function sendPhoneOTP(phone: string, otp: string): Promise<{ sent: boolean; devOtp?: string }> {
  const e164Phone = phone.length === 10 ? `+91${phone}` : `+${phone}`;

  if (SMS_DEV_MODE) {
    console.log(`[DEV] Phone OTP for ${e164Phone}: ${otp}`);
    return { sent: false, devOtp: otp };
  }

  const client = getTwilioClient();
  await client.messages.create({
    body: `Your KodaguEWS verification code is: ${otp}. Valid for 10 minutes. Do not share this code.`,
    from: process.env["TWILIO_PHONE_NUMBER"]!,
    to: e164Phone,
  });

  return { sent: true };
}

export async function sendSMSAlert(phones: string[], message: string, riskLevel: string): Promise<{ sent: number; failed: number; devMode: boolean }> {
  if (SMS_DEV_MODE) {
    console.log(`[DEV] SMS Alert to ${phones.length} users (${riskLevel}): ${message}`);
    return { sent: phones.length, failed: 0, devMode: true };
  }

  const client = getTwilioClient();
  const prefix = riskLevel === "critical" ? "🚨 CRITICAL ALERT" : riskLevel === "high" ? "⚠️ HIGH ALERT" : "📢 KODAGU EWS ALERT";
  const fullMsg = `${prefix}: ${message}\n\nKodaguEWS – Kodagu Landslide Early Warning System. Reply STOP to opt out.`;

  let sent = 0;
  let failed = 0;

  for (const phone of phones) {
    const e164Phone = phone.length === 10 ? `+91${phone}` : `+${phone}`;
    try {
      await client.messages.create({
        body: fullMsg,
        from: process.env["TWILIO_PHONE_NUMBER"]!,
        to: e164Phone,
      });
      sent++;
    } catch (err) {
      console.error(`Failed to send SMS to ${e164Phone}:`, err);
      failed++;
    }
  }

  return { sent, failed, devMode: false };
}
