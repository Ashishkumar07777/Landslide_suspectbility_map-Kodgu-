import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth.js";
import landslideRouter from "./landslide.js";
import weatherRouter from "./weather.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/landslide", landslideRouter);
router.use("/weather", weatherRouter);

export default router;
