import { useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, ZoomControl, Rectangle } from "react-leaflet";
import { useGetLandslideSusceptibility } from "@workspace/api-client-react";
import { Navigation } from "lucide-react";
import { cn, getRiskHexColor } from "@/lib/utils";

const RISK_LEVELS = [
  { id: "all",      label: "All",      color: "#94a3b8" },
  { id: "low",      label: "Low",      color: "#22c55e" },
  { id: "moderate", label: "Moderate", color: "#eab308" },
  { id: "high",     label: "High",     color: "#f97316" },
  { id: "very_high",label: "Critical", color: "#ef4444" },
];

const KODAGU_BOUNDS: [[number, number], [number, number]] = [
  [11.93, 75.52],
  [12.68, 76.12],
];

export default function MapPage() {
  const [filterRisk, setFilterRisk] = useState<string>("all");
  const center: [number, number] = [12.30, 75.74];

  const { data: points, isLoading } = useGetLandslideSusceptibility({
    lat: center[0],
    lng: center[1],
    radius: 50,
  });

  const filteredPoints =
    points?.filter((p) => filterRisk === "all" || p.riskLevel === filterRisk) ?? [];

  const highCount = points?.filter((p) => ["high", "very_high"].includes(p.riskLevel)).length ?? 0;

  return (
    <div className="flex flex-col gap-4 h-[calc(100vh-9rem)]">

      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="text-2xl font-display font-bold text-white">Susceptibility Map</h1>
          <p className="text-sm text-muted-foreground">Kodagu district · Karnataka, India</p>
        </div>

        {/* Stats chips */}
        <div className="flex items-center gap-3 text-sm">
          <div className="px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-muted-foreground">
            <span className="text-white font-bold">{isLoading ? "…" : filteredPoints.length}</span> points
          </div>
          <div className="px-3 py-1.5 rounded-full bg-red-500/10 border border-red-500/20 text-muted-foreground">
            <span className="text-red-400 font-bold">{isLoading ? "…" : highCount}</span> high-risk
          </div>
        </div>
      </div>

      {/* Filter chips */}
      <div className="flex items-center gap-2 flex-wrap shrink-0">
        {RISK_LEVELS.map((level) => (
          <button
            key={level.id}
            onClick={() => setFilterRisk(level.id)}
            className={cn(
              "flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium border transition-all",
              filterRisk === level.id
                ? "text-white border-transparent shadow-md"
                : "bg-transparent text-muted-foreground border-white/10 hover:border-white/20 hover:text-white"
            )}
            style={
              filterRisk === level.id
                ? { background: level.color + "30", borderColor: level.color + "60", color: level.color }
                : {}
            }
          >
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ background: level.color }}
            />
            {level.label}
          </button>
        ))}
      </div>

      {/* Map container */}
      <div className="relative flex-1 rounded-2xl overflow-hidden border border-white/10 shadow-2xl">
        {isLoading && (
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-[999] flex flex-col items-center justify-center">
            <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-primary font-medium text-sm tracking-widest uppercase">Loading Map Data…</p>
          </div>
        )}

        <MapContainer
          center={center}
          zoom={10}
          zoomControl={false}
          className="w-full h-full"
        >
          {/* Light readable tile — shows India geography clearly */}
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
          />
          <ZoomControl position="bottomright" />

          {/* Soft highlight of Kodagu district boundary */}
          <Rectangle
            bounds={KODAGU_BOUNDS}
            pathOptions={{
              color: "#10b981",
              weight: 2,
              fillOpacity: 0.04,
              dashArray: "6 4",
            }}
          />

          {filteredPoints.map((point, idx) => (
            <CircleMarker
              key={`${point.latitude}-${point.longitude}-${idx}`}
              center={[point.latitude, point.longitude]}
              radius={7}
              pathOptions={{
                color: "#fff",
                weight: 1.5,
                fillColor: getRiskHexColor(point.riskLevel),
                fillOpacity: 0.85,
              }}
            >
              <Popup>
                <div className="text-xs min-w-[160px]">
                  <div
                    className="font-bold text-sm mb-2 uppercase tracking-wide"
                    style={{ color: getRiskHexColor(point.riskLevel) }}
                  >
                    {point.riskLevel.replace("_", " ")} risk
                  </div>
                  <table className="w-full text-left" style={{ borderCollapse: "collapse" }}>
                    <tbody>
                      {[
                        ["Elevation", `${point.elevation} m`],
                        ["Land use", point.landUse || "N/A"],
                        ["Geomorphology", point.geomorphology || "N/A"],
                      ].map(([k, v]) => (
                        <tr key={k}>
                          <td className="pr-3 py-0.5 text-gray-500">{k}</td>
                          <td className="py-0.5 font-medium">{v}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="mt-2 pt-2 border-t border-gray-200 flex items-center gap-1 text-gray-400">
                    <Navigation className="w-3 h-3" />
                    {point.latitude.toFixed(4)}, {point.longitude.toFixed(4)}
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>

        {/* Legend — overlaid bottom-left */}
        <div className="absolute bottom-4 left-4 z-[500] bg-white/95 backdrop-blur rounded-xl shadow-xl p-3 text-xs border border-gray-200">
          <p className="font-bold text-gray-700 mb-2 uppercase tracking-wider text-[10px]">Risk Level</p>
          <div className="flex flex-col gap-1.5">
            {[
              { label: "Low",      color: "#22c55e" },
              { label: "Moderate", color: "#eab308" },
              { label: "High",     color: "#f97316" },
              { label: "Critical", color: "#ef4444" },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-full border border-white shadow-sm shrink-0"
                  style={{ background: item.color }}
                />
                <span className="text-gray-600 font-medium">{item.label}</span>
              </div>
            ))}
          </div>
          <div className="mt-2 pt-2 border-t border-gray-200 flex items-center gap-1.5 text-gray-400">
            <span
              className="w-3 h-3 rounded border-2 shrink-0"
              style={{ borderColor: "#10b981", background: "#10b98108", borderStyle: "dashed" }}
            />
            <span>Kodagu district</span>
          </div>
        </div>
      </div>
    </div>
  );
}
