import { useGetLandslideAlerts, useGetCurrentWeather, useGetLandslideHistory } from "@workspace/api-client-react";
import { Activity, AlertTriangle, CloudRain, Droplets, Wind, Map, ShieldAlert, Thermometer, CloudLightning, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { cn, getRiskColor } from "@/lib/utils";
import { format } from "date-fns";

export default function Dashboard() {
  const { data: alerts, isLoading: alertsLoading } = useGetLandslideAlerts({ lat: 12.42, lng: 75.74 });
  const { data: weather, isLoading: weatherLoading } = useGetCurrentWeather({ lat: 12.42, lng: 75.74 });
  const { data: history, isLoading: historyLoading } = useGetLandslideHistory();

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">Command Center</h1>
          <p className="text-muted-foreground mt-1">Real-time overview of the Kodagu region</p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/upload" className="px-5 py-2.5 rounded-xl font-medium bg-secondary text-white hover:bg-secondary/80 border border-white/10 transition-colors flex items-center gap-2">
            Upload Intel
          </Link>
          <Link href="/map" className="px-5 py-2.5 rounded-xl font-medium bg-primary text-primary-foreground shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all flex items-center gap-2">
            <Map className="w-4 h-4" />
            Live Map
          </Link>
        </div>
      </div>

      {/* Alert Banner */}
      {!alertsLoading && alerts && (
        <div className={cn(
          "relative overflow-hidden rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6 border backdrop-blur-xl",
          getRiskColor(alerts.alertLevel)
        )}>
          <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
            <AlertTriangle className="w-48 h-48" />
          </div>
          <div className="flex items-start gap-4 z-10">
            <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl font-bold uppercase tracking-wide">
                Level {alerts.alertLevel} Alert
              </h2>
              <p className="mt-1 opacity-90 text-lg font-medium">{alerts.message}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {alerts.affectedAreas?.map(area => (
                  <span key={area} className="px-3 py-1 rounded-full bg-black/20 text-xs font-bold backdrop-blur-sm">
                    {area}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="z-10 shrink-0 text-right">
            <p className="text-sm opacity-80 font-bold uppercase tracking-wider mb-1">Valid Until</p>
            <p className="text-xl font-mono">{alerts.validUntil ? format(new Date(alerts.validUntil), "MMM dd, HH:mm") : "Ongoing"}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Weather Card */}
        <div className="lg:col-span-1 glass-panel rounded-2xl p-6">
          <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
            <CloudLightning className="w-5 h-5 text-primary" />
            Current Weather
          </h3>
          
          {weatherLoading ? (
            <div className="h-48 flex items-center justify-center"><div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" /></div>
          ) : weather ? (
            <div>
              <div className="flex items-center justify-between mb-8">
                <div>
                  <p className="text-5xl font-display font-bold text-white">{weather.temperature}°<span className="text-muted-foreground text-3xl">C</span></p>
                  <p className="text-primary font-medium mt-1">{weather.condition}</p>
                </div>
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-500/20 to-purple-500/20 flex items-center justify-center border border-white/10 shadow-inner">
                  <CloudRain className="w-8 h-8 text-blue-400" />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-black/30 rounded-xl p-4 border border-white/5">
                  <div className="flex items-center gap-2 text-muted-foreground mb-1">
                    <Droplets className="w-4 h-4" />
                    <span className="text-sm font-medium">Rainfall</span>
                  </div>
                  <p className="text-xl font-bold text-white">{weather.rainfall} <span className="text-sm text-muted-foreground">mm/hr</span></p>
                </div>
                <div className="bg-black/30 rounded-xl p-4 border border-white/5">
                  <div className="flex items-center gap-2 text-muted-foreground mb-1">
                    <Wind className="w-4 h-4" />
                    <span className="text-sm font-medium">Wind</span>
                  </div>
                  <p className="text-xl font-bold text-white">{weather.windSpeed} <span className="text-sm text-muted-foreground">km/h</span></p>
                </div>
              </div>
            </div>
          ) : (
             <p className="text-muted-foreground">Data unavailable</p>
          )}
        </div>

        {/* Environmental Telemetry */}
        <div className="lg:col-span-2 glass-panel rounded-2xl p-6">
          <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary" />
            Environmental Telemetry
          </h3>
          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="relative overflow-hidden rounded-xl bg-black/20 border border-white/5 p-5">
               <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl pointer-events-none -mr-10 -mt-10" />
               <p className="text-sm text-muted-foreground font-medium mb-2">24h Accumulated Rain</p>
               <p className="text-3xl font-display font-bold text-white mb-1">{alerts?.rainfall24h || '--'} <span className="text-base text-muted-foreground">mm</span></p>
               <div className="w-full bg-white/10 rounded-full h-1.5 mt-4">
                  <div className="bg-blue-500 h-1.5 rounded-full" style={{ width: `${Math.min(((alerts?.rainfall24h || 0) / 100) * 100, 100)}%` }}></div>
               </div>
            </div>

            <div className="relative overflow-hidden rounded-xl bg-black/20 border border-white/5 p-5">
               <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl pointer-events-none -mr-10 -mt-10" />
               <p className="text-sm text-muted-foreground font-medium mb-2">Soil Moisture Saturation</p>
               <p className="text-3xl font-display font-bold text-white mb-1">{alerts?.soilMoisture || '--'} <span className="text-base text-muted-foreground">%</span></p>
               <div className="w-full bg-white/10 rounded-full h-1.5 mt-4">
                  <div className="bg-amber-500 h-1.5 rounded-full" style={{ width: `${alerts?.soilMoisture || 0}%` }}></div>
               </div>
            </div>

            <div className="relative overflow-hidden rounded-xl bg-black/20 border border-white/5 p-5 flex flex-col justify-center">
               <p className="text-sm text-muted-foreground font-medium mb-2">Network Status</p>
               <div className="flex items-center gap-3">
                  <div className="relative flex w-4 h-4">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-safe opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-4 w-4 bg-safe"></span>
                  </div>
                  <span className="text-lg font-bold text-white">Online</span>
               </div>
               <p className="text-xs text-muted-foreground mt-2">Sensors active: 42/42</p>
            </div>
          </div>
        </div>
      </div>

      {/* Historical Context */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-bold text-white">Recent Geological Events</h3>
          <Link href="/alerts" className="text-sm text-primary hover:text-primary/80 flex items-center gap-1 font-medium transition-colors">
            View All <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-muted-foreground text-sm">
                <th className="pb-3 px-4 font-medium">Date</th>
                <th className="pb-3 px-4 font-medium">Area</th>
                <th className="pb-3 px-4 font-medium">Severity</th>
                <th className="pb-3 px-4 font-medium">Casualties</th>
                <th className="pb-3 px-4 font-medium">Description</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {historyLoading ? (
                <tr><td colSpan={5} className="py-8 text-center text-muted-foreground">Loading historical data...</td></tr>
              ) : history && history.length > 0 ? (
                history.slice(0, 4).map((event) => (
                  <tr key={event.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                    <td className="py-4 px-4 font-mono text-white/80">{format(new Date(event.date), "MMM dd, yyyy")}</td>
                    <td className="py-4 px-4 font-medium text-white">{event.area}</td>
                    <td className="py-4 px-4">
                      <span className={cn(
                        "px-2.5 py-1 rounded-md text-xs font-bold uppercase",
                        event.severity === 'catastrophic' ? 'bg-destructive/20 text-destructive border border-destructive/30' :
                        event.severity === 'major' ? 'bg-orange-500/20 text-orange-500 border border-orange-500/30' :
                        event.severity === 'moderate' ? 'bg-warning/20 text-warning border border-warning/30' :
                        'bg-white/10 text-white/80 border border-white/20'
                      )}>
                        {event.severity}
                      </span>
                    </td>
                    <td className="py-4 px-4">{event.casualties || 0}</td>
                    <td className="py-4 px-4 text-muted-foreground truncate max-w-xs">{event.description || '-'}</td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={5} className="py-8 text-center text-muted-foreground">No recent events recorded.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
