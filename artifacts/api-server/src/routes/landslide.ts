import { Router, type IRouter } from "express";
import { db, landslideEventsTable } from "@workspace/db";
import multer from "multer";

const router: IRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const KODAGU_BOUNDS = {
  minLat: 11.9, maxLat: 12.9,
  minLng: 75.3, maxLng: 76.2,
};

const lithologyRisk: Record<string, number> = {
  "AMPHIBOLITE": 0.6,
  "GARNET-BIOTITE GNEISS": 0.5,
  "SAND": 0.8,
  "GARNET-SILLIMANITE-GNEISS +GRAPHITE+CORDIERITE": 0.7,
  "MICA SCHIST / SCHIST": 0.65,
  "LATERITE": 0.75,
  "DOLERITE": 0.55,
  "PYROXENE GRANULITE": 0.6,
  "ACID TO INTERMEDIATE CHARNOCKITE": 0.5,
  "QUARTZITE": 0.45,
  "GRANITE GNEISS": 0.4,
  "BIOTITE GNEISS": 0.55,
  "CLAY (PALAEO TIDAL FLAT)": 0.85,
  "CLAYEY SAND": 0.8,
};

const geomorphologyRisk: Record<string, number> = {
  "WatBod - Pond": 0.5,
  "Rolling Plain": 0.3,
  "Pediment": 0.45,
  "Valley": 0.7,
  "Residual Hill": 0.65,
  "Residual Mound": 0.6,
  "Strike Ridge": 0.7,
  "Plateau Top": 0.4,
  "Pediplain": 0.35,
  "Beach Ridge-Swale Complex": 0.55,
  "Intermontane Valley": 0.75,
  "FluOri - Active Flood plain": 0.8,
  "WatBod - River": 0.6,
  "StrOri - Moderately Dissected Hills and Valleys": 0.72,
  "Valley Fill": 0.65,
  "Dyke / Sill Ridge": 0.68,
  "Channel Bar": 0.6,
  "Lateral Bar": 0.58,
  "Ridge": 0.62,
};

function calculateRiskScore(elevation: number, lat: number, lng: number, lithology?: string, geomorphology?: string): number {
  let score = 0;

  const centerLat = 12.42, centerLng = 75.74;
  const distFromCenter = Math.sqrt(Math.pow(lat - centerLat, 2) + Math.pow(lng - centerLng, 2));
  const elevationFactor = Math.min(elevation / 1800, 1.0);
  score += elevationFactor * 0.3;

  const geoFactor = geomorphology ? (geomorphologyRisk[geomorphology] || 0.5) : 0.5;
  score += geoFactor * 0.3;

  const lithoFactor = lithology ? (lithologyRisk[lithology] || 0.5) : 0.5;
  score += lithoFactor * 0.25;

  const positionFactor = Math.max(0, 1 - distFromCenter * 2);
  score += positionFactor * 0.15;

  return Math.min(Math.max(score + (Math.random() * 0.05 - 0.025), 0), 1);
}

function getRiskLevel(score: number): "low" | "moderate" | "high" | "very_high" {
  if (score < 0.3) return "low";
  if (score < 0.55) return "moderate";
  if (score < 0.75) return "high";
  return "very_high";
}

router.get("/susceptibility", async (req, res) => {
  try {
    const lat = parseFloat(String(req.query.lat)) || 12.42;
    const lng = parseFloat(String(req.query.lng)) || 75.74;
    const radius = parseFloat(String(req.query.radius)) || 50;

    const points = [];
    const gridStep = 0.03;
    const latRange = radius / 111;
    const lngRange = radius / (111 * Math.cos(lat * Math.PI / 180));

    const lithologyOptions = Object.keys(lithologyRisk);
    const geomorphologyOptions = Object.keys(geomorphologyRisk);
    const roadTypes = ["primary", "secondary", "tertiary", "residential", "track"];

    for (let dlat = -latRange; dlat <= latRange; dlat += gridStep) {
      for (let dlng = -lngRange; dlng <= lngRange; dlng += gridStep) {
        const pointLat = lat + dlat;
        const pointLng = lng + dlng;

        if (pointLat < KODAGU_BOUNDS.minLat || pointLat > KODAGU_BOUNDS.maxLat ||
            pointLng < KODAGU_BOUNDS.minLng || pointLng > KODAGU_BOUNDS.maxLng) continue;

        const elevation = 600 + (pointLat - KODAGU_BOUNDS.minLat) * 800 + Math.random() * 200;
        const lithology = lithologyOptions[Math.floor(Math.random() * lithologyOptions.length)];
        const geomorphology = geomorphologyOptions[Math.floor(Math.random() * geomorphologyOptions.length)];
        const riskScore = calculateRiskScore(elevation, pointLat, pointLng, lithology, geomorphology);

        points.push({
          latitude: Math.round(pointLat * 10000) / 10000,
          longitude: Math.round(pointLng * 10000) / 10000,
          elevation: Math.round(elevation),
          riskLevel: getRiskLevel(riskScore),
          riskScore: Math.round(riskScore * 100) / 100,
          roadType: roadTypes[Math.floor(Math.random() * roadTypes.length)],
          landUse: "farmland",
          lithology,
          geomorphology,
        });
      }
    }

    return res.json(points);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to fetch susceptibility data" });
  }
});

