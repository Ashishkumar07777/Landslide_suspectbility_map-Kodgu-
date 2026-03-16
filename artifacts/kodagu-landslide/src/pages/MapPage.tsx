import { useState, useEffect, useCallback } from "react";
import { MapContainer, TileLayer, Marker, Popup, ZoomControl, Polygon, useMap } from "react-leaflet";
import L from "leaflet";
import { useGetLandslideSusceptibility } from "@workspace/api-client-react";
import { Navigation, RefreshCw, Radio } from "lucide-react";
import { cn, getRiskHexColor } from "@/lib/utils";

// ── Risk config ────────────────────────────────────────────────
const RISK_LEVELS = [
  { id: "all",       label: "All",      color: "#94a3b8" },
  { id: "low",       label: "Low",      color: "#22c55e" },
  { id: "moderate",  label: "Moderate", color: "#eab308" },
  { id: "high",      label: "High",     color: "#f97316" },
  { id: "very_high", label: "Critical", color: "#ef4444" },
];

// Approximate Kodagu district boundary polygon (lat, lng pairs clockwise)
const KODAGU_BOUNDARY: [number, number][] = [
  [12.64, 75.80],  // North - Somwarpet
  [12.68, 75.92],  // North
  [12.60, 76.05],  // Northeast
  [12.52, 76.12],  // Northeast
  [12.42, 76.10],  // East
  [12.30, 76.08],  // East
  [12.18, 76.05],  // East - Virajpet
  [12.08, 75.98],  // Southeast
  [11.98, 75.92],  // South
  [11.93, 75.82],  // South tip
  [11.96, 75.68],  // Southwest
  [12.02, 75.58],  // West
  [12.15, 75.52],  // West
  [12.28, 75.52],  // West
  [12.40, 75.56],  // Northwest
  [12.52, 75.60],  // Northwest - Somwarpet
  [12.64, 75.80],  // back to north
];

const DOT_CONFIG: Record<string, { size: number; pulse: boolean; rings: number }> = {
  low:       { size: 8,  pulse: false, rings: 0 },
  moderate:  { size: 10, pulse: false, rings: 0 },
  high:      { size: 12, pulse: true,  rings: 2 },
  very_high: { size: 14, pulse: true,  rings: 3 },
};

// ── Build a DivIcon for each risk level ────────────────────────
function buildDotIcon(riskLevel: string): L.DivIcon {
  const color = getRiskHexColor(riskLevel);
  const cfg = DOT_CONFIG[riskLevel] ?? DOT_CONFIG.moderate;
  const size = cfg.size;
  const half = size / 2;

  const rings = cfg.pulse
    ? Array.from({ length: cfg.rings }, (_, i) =>
        `<div class="risk-dot-ring risk-dot-ring-${i + 1}" style="width:${size}px;height:${size}px;border:2px solid ${color};top:${half}px;left:${half}px;transform:translate(-50%,-50%)"></div>`
      ).join("")
    : "";

  const html = `
    <div class="risk-dot-wrapper" style="width:${size * 3}px;height:${size * 3}px;transform:translate(-${size * 1.5}px,-${size * 1.5}px)">
      ${rings}
      <div class="risk-dot-core" style="width:${size}px;height:${size}px;background:${color}"></div>
    </div>`;

  return L.divIcon({
    html,
    className: "",
    iconSize: [size * 3, size * 3],
    iconAnchor: [size * 1.5, size * 1.5],
    popupAnchor: [0, -(size * 1.5)],
  });
}

// Pre-build icons (cached per risk level)
const ICONS: Record<string, L.DivIcon> = {
  low:       buildDotIcon("low"),
  moderate:  buildDotIcon("moderate"),
  high:      buildDotIcon("high"),
  very_high: buildDotIcon("very_high"),
};

