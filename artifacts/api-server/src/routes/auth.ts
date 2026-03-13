import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import crypto from "crypto";

const router: IRouter = Router();

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "kodagu_salt_2024").digest("hex");
}

router.post("/register", async (req, res) => {
  try {
    const { name, email, password, phone, location } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email, and password are required" });
    }
    const existing = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
    if (existing.length > 0) {
      return res.status(400).json({ error: "User already exists with this email" });
    }
    const passwordHash = hashPassword(password);
    const [user] = await db.insert(usersTable).values({
      name,
      email,
      passwordHash,
      phone: phone || null,
      location: location || null,
    }).returning();
    (req as any).session = (req as any).session || {};
    (req as any).session.userId = user.id;
    res.cookie("userId", String(user.id), { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.cookie("userName", user.name, { httpOnly: false, maxAge: 7 * 24 * 60 * 60 * 1000 });
    return res.status(201).json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        location: user.location,
        createdAt: user.createdAt,
      },
      message: "Registration successful",
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }
    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    const passwordHash = hashPassword(password);
    if (user.passwordHash !== passwordHash) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    res.cookie("userId", String(user.id), { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.cookie("userName", user.name, { httpOnly: false, maxAge: 7 * 24 * 60 * 60 * 1000 });
    return res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        location: user.location,
        createdAt: user.createdAt,
      },
      message: "Login successful",
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/logout", (_req, res) => {
  res.clearCookie("userId");
  res.clearCookie("userName");
  return res.json({ message: "Logged out successfully" });
});

router.get("/me", async (req, res) => {
  try {
    const userId = req.cookies?.userId;
    if (!userId) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, parseInt(userId))).limit(1);
    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }
    return res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      location: user.location,
      createdAt: user.createdAt,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
