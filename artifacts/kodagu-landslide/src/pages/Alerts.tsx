import { useGetLandslideAlerts, useGetLandslideHistory } from "@workspace/api-client-react";
import { Bell, AlertTriangle, ShieldCheck, History, Calendar, MapPin, Eye } from "lucide-react";
import { format } from "date-fns";
import { cn, getRiskColor } from "@/lib/utils";

export default function Alerts() {
  // Using central coords for Kodagu
  const { data: alerts, isLoading: alertsLoading } = useGetLandslideAlerts({ lat: 12.42, lng: 75.74 });
  const { data: history, isLoading: historyLoading } = useGetLandslideHistory();

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold text-white">Alerts & History</h1>
        <p className="text-muted-foreground mt-1">Active warnings and geological event timeline for the region.</p>
      </div>

      <section>
        <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-4">
          <Bell className="w-5 h-5 text-primary" />
          Active Broadcasts
        </h2>

        {alertsLoading ? (
          <div className="h-32 glass-panel rounded-2xl flex items-center justify-center">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : alerts ? (
          <div className={cn(
            "rounded-2xl p-6 border shadow-xl relative overflow-hidden",
            getRiskColor(alerts.alertLevel)
          )}>
            <div className="absolute right-0 top-0 w-64 h-64 opacity-5 pointer-events-none -mr-10 -mt-10">
              {alerts.alertLevel === 'red' || alerts.alertLevel === 'orange' ? <AlertTriangle className="w-full h-full" /> : <ShieldCheck className="w-full h-full" />}
            </div>
            
            <div className="flex flex-col md:flex-row gap-6 justify-between relative z-10">
              <div className="flex-1">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/20 text-xs font-bold uppercase tracking-wider mb-4 border border-current/20 backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-current animate-ping" />
                  Live Broadcast
                </div>
                
                <h3 className="text-2xl font-bold uppercase mb-2">Level {alerts.alertLevel} Status</h3>
                <p className="text-lg font-medium opacity-90 mb-6 max-w-2xl">{alerts.message}</p>
                
                <div className="space-y-4">
                  <div>
                    <p className="text-xs uppercase font-bold opacity-70 mb-2">Affected Sectors</p>
                    <div className="flex flex-wrap gap-2">
                      {alerts.affectedAreas.map(area => (
                        <span key={area} className="px-3 py-1.5 rounded-lg bg-black/20 border border-current/20 text-sm font-medium backdrop-blur-sm flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> {area}
                        </span>
                      ))}
                    </div>
                  </div>
                  
                  <div>
                    <p className="text-xs uppercase font-bold opacity-70 mb-2">Required Actions</p>
                    <ul className="space-y-2">
                      {alerts.recommendations.map((rec, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm font-medium bg-black/10 p-3 rounded-lg border border-current/10">
                          <span className="mt-0.5 opacity-50"><ArrowRightIcon /></span> {rec}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
              
              <div className="w-full md:w-64 shrink-0 flex flex-col gap-3">
                <div className="bg-black/20 p-4 rounded-xl border border-current/10 backdrop-blur-md">
                  <p className="text-xs uppercase font-bold opacity-70 mb-1">Issued At</p>
                  <p className="font-mono font-bold text-sm">{format(new Date(alerts.issuedAt), "yyyy-MM-dd HH:mm:ss")}</p>
                </div>
                {alerts.validUntil && (
                  <div className="bg-black/20 p-4 rounded-xl border border-current/10 backdrop-blur-md">
                    <p className="text-xs uppercase font-bold opacity-70 mb-1">Valid Until</p>
                    <p className="font-mono font-bold text-sm">{format(new Date(alerts.validUntil), "yyyy-MM-dd HH:mm:ss")}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="glass-panel rounded-2xl p-8 text-center text-muted-foreground border-dashed border-2">
            No active alerts at this time. All systems nominal.
          </div>
        )}
      </section>

      <section>
        <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-4">
          <History className="w-5 h-5 text-primary" />
          Incident Logs
        </h2>

        <div className="glass-panel rounded-2xl overflow-hidden">
          {historyLoading ? (
            <div className="p-8 text-center"><div className="inline-block w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>
          ) : history && history.length > 0 ? (
            <div className="divide-y divide-white/5">
              {history.map((event) => (
                <div key={event.id} className="p-5 flex flex-col sm:flex-row gap-4 justify-between hover:bg-white/5 transition-colors">
                  <div className="flex gap-4">
                    <div className="hidden sm:flex w-12 h-12 rounded-xl bg-black/30 border border-white/5 flex-col items-center justify-center shrink-0">
                      <span className="text-xs text-muted-foreground uppercase font-bold">{format(new Date(event.date), "MMM")}</span>
                      <span className="text-lg font-bold text-white leading-none">{format(new Date(event.date), "dd")}</span>
                    </div>
                    <div>
                      <div className="flex items-center gap-3 mb-1">
                        <h4 className="font-bold text-lg text-white">{event.area}</h4>
                        <span className={cn(
                          "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider",
                          event.severity === 'catastrophic' ? 'bg-destructive/20 text-destructive border border-destructive/30' :
                          event.severity === 'major' ? 'bg-orange-500/20 text-orange-500 border border-orange-500/30' :
                          event.severity === 'moderate' ? 'bg-warning/20 text-warning border border-warning/30' :
                          'bg-white/10 text-white/80 border border-white/20'
                        )}>
                          {event.severity}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mb-2 flex items-center gap-3">
                        <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {format(new Date(event.date), "yyyy-MM-dd")}</span>
                        <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {event.latitude.toFixed(2)}, {event.longitude.toFixed(2)}</span>
                      </p>
                      {event.description && <p className="text-sm text-white/80">{event.description}</p>}
                    </div>
                  </div>
                  
                  {event.casualties ? (
                    <div className="shrink-0 flex items-center gap-2 px-3 py-2 bg-destructive/10 rounded-lg border border-destructive/20 h-fit self-start">
                      <AlertTriangle className="w-4 h-4 text-destructive" />
                      <span className="text-xs font-bold text-destructive">{event.casualties} Casualties</span>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-muted-foreground">No incident history found.</div>
          )}
        </div>
      </section>
    </div>
  );
}

function ArrowRightIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinelinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
}
