import { Router, type IRouter } from "express";
import crypto from "crypto";
import { sendEmailOTP, sendPhoneOTP } from "../services/notifications.js";

const router: IRouter = Router();

interface OTPEntry {
  otp: string;
  expires: number;
  attempts: number;
}

const otpStore = new Map<string, OTPEntry>();
export const verifiedStore = new Map<string, number>();

function generateOTP(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhone(phone: string): boolean {
  return /^(\+91|91|0)?[6-9]\d{9}$/.test(phone.replace(/\s+/g, ""));
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return digits;
  if (digits.startsWith("91") && digits.length === 12) return digits.slice(2);
  if (digits.startsWith("091") && digits.length === 13) return digits.slice(3);
  return digits;
}

router.post("/send-otp", async (req, res) => {
  try {
    const { type, value, name } = req.body;

    if (!type || !value) {
      return res.status(400).json({ error: "type and value are required" });
    }

    if (type !== "email" && type !== "phone") {
      return res.status(400).json({ error: "type must be 'email' or 'phone'" });
    }

    let normalizedValue = value.trim();

    if (type === "email") {
      if (!isValidEmail(normalizedValue)) {
        return res.status(400).json({ error: "Please enter a valid email address" });
      }
    } else {
      if (!isValidPhone(normalizedValue)) {
        return res.status(400).json({ error: "Please enter a valid Indian mobile number" });
      }
      normalizedValue = normalizePhone(normalizedValue);
    }

    const key = `${type}:${normalizedValue}`;

    const existing = otpStore.get(key);
    if (existing && existing.expires - Date.now() > 9 * 60 * 1000) {
      return res.status(429).json({ error: "OTP already sent. Please wait before requesting a new one." });
    }

    const otp = generateOTP();
    otpStore.set(key, { otp, expires: Date.now() + 10 * 60 * 1000, attempts: 0 });

    let result;
    if (type === "email") {
      result = await sendEmailOTP(normalizedValue, otp, name);
    } else {
      result = await sendPhoneOTP(normalizedValue, otp);
    }

    if (result.sent) {
      return res.json({ message: `Verification code sent to your ${type === "email" ? "email" : "phone"}` });
    } else {
      return res.json({
        message: `[DEV MODE] OTP generated (no ${type === "email" ? "email" : "SMS"} credentials configured)`,
        devOtp: result.devOtp,
      });
    }
  } catch (err) {
    console.error("send-otp error:", err);
    return res.status(500).json({ error: "Failed to send verification code. Please try again." });
  }
});

router.post("/verify-otp", async (req, res) => {
  try {
    const { type, value, otp } = req.body;

    if (!type || !value || !otp) {
      return res.status(400).json({ error: "type, value, and otp are required" });
    }

    let normalizedValue = value.trim();
    if (type === "phone") {
      normalizedValue = normalizePhone(normalizedValue);
    }

    const key = `${type}:${normalizedValue}`;
    const entry = otpStore.get(key);

    if (!entry) {
      return res.status(400).json({ error: "No OTP found. Please request a new verification code." });
    }

    if (Date.now() > entry.expires) {
      otpStore.delete(key);
      return res.status(400).json({ error: "OTP has expired. Please request a new one." });
    }

    entry.attempts++;
    if (entry.attempts > 5) {
      otpStore.delete(key);
      return res.status(429).json({ error: "Too many attempts. Please request a new verification code." });
    }

    if (entry.otp !== otp.trim()) {
      return res.status(400).json({ error: `Incorrect code. ${5 - entry.attempts} attempts remaining.` });
    }

    otpStore.delete(key);
    verifiedStore.set(key, Date.now() + 30 * 60 * 1000);

    return res.json({ verified: true, message: `${type === "email" ? "Email" : "Phone"} verified successfully!` });
  } catch (err) {
    console.error("verify-otp error:", err);
    return res.status(500).json({ error: "Verification failed. Please try again." });
  }
});

export default router;
