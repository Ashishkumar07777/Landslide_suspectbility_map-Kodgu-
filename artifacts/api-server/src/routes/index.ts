import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth.js";
import otpRouter from "./otp.js";
import landslideRouter from "./landslide.js";
import weatherRouter from "./weather.js";
import alertsRouter from "./alerts.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/auth", otpRouter);
router.use("/landslide", landslideRouter);
router.use("/weather", weatherRouter);
router.use("/alerts", alertsRouter);

export default router;
