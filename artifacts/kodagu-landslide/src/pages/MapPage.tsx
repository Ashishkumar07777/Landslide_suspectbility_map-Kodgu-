import { useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, ZoomControl } from "react-leaflet";
import { useGetLandslideSusceptibility } from "@workspace/api-client-react";
import { Filter, Layers, Navigation } from "lucide-react";
import { cn, getRiskHexColor } from "@/lib/utils";

export default function MapPage() {
  const [filterRisk, setFilterRisk] = useState<string>("all");
  
  // Default bounds for Kodagu
  const center: [number, number] = [12.42, 75.74];
  
  const { data: points, isLoading } = useGetLandslideSusceptibility({ lat: center[0], lng: center[1], radius: 50 });

  const filteredPoints = points?.filter(p => filterRisk === "all" || p.riskLevel === filterRisk) || [];

  return (
    <div className="h-[calc(100vh-10rem)] w-full flex flex-col md:flex-row gap-6 relative">
      
      {/* Sidebar Controls */}
      <div className="w-full md:w-80 flex flex-col gap-4 z-10 shrink-0">
        <div className="glass-panel rounded-2xl p-5">
          <h2 className="text-xl font-display font-bold text-white flex items-center gap-2 mb-4">
            <Layers className="w-5 h-5 text-primary" />
            Map Layers
          </h2>
          
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-muted-foreground flex items-center gap-2 mb-3">
                <Filter className="w-4 h-4" /> Filter by Risk Level
              </label>
              <div className="flex flex-col gap-2">
                {[
                  { id: 'all', label: 'All Levels', color: 'bg-white/20' },
                  { id: 'low', label: 'Low Risk', color: 'bg-safe' },
                  { id: 'moderate', label: 'Moderate', color: 'bg-warning' },
                  { id: 'high', label: 'High Risk', color: 'bg-orange-500' },
                  { id: 'very_high', label: 'Critical', color: 'bg-destructive' },
                ].map(level => (
                  <button
                    key={level.id}
                    onClick={() => setFilterRisk(level.id)}
                    className={cn(
                      "flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all border",
                      filterRisk === level.id 
                        ? "bg-white/10 text-white border-white/20 shadow-md" 
                        : "bg-transparent text-muted-foreground border-transparent hover:bg-white/5"
                    )}
                  >
                    <div className={cn("w-3 h-3 rounded-full shadow-sm", level.color)} />
                    {level.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 mt-auto">
          <h3 className="text-sm font-bold text-white mb-2">Map Stats</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-black/30 rounded-lg p-3">
              <p className="text-xs text-muted-foreground mb-1">Data Points</p>
              <p className="text-xl font-bold text-white">{isLoading ? "-" : filteredPoints.length}</p>
            </div>
            <div className="bg-black/30 rounded-lg p-3">
              <p className="text-xs text-muted-foreground mb-1">High Risk Areas</p>
              <p className="text-xl font-bold text-destructive">
                {isLoading ? "-" : points?.filter(p => ['high', 'very_high'].includes(p.riskLevel)).length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Map Area */}
      <div className="flex-1 rounded-2xl overflow-hidden border border-white/10 shadow-2xl relative isolate h-[50vh] md:h-full">
        {isLoading && (
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-[999] flex flex-col items-center justify-center">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-primary font-medium tracking-widest uppercase">Acquiring Sat-Data...</p>
          </div>
        )}
        
        {/* We use a dark styled CartoDB tile layer for the tech feel */}
        <MapContainer 
          center={center} 
          zoom={10} 
          zoomControl={false}
          className="w-full h-full bg-[#0a0e0c]"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          />
          <ZoomControl position="bottomright" />

          {filteredPoints.map((point, idx) => (
            <CircleMarker
              key={`${point.latitude}-${point.longitude}-${idx}`}
              center={[point.latitude, point.longitude]}
              radius={8}
              pathOptions={{
                color: getRiskHexColor(point.riskLevel),
                fillColor: getRiskHexColor(point.riskLevel),
                fillOpacity: 0.7,
                weight: 2
              }}
            >
              <Popup className="tech-popup">
                <div className="p-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="uppercase text-[10px] tracking-wider font-bold text-muted-foreground">Status:</span>
                    <span className="font-bold text-xs" style={{ color: getRiskHexColor(point.riskLevel) }}>
                      {point.riskLevel.replace('_', ' ').toUpperCase()}
                    </span>
                  </div>
                  <div className="space-y-1 text-sm border-t border-white/10 pt-2">
                    <p className="flex justify-between gap-4"><span className="text-muted-foreground">Elevation:</span> <span className="font-mono text-white">{point.elevation}m</span></p>
                    <p className="flex justify-between gap-4"><span className="text-muted-foreground">Geomorphology:</span> <span className="text-white">{point.geomorphology || 'N/A'}</span></p>
                    <p className="flex justify-between gap-4"><span className="text-muted-foreground">Land Use:</span> <span className="text-white">{point.landUse || 'N/A'}</span></p>
                    <div className="mt-3 pt-2 border-t border-white/10">
                       <span className="text-xs text-muted-foreground flex items-center gap-1">
                         <Navigation className="w-3 h-3" />
                         {point.latitude.toFixed(4)}, {point.longitude.toFixed(4)}
                       </span>
                    </div>
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>

        {/* Overlay scanning effect */}
        <div className="absolute inset-0 bg-[linear-gradient(transparent_0%,rgba(16,185,129,0.05)_50%,transparent_100%)] bg-[length:100%_4px] opacity-20 pointer-events-none mix-blend-screen" />
      </div>
    </div>
  );
}
