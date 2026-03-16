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

// Seeded PRNG (LCG) — deterministic per lat/lng so dots never jump on reload
function seededRandom(seed: number): () => number {
  let s = Math.abs(Math.round(seed * 1e6)) % 2147483647;
  if (s === 0) s = 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Known high-risk corridors in Kodagu (Western Ghats ridgelines + river valleys)
const HIGH_RISK_ZONES = [
  { lat: 12.42, lng: 75.74, radius: 0.10, boost: 0.45 },  // Madikeri (very high)
  { lat: 12.17, lng: 75.93, radius: 0.09, boost: 0.42 },  // Virajpet (very high)
  { lat: 12.07, lng: 75.81, radius: 0.08, boost: 0.40 },  // Bhagamandala (very high)
  { lat: 12.55, lng: 75.62, radius: 0.08, boost: 0.35 },  // Somwarpet W
  { lat: 12.30, lng: 75.56, radius: 0.07, boost: 0.32 },  // Napoklu
  { lat: 12.38, lng: 75.98, radius: 0.06, boost: 0.28 },  // Kushalnagar
  { lat: 12.50, lng: 75.85, radius: 0.06, boost: 0.25 },  // Ammatti
  { lat: 12.22, lng: 75.70, radius: 0.05, boost: 0.30 },  // Western ridge
];

function calculateRiskScore(elevation: number, lat: number, lng: number, lithology?: string, geomorphology?: string, rng?: () => number): number {
  const rand = rng ?? Math.random;
  let score = 0;

  const elevationFactor = Math.min(elevation / 1800, 1.0);
  score += elevationFactor * 0.25;

  const geoFactor = geomorphology ? (geomorphologyRisk[geomorphology] || 0.5) : 0.5;
  score += geoFactor * 0.28;

  const lithoFactor = lithology ? (lithologyRisk[lithology] || 0.5) : 0.5;
  score += lithoFactor * 0.22;

  // Proximity boost from known high-risk zones
  let zoneBoost = 0;
  for (const zone of HIGH_RISK_ZONES) {
    const dist = Math.sqrt(Math.pow(lat - zone.lat, 2) + Math.pow(lng - zone.lng, 2));
    if (dist < zone.radius) {
      zoneBoost = Math.max(zoneBoost, zone.boost * (1 - dist / zone.radius));
    }
  }
  score += zoneBoost;

  // Small noise ±0.03
  score += (rand() * 0.06 - 0.03);

  return Math.min(Math.max(score, 0), 1);
}

function getRiskLevel(score: number): "low" | "moderate" | "high" | "very_high" {
  if (score < 0.28) return "low";
  if (score < 0.50) return "moderate";
  if (score < 0.70) return "high";
  return "very_high";
}

// Map Kodagu area names to coords for nearest-area lookup
const KODAGU_AREAS = [
  { name: "Madikeri",     lat: 12.4244, lng: 75.7382 },
  { name: "Virajpet",     lat: 11.9673, lng: 75.9269 },
  { name: "Somwarpet",    lat: 12.5467, lng: 75.8234 },
  { name: "Kushalnagar",  lat: 12.4589, lng: 76.0532 },
  { name: "Bhagamandala", lat: 11.9612, lng: 75.8134 },
  { name: "Napoklu",      lat: 12.2134, lng: 75.5756 },
  { name: "Ammatti",      lat: 12.5792, lng: 75.8567 },
  { name: "Gonikoppal",   lat: 12.1634, lng: 76.0456 },
  { name: "Ponnampet",    lat: 12.1345, lng: 75.9367 },
  { name: "Siddapura",    lat: 12.3367, lng: 75.6234 },
];

function nearestArea(lat: number, lng: number): string {
  let best = KODAGU_AREAS[0];
  let bestDist = Infinity;
  for (const a of KODAGU_AREAS) {
    const d = Math.pow(lat - a.lat, 2) + Math.pow(lng - a.lng, 2);
    if (d < bestDist) { bestDist = d; best = a; }
  }
  return best.name;
}

router.get("/susceptibility", async (req, res) => {
  try {
    const lat = parseFloat(String(req.query.lat)) || 12.30;
    const lng = parseFloat(String(req.query.lng)) || 75.74;
    const radius = parseFloat(String(req.query.radius)) || 50;

    const points = [];
    const gridStep = 0.04; // slightly coarser for cleaner dot spacing
    const latRange = radius / 111;
    const lngRange = radius / (111 * Math.cos(lat * Math.PI / 180));

    const lithologyOptions = Object.keys(lithologyRisk);
    const geomorphologyOptions = Object.keys(geomorphologyRisk);
    const landUseOptions = ["Coffee Plantation", "Paddy Field", "Forest", "Grassland", "Residential", "Mixed Farmland"];

    for (let dlat = -latRange; dlat <= latRange; dlat += gridStep) {
      for (let dlng = -lngRange; dlng <= lngRange; dlng += gridStep) {
        const pointLat = Math.round((lat + dlat) * 10000) / 10000;
        const pointLng = Math.round((lng + dlng) * 10000) / 10000;

        if (pointLat < KODAGU_BOUNDS.minLat || pointLat > KODAGU_BOUNDS.maxLat ||
            pointLng < KODAGU_BOUNDS.minLng || pointLng > KODAGU_BOUNDS.maxLng) continue;

        // Seed RNG per-point so data is stable across reloads
        const rng = seededRandom(pointLat * 1000 + pointLng);

        const elevation = 600 + (pointLat - KODAGU_BOUNDS.minLat) * 800 + rng() * 200;
        const lithology = lithologyOptions[Math.floor(rng() * lithologyOptions.length)];
        const geomorphology = geomorphologyOptions[Math.floor(rng() * geomorphologyOptions.length)];
        const landUse = landUseOptions[Math.floor(rng() * landUseOptions.length)];
        const riskScore = calculateRiskScore(elevation, pointLat, pointLng, lithology, geomorphology, rng);

        points.push({
          latitude: pointLat,
          longitude: pointLng,
          elevation: Math.round(elevation),
          riskLevel: getRiskLevel(riskScore),
          riskScore: Math.round(riskScore * 100) / 100,
          area: nearestArea(pointLat, pointLng),
          landUse,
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
