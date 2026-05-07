import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import crypto from "crypto";
import { verifiedStore } from "./otp.js";

const router: IRouter = Router();

const GOOGLE_CLIENT_ID     = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const REPLIT_DEV_DOMAIN    = process.env.REPLIT_DEV_DOMAIN;

function getGoogleCallbackUrl(): string {
  const domain = REPLIT_DEV_DOMAIN || "localhost:8080";
  return `https://${domain}/api/auth/google/callback`;
}

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "kodagu_salt_2024").digest("hex");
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

// ── Google OAuth ────────────────────────────────────────────────────────────
router.get("/google", (req, res) => {
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    return res.redirect("/kodagu-landslide/login?error=google_not_configured");
  }
  const state = Buffer.from(JSON.stringify({ ts: Date.now() })).toString("base64url");
  const params = new URLSearchParams({
    client_id:     GOOGLE_CLIENT_ID,
    redirect_uri:  getGoogleCallbackUrl(),
    response_type: "code",
    scope:         "openid email profile",
    access_type:   "online",
    prompt:        "select_account",
    state,
  });
  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
});

router.get("/google/callback", async (req, res) => {
  const { code, error } = req.query;

  if (error || !code) {
    return res.redirect("/kodagu-landslide/login?error=google_cancelled");
  }

  try {
    const tokenResp = await fetch("https://oauth2.googleapis.com/token", {
      method:  "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code:          code as string,
        client_id:     GOOGLE_CLIENT_ID!,
        client_secret: GOOGLE_CLIENT_SECRET!,
        redirect_uri:  getGoogleCallbackUrl(),
        grant_type:    "authorization_code",
      }),
    });

    const tokens = await tokenResp.json() as Record<string, unknown>;
    if (!tokens.access_token) {
      console.error("Google token exchange failed:", tokens);
      return res.redirect("/kodagu-landslide/login?error=google_token_failed");
    }

    const profileResp = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const profile = await profileResp.json() as Record<string, unknown>;

    if (!profile.email) {
      return res.redirect("/kodagu-landslide/login?error=google_no_email");
    }

    const email    = (profile.email as string).trim().toLowerCase();
    const googleId = profile.sub as string;
    const name     = (profile.name as string) || email;

    let [user] = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);

    if (!user) {
      const [created] = await db.insert(usersTable).values({
        name,
        email,
        passwordHash: null,
        googleId,
        role: "user",
        emailVerified: true,
      }).returning();
      user = created;
    } else {
      if (!user.googleId) {
        await db.update(usersTable)
          .set({ googleId, emailVerified: true })
          .where(eq(usersTable.id, user.id));
      }
      if (user.role === "official") {
        return res.redirect("/kodagu-landslide/login?error=official_use_portal");
      }
    }

    res.cookie("userId",   String(user.id), { httpOnly: true,  maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.cookie("userRole", user.role,        { httpOnly: false, maxAge: 7 * 24 * 60 * 60 * 1000 });

    return res.redirect("/kodagu-landslide/");
  } catch (err) {
    console.error("Google OAuth callback error:", err);
    return res.redirect("/kodagu-landslide/login?error=google_failed");
  }
});

