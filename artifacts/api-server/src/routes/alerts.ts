import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { isNotNull } from "drizzle-orm";
import { sendSMSAlert } from "../services/notifications.js";

const router: IRouter = Router();

function isOfficial(req: any): boolean {
  const userId = req.cookies?.userId;
  const userRole = req.cookies?.userRole;
  return !!(userId && (userRole === "official" || userRole === "admin"));
}

router.post("/sms-blast", async (req, res) => {
  try {
    if (!isOfficial(req)) {
      return res.status(403).json({ error: "Only authorised officials can send SMS alerts." });
    }

    const { message, riskLevel } = req.body;

    if (!message || message.trim().length < 10) {
      return res.status(400).json({ error: "Alert message must be at least 10 characters." });
    }
    if (!riskLevel || !["low", "moderate", "high", "critical"].includes(riskLevel)) {
      return res.status(400).json({ error: "Valid riskLevel is required: low, moderate, high, or critical." });
    }

    const usersWithPhone = await db
      .select({ phone: usersTable.phone })
      .from(usersTable)
      .where(isNotNull(usersTable.phone));

    const phones = usersWithPhone.map((u) => u.phone!).filter(Boolean);

    if (phones.length === 0) {
      return res.status(200).json({ message: "No registered users with phone numbers found.", sent: 0, failed: 0 });
    }

    const result = await sendSMSAlert(phones, message.trim(), riskLevel);

    return res.json({
      message: result.devMode
        ? `[DEV MODE] Alert simulated for ${result.sent} registered citizens. Configure Twilio to send real SMS.`
        : `SMS alert sent to ${result.sent} citizens. ${result.failed > 0 ? `${result.failed} failed.` : ""}`,
      sent: result.sent,
      failed: result.failed,
      devMode: result.devMode,
      totalRecipients: phones.length,
    });
  } catch (err) {
    console.error("sms-blast error:", err);
    return res.status(500).json({ error: "Failed to send SMS alert. Please try again." });
  }
});

router.get("/recipients-count", async (req, res) => {
  try {
    if (!isOfficial(req)) {
      return res.status(403).json({ error: "Unauthorised" });
    }
    const users = await db.select({ phone: usersTable.phone }).from(usersTable).where(isNotNull(usersTable.phone));
    return res.json({ count: users.length });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch count" });
  }
});

export default router;