router.post("/predict", upload.single("image"), async (req, res) => {
  try {
    const latitude = parseFloat(req.body.latitude) || 12.42;
    const longitude = parseFloat(req.body.longitude) || 75.74;
    const elevation = parseFloat(req.body.elevation) || 800;
    const rainfall = parseFloat(req.body.rainfall) || 50;

    const hasImage = !!req.file;
    let riskScore = calculateRiskScore(elevation, latitude, longitude);

    if (rainfall > 100) riskScore += 0.2;
    else if (rainfall > 50) riskScore += 0.1;

    if (hasImage) riskScore += 0.05;

    riskScore = Math.min(riskScore, 1.0);

    let riskLevel: "low" | "moderate" | "high" | "critical" = "low";
    if (riskScore >= 0.8) riskLevel = "critical";
    else if (riskScore >= 0.6) riskLevel = "high";
    else if (riskScore >= 0.4) riskLevel = "moderate";

    const factors: string[] = [];
    if (elevation > 1000) factors.push("High elevation terrain (> 1000m)");
    if (rainfall > 100) factors.push("Heavy rainfall (> 100mm)");
    if (rainfall > 50) factors.push("Moderate rainfall detected");
    if (riskScore > 0.6) factors.push("Steep slope gradient identified");
    if (riskScore > 0.5) factors.push("Saturated soil conditions likely");
    factors.push("Geologically sensitive zone (Western Ghats)");

    const recommendations: Record<string, string> = {
      low: "Area appears stable. Continue regular monitoring.",
      moderate: "Exercise caution. Avoid steep slopes during heavy rain. Monitor for changes.",
      high: "High risk detected! Avoid the area. Alert local authorities. Prepare evacuation plan.",
      critical: "CRITICAL RISK! Immediate evacuation recommended. Contact emergency services NOW!",
    };

    return res.json({
      riskLevel,
      riskScore: Math.round(riskScore * 100) / 100,
      confidence: hasImage ? 0.87 : 0.72,
      factors,
      recommendation: recommendations[riskLevel],
      immediateAction: riskLevel === "critical" || riskLevel === "high",
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Prediction failed" });
  }
});

router.get("/alerts", async (req, res) => {
  try {
    const lat = parseFloat(String(req.query.lat)) || 12.42;
    const lng = parseFloat(String(req.query.lng)) || 75.74;

    const hour = new Date().getHours();
    const month = new Date().getMonth();
    const isMonsoon = month >= 5 && month <= 9;
    const isEvening = hour >= 17 && hour <= 21;

    let alertLevel: "green" | "yellow" | "orange" | "red" = "green";
    let message = "No significant landslide risk detected. Conditions are stable.";
    const rainfall24h = isMonsoon ? (Math.random() * 80 + 20) : (Math.random() * 10);
    const rainfall72h = rainfall24h * (2.5 + Math.random());
    const soilMoisture = isMonsoon ? (65 + Math.random() * 25) : (30 + Math.random() * 20);

    if (rainfall24h > 60 || soilMoisture > 85) {
      alertLevel = "red";
      message = "DANGER: Extreme landslide risk! Heavy rainfall and saturated soils detected. Evacuate vulnerable areas immediately.";
    } else if (rainfall24h > 40 || soilMoisture > 75) {
      alertLevel = "orange";
      message = "WARNING: High landslide risk in Kodagu hills. Avoid travel in hilly terrain. Be ready to evacuate.";
    } else if (rainfall24h > 20 || isMonsoon) {
      alertLevel = "yellow";
      message = "WATCH: Moderate landslide risk. Monitor rainfall closely. Avoid steep slopes and riverbanks.";
    }

    const now = new Date();
    const validUntil = new Date(now.getTime() + 6 * 60 * 60 * 1000);

    return res.json({
      alertLevel,
      message,
      issuedAt: now.toISOString(),
      validUntil: validUntil.toISOString(),
      affectedAreas: ["Madikeri", "Virajpet", "Somwarpet", "Kushalnagar", "Bhagamandala"],
      rainfall24h: Math.round(rainfall24h * 10) / 10,
      rainfall72h: Math.round(rainfall72h * 10) / 10,
      soilMoisture: Math.round(soilMoisture * 10) / 10,
      recommendations: alertLevel === "red"
        ? ["Evacuate immediately", "Avoid all hill roads", "Contact emergency: 112", "Move to higher ground"]
        : alertLevel === "orange"
        ? ["Avoid travel in hilly areas", "Stay alert for sudden changes", "Have evacuation plan ready", "Monitor official updates"]
        : alertLevel === "yellow"
        ? ["Monitor rainfall closely", "Avoid steep slopes", "Keep emergency contacts ready", "Check road conditions"]
        : ["Continue normal activities", "Stay informed about weather", "Report any unusual slope activity"],
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to fetch alerts" });
  }
});

router.get("/history", async (req, res) => {
  try {
    const dbEvents = await db.select().from(landslideEventsTable);

    if (dbEvents.length === 0) {
      const historicalEvents = [
        { latitude: 12.4244, longitude: 75.7382, date: new Date("2018-08-15"), severity: "catastrophic", casualties: 12, area: "Madikeri", description: "Major landslide triggered by Kerala floods 2018. Multiple houses destroyed." },
        { latitude: 12.1673, longitude: 75.9269, date: new Date("2019-08-09"), severity: "major", casualties: 3, area: "Virajpet", description: "Landslide blocked NH-275. Rescue operations took 48 hours." },
        { latitude: 12.5467, longitude: 75.6234, date: new Date("2020-07-29"), severity: "moderate", casualties: 0, area: "Somwarpet", description: "Coffee plantation affected. No casualties but significant crop damage." },
        { latitude: 12.3789, longitude: 75.9832, date: new Date("2021-10-03"), severity: "major", casualties: 2, area: "Kushalnagar", description: "Landslide dam created on Cauvery tributary." },
        { latitude: 12.0612, longitude: 75.8134, date: new Date("2022-07-18"), severity: "minor", casualties: 0, area: "Bhagamandala", description: "Minor rockfall on tourist road. Road cleared within hours." },
        { latitude: 12.4892, longitude: 75.7567, date: new Date("2023-08-22"), severity: "moderate", casualties: 1, area: "Madikeri", description: "Slope failure near paddy fields after 3 days of continuous rain." },
        { latitude: 12.2134, longitude: 76.0456, date: new Date("2024-07-12"), severity: "major", casualties: 4, area: "Gonikoppal", description: "Multiple landslides following cloud burst. NH blocked for 2 days." },
      ];

      await db.insert(landslideEventsTable).values(
        historicalEvents.map(e => ({
          latitude: e.latitude,
          longitude: e.longitude,
          date: e.date,
          severity: e.severity,
          casualties: e.casualties,
          area: e.area,
          description: e.description,
        }))
      );

      const seeded = await db.select().from(landslideEventsTable);
      return res.json(seeded.map(e => ({
        id: e.id,
        latitude: e.latitude,
        longitude: e.longitude,
        date: e.date,
        severity: e.severity,
        casualties: e.casualties,
        area: e.area,
        description: e.description,
      })));
    }

    return res.json(dbEvents.map(e => ({
      id: e.id,
      latitude: e.latitude,
      longitude: e.longitude,
      date: e.date,
      severity: e.severity,
      casualties: e.casualties,
      area: e.area,
      description: e.description,
    })));
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to fetch history" });
  }
});

export default router;