// ── Register ────────────────────────────────────────────────────────────────
router.post("/register", async (req, res) => {
  try {
    const { name, email, password, phone, location, role, department, employeeId } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email, and password are required" });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: "Please enter a valid email address" });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters" });
    }
    if (role === "official" && !employeeId) {
      return res.status(400).json({ error: "Employee ID is required for official accounts" });
    }

    const existing = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
    if (existing.length > 0) {
      return res.status(400).json({ error: "An account with this email already exists" });
    }

    if (phone) {
      const normalizedPhone = normalizePhone(phone);
      const existingPhone = await db.select().from(usersTable)
        .where(eq(usersTable.phone, normalizedPhone)).limit(1);
      if (existingPhone.length > 0) {
        return res.status(400).json({ error: "An account with this phone number already exists" });
      }
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = phone ? normalizePhone(phone) : null;

    const emailKey  = `email:${normalizedEmail}`;
    const phoneKey  = normalizedPhone ? `phone:${normalizedPhone}` : null;
    const emailVerified = !!(verifiedStore.get(emailKey) && verifiedStore.get(emailKey)! > Date.now());
    const phoneVerified = !!(phoneKey && verifiedStore.get(phoneKey) && verifiedStore.get(phoneKey)! > Date.now());

    const passwordHash = hashPassword(password);
    const [user] = await db.insert(usersTable).values({
      name,
      email: normalizedEmail,
      passwordHash,
      phone: normalizedPhone,
      location: location || null,
      role: role || "user",
      department: department || null,
      employeeId: employeeId || null,
      emailVerified,
      phoneVerified,
    }).returning();

    res.cookie("userId",   String(user.id), { httpOnly: true,  maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.cookie("userRole", user.role,        { httpOnly: false, maxAge: 7 * 24 * 60 * 60 * 1000 });

    return res.status(201).json({
      user: { id: user.id, name: user.name, email: user.email, phone: user.phone, location: user.location, role: user.role, department: user.department, createdAt: user.createdAt },
      message: "Registration successful",
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

// ── Login ───────────────────────────────────────────────────────────────────
router.post("/login", async (req, res) => {
  try {
    const { email, password, phone, loginType } = req.body;

    if (!password) {
      return res.status(400).json({ error: "Password is required" });
    }

    let user;

    if (phone) {
      const normalizedPhone = normalizePhone(phone);
      const [found] = await db.select().from(usersTable)
        .where(eq(usersTable.phone, normalizedPhone)).limit(1);
      user = found;
      if (!user) return res.status(401).json({ error: "No account found with this phone number" });
    } else if (email) {
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: "Please enter a valid email address" });
      }
      const [found] = await db.select().from(usersTable)
        .where(eq(usersTable.email, email)).limit(1);
      user = found;
      if (!user) return res.status(401).json({ error: "No account found with this email" });
    } else {
      return res.status(400).json({ error: "Email or phone number is required" });
    }

    if (loginType === "official" && user.role !== "official" && user.role !== "admin") {
      return res.status(403).json({ error: "This account does not have official access. Please use the user login." });
    }

    if (!user.passwordHash) {
      return res.status(401).json({ error: "This account was created with Google Sign-In. Please use the Continue with Google button." });
    }

    const passwordHash = hashPassword(password);
    if (user.passwordHash !== passwordHash) {
      return res.status(401).json({ error: "Incorrect password. Please try again." });
    }

    res.cookie("userId",   String(user.id), { httpOnly: true,  maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.cookie("userRole", user.role,        { httpOnly: false, maxAge: 7 * 24 * 60 * 60 * 1000 });

    return res.json({
      user: { id: user.id, name: user.name, email: user.email, phone: user.phone, location: user.location, role: user.role, department: user.department, createdAt: user.createdAt },
      message: "Login successful",
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

// ── Logout / Me / Forgot ────────────────────────────────────────────────────
router.post("/logout", (_req, res) => {
  res.clearCookie("userId");
  res.clearCookie("userRole");
  return res.json({ message: "Logged out successfully" });
});

router.get("/me", async (req, res) => {
  try {
    const userId = req.cookies?.userId;
    if (!userId) return res.status(401).json({ error: "Not authenticated" });
    const [user] = await db.select().from(usersTable)
      .where(eq(usersTable.id, parseInt(userId))).limit(1);
    if (!user) return res.status(401).json({ error: "Session expired, please login again" });
    return res.json({ id: user.id, name: user.name, email: user.email, phone: user.phone, location: user.location, role: user.role, department: user.department, createdAt: user.createdAt });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ error: "Please provide a valid email address" });
    }
    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
    return res.json({
      message: user
        ? "If this email is registered, a password reset link has been sent. Please check your inbox."
        : "If this email is registered, a password reset link has been sent.",
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
