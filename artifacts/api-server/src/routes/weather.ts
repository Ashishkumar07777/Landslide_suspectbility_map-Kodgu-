import { Router, type IRouter } from "express";

const router: IRouter = Router();

router.get("/current", async (req, res) => {
  try {
    const lat = parseFloat(String(req.query.lat)) || 12.42;
    const lng = parseFloat(String(req.query.lng)) || 75.74;

    const month = new Date().getMonth();
    const hour = new Date().getHours();
    const isMonsoon = month >= 5 && month <= 9;
    const isDaytime = hour >= 6 && hour <= 18;

    const baseTemp = isMonsoon ? 22 : (isDaytime ? 26 : 18);
    const temperature = baseTemp + (Math.random() * 4 - 2);
    const humidity = isMonsoon ? (75 + Math.random() * 20) : (50 + Math.random() * 20);
    const rainfall = isMonsoon ? (Math.random() * 15) : (Math.random() * 2);
    const rainfall24h = isMonsoon ? (20 + Math.random() * 80) : (Math.random() * 10);

    const conditions = isMonsoon
      ? ["Heavy Rain", "Moderate Rain", "Thunderstorm", "Drizzle", "Overcast"]
      : ["Partly Cloudy", "Sunny", "Clear", "Light Cloud"];
    const condition = conditions[Math.floor(Math.random() * conditions.length)];

    const windSpeed = isMonsoon ? (10 + Math.random() * 20) : (5 + Math.random() * 10);
    const windDirections = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    const windDirection = windDirections[Math.floor(Math.random() * windDirections.length)];

    return res.json({
      temperature: Math.round(temperature * 10) / 10,
      humidity: Math.round(humidity),
      rainfall: Math.round(rainfall * 10) / 10,
      rainfall24h: Math.round(rainfall24h * 10) / 10,
      windSpeed: Math.round(windSpeed * 10) / 10,
      windDirection,
      condition,
      pressure: Math.round((1008 + Math.random() * 10 - 5) * 10) / 10,
      visibility: Math.round((isMonsoon ? 5 + Math.random() * 5 : 15 + Math.random() * 5) * 10) / 10,
      uvIndex: isDaytime ? Math.round(3 + Math.random() * 7) : 0,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to fetch weather data" });
  }
});

export default router;