// ── Point-in-polygon (ray casting) ────────────────────────────
function pointInPolygon(lat: number, lng: number, polygon: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [yi, xi] = polygon[i];
    const [yj, xj] = polygon[j];
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// ── Re-center helper ──────────────────────────────────────────
function MapCenter({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => { map.setView(center, map.getZoom()); }, []);
  return null;
}

// ── Main component ────────────────────────────────────────────
export default function MapPage() {
  const [filterRisk, setFilterRisk] = useState<string>("all");
  const [refreshKey, setRefreshKey] = useState(0);
  const [secondsAgo, setSecondsAgo] = useState(0);
  const center: [number, number] = [12.30, 75.74];

  const { data: points, isLoading, refetch } = useGetLandslideSusceptibility({
    lat: center[0],
    lng: center[1],
    radius: 50,
  });

  // Live seconds counter since last load
  useEffect(() => {
    setSecondsAgo(0);
    const t = setInterval(() => setSecondsAgo((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [refreshKey]);

  // Auto-refresh every 120 seconds
  useEffect(() => {
    const t = setInterval(() => {
      refetch?.();
      setRefreshKey((k) => k + 1);
    }, 120_000);
    return () => clearInterval(t);
  }, []);

  const handleManualRefresh = useCallback(() => {
    refetch?.();
    setRefreshKey((k) => k + 1);
  }, [refetch]);

  const filteredPoints = (points ?? []).filter(
    (p) =>
      pointInPolygon(p.latitude, p.longitude, KODAGU_BOUNDARY) &&
      (filterRisk === "all" || p.riskLevel === filterRisk)
  );

  const boundaryPoints = (points ?? []).filter((p) =>
    pointInPolygon(p.latitude, p.longitude, KODAGU_BOUNDARY)
  );
  const counts = {
    all:       boundaryPoints.length,
    low:       boundaryPoints.filter((p) => p.riskLevel === "low").length,
    moderate:  boundaryPoints.filter((p) => p.riskLevel === "moderate").length,
    high:      boundaryPoints.filter((p) => p.riskLevel === "high").length,
    very_high: boundaryPoints.filter((p) => p.riskLevel === "very_high").length,
  };

  const liveLabel = secondsAgo < 5 ? "Just updated" : secondsAgo < 60 ? `${secondsAgo}s ago` : `${Math.floor(secondsAgo / 60)}m ago`;

  return (
    <div className="flex flex-col gap-3 h-[calc(100vh-9rem)]">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="text-2xl font-display font-bold text-white flex items-center gap-2">
            Susceptibility Map
            <span className="flex items-center gap-1.5 text-xs font-normal text-green-400 bg-green-400/10 border border-green-400/20 px-2 py-0.5 rounded-full">
              <Radio className="w-3 h-3 animate-pulse" /> LIVE
            </span>
          </h1>
          <p className="text-sm text-muted-foreground">Kodagu district · Karnataka, India</p>
        </div>

        <div className="flex items-center gap-3 text-sm">
          <span className="text-xs text-muted-foreground">{liveLabel}</span>
          <button onClick={handleManualRefresh} title="Refresh data"
            className="p-2 rounded-xl bg-white/5 border border-white/10 text-muted-foreground hover:text-white hover:bg-white/10 transition-all">
            <RefreshCw className={cn("w-4 h-4", isLoading && "animate-spin")} />
          </button>
          <div className="px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-muted-foreground">
            <span className="text-white font-bold">{isLoading ? "…" : filteredPoints.length}</span> points
          </div>
          <div className="px-3 py-1.5 rounded-full bg-red-500/10 border border-red-500/20 text-muted-foreground">
            <span className="text-red-400 font-bold">{isLoading ? "…" : counts.very_high + counts.high}</span> high-risk
          </div>
        </div>
      </div>

      {/* ── Filter chips with counts ── */}
      <div className="flex items-center gap-2 flex-wrap shrink-0">
        {RISK_LEVELS.map((level) => (
          <button
            key={level.id}
            onClick={() => setFilterRisk(level.id)}
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium border transition-all",
              filterRisk === level.id ? "text-white shadow-md" : "bg-transparent text-muted-foreground border-white/10 hover:border-white/20 hover:text-white"
            )}
            style={filterRisk === level.id ? { background: level.color + "25", borderColor: level.color + "60", color: level.color } : {}}
          >
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: level.color }} />
            {level.label}
            {!isLoading && (
              <span className="text-[10px] opacity-70 font-normal">
                {counts[level.id as keyof typeof counts] ?? ""}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ── Map ── */}
      <div className="relative flex-1 rounded-2xl overflow-hidden border border-white/10 shadow-2xl">
        {isLoading && (
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-[999] flex flex-col items-center justify-center">
            <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-primary font-medium text-sm tracking-widest uppercase">Loading Live Data…</p>
          </div>
        )}

        <MapContainer center={center} zoom={10} zoomControl={false} className="w-full h-full">
          <MapCenter center={center} />

          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
          />
          <ZoomControl position="bottomright" />

          {/* Kodagu district boundary outline */}
          <Polygon
            positions={KODAGU_BOUNDARY}
            pathOptions={{ color: "#10b981", weight: 2.5, fillOpacity: 0.05, dashArray: "8 5", lineJoin: "round" }}
          />

          {/* Risk dots */}
          {filteredPoints.map((point, idx) => {
            const icon = ICONS[point.riskLevel] ?? ICONS.moderate;
            const color = getRiskHexColor(point.riskLevel);
            const scorePercent = Math.round((point.riskScore ?? 0) * 100);

            return (
              <Marker
                key={`${point.latitude}-${point.longitude}-${idx}`}
                position={[point.latitude, point.longitude]}
                icon={icon}
              >
                <Popup minWidth={200}>
                  <div className="text-xs" style={{ fontFamily: "sans-serif" }}>
                    {/* Area + risk badge */}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                      <span style={{ fontWeight: 700, fontSize: 13, color: "#111" }}>
                        {(point as any).area ?? "Kodagu"}
                      </span>
                      <span style={{
                        background: color + "22",
                        color,
                        border: `1px solid ${color}44`,
                        borderRadius: 6,
                        padding: "2px 8px",
                        fontWeight: 700,
                        fontSize: 10,
                        textTransform: "uppercase",
                        letterSpacing: "0.05em",
                      }}>
                        {point.riskLevel.replace("_", " ")}
                      </span>
                    </div>

                    {/* Risk score bar */}
                    <div style={{ marginBottom: 10 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3, color: "#666", fontSize: 10 }}>
                        <span>Risk Score</span><span style={{ fontWeight: 700, color }}>{scorePercent}%</span>
                      </div>
                      <div style={{ background: "#e5e7eb", borderRadius: 4, height: 6, overflow: "hidden" }}>
                        <div style={{ width: `${scorePercent}%`, background: color, height: "100%", borderRadius: 4, transition: "width 0.4s" }} />
                      </div>
                    </div>

                    {/* Detail table */}
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
                      <tbody>
                        {[
                          ["Elevation",     `${point.elevation} m`],
                          ["Land Use",      point.landUse || "N/A"],
                          ["Geomorphology", (point.geomorphology || "N/A").substring(0, 28)],
                        ].map(([k, v]) => (
                          <tr key={k}>
                            <td style={{ color: "#9ca3af", paddingRight: 8, paddingBottom: 3, whiteSpace: "nowrap" }}>{k}</td>
                            <td style={{ fontWeight: 600, color: "#374151", paddingBottom: 3 }}>{v}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {/* Coords footer */}
                    <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid #e5e7eb", color: "#9ca3af", fontSize: 10, display: "flex", gap: 4, alignItems: "center" }}>
                      <span>📍</span>
                      <span>{point.latitude.toFixed(4)}°N, {point.longitude.toFixed(4)}°E</span>
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>

        {/* Legend */}
        <div className="absolute bottom-4 left-4 z-[500] bg-white/95 backdrop-blur rounded-xl shadow-xl p-3 text-xs border border-gray-200">
          <p className="font-bold text-gray-600 mb-2 uppercase tracking-wider text-[10px]">Risk Level</p>
          <div className="flex flex-col gap-2">
            {[
              { label: "Low",      color: "#22c55e", pulse: false },
              { label: "Moderate", color: "#eab308", pulse: false },
              { label: "High",     color: "#f97316", pulse: true  },
              { label: "Critical", color: "#ef4444", pulse: true  },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-2">
                <div className="relative flex items-center justify-center w-4 h-4">
                  {item.pulse && (
                    <div className="absolute w-4 h-4 rounded-full opacity-40 animate-ping" style={{ background: item.color }} />
                  )}
                  <div className="w-3 h-3 rounded-full border border-white/80 shadow-sm relative z-10" style={{ background: item.color }} />
                </div>
                <span className="text-gray-600 font-medium">{item.label}</span>
                {item.pulse && <span className="text-[9px] text-gray-400 ml-auto">●  pulse</span>}
              </div>
            ))}
          </div>
          <div className="mt-2 pt-2 border-t border-gray-200 flex items-center gap-1.5 text-gray-400">
            <span className="w-3 h-3 rounded border-2 shrink-0" style={{ borderColor: "#10b981", background: "#10b98108", borderStyle: "dashed" }} />
            <span>Kodagu district</span>
          </div>
        </div>

        {/* Live status top-right */}
        <div className="absolute top-3 right-3 z-[500] flex items-center gap-2 bg-black/70 backdrop-blur-sm text-xs text-white px-3 py-1.5 rounded-full border border-white/10">
          <Navigation className="w-3 h-3 text-primary" />
          <span className="text-primary font-medium">Kodagu, Karnataka</span>
          <span className="text-white/40">·</span>
          <span className="text-white/60">{filteredPoints.length} stations</span>
        </div>
      </div>
    </div>
  );
}
