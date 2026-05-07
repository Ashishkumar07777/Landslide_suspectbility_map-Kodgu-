import { useState, useRef } from "react";
import { usePredictLandslide } from "@workspace/api-client-react";
import {
  UploadCloud, Image as ImageIcon, MapPin, X, AlertTriangle,
  ShieldCheck, Crosshair, Droplet, Target, Loader2,
  Camera, Sliders, Mountain, Layers, TreePine, Navigation2,
  ChevronRight, RefreshCw, Cpu, Ban, ScanSearch
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn, getRiskColor } from "@/lib/utils";

interface InvalidImageError {
  invalidImage: true;
  reason: string;
  hint: string;
}

// ── Option lists sourced from trained model ──────────────────────────────────
const LITHOLOGY_OPTIONS = [
  "CLAY", "CLAY (PALAEO TIDAL FLAT)", "CLAYEY SAND", "SHALE",
  "MICA SCHIST / SCHIST", "KYANITE-MICA SCHIST", "GARNET-BIOTITE GNEISS",
  "GARNET-SILLIMANITE SCHIST", "GARNET-SILLIMANITE-GNEISS +GRAPHITE+CORDIERITE",
  "ACID TO INTERMEDIATE CHARNOCKITE", "CHARNOCKITE", "MYLONITE",
  "LATERITE", "BIOTITE GNEISS", "GREY BIOTITE GNEISS", "AMPHIBOLITE",
  "META-BASALT", "HORNBLENDE-BIOTITE GNEISS", "GNEISS", "DOLERITE",
  "PYROXENE GRANULITE", "SAND", "SAND (ACTIVE CHANNEL)", "GRANITE GNEISS",
  "GRANITOID", "GRANITE", "PINK GRANITE", "QUARTZITE",
];

const GEOMORPHOLOGY_OPTIONS = [
  "Scarp", "Escarpment", "Road cutting",
  "StrOri - Highly Dissected Hills and Valleys",
  "Strike Ridge", "Ridge",
  "StrOri - Moderately Dissected Hills and Valleys",
  "Intermontane Valley", "StrOri - Low Dissected Hills and Valleys",
  "Strike Valley", "Valley", "Residual Hill", "Valley Fill",
  "Residual Mound", "Dyke / Sill Ridge", "Channel Bar",
  "FluOri - Active Flood plain", "Lateral Bar", "WatBod - River",
  "Flood Plain", "Pediment", "Upland (Lateritic)",
  "Rolling Plain", "Plateau Top", "Pediplain",
  "WatBod - Lake", "WatBod - Pond",
];

const LANDUSE_OPTIONS = [
  "Coffee Plantation", "Paddy Field", "Mixed Farmland",
  "Grassland", "Residential", "Forest",
];

const ROAD_OPTIONS = [
  "motorway", "trunk", "primary", "secondary",
  "tertiary", "track", "residential", "footway",
];

type Tab = "visual" | "telemetry";

export default function Upload() {
  const [tab, setTab] = useState<Tab>("visual");

  // ── Visual tab state ──────────────────────────────────────────
  const [file, setFile]       = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [vLat, setVLat]       = useState("12.42");
  const [vLng, setVLng]       = useState("75.74");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Telemetry tab state ───────────────────────────────────────
  const [tLat,      setTLat]      = useState("12.42");
  const [tLng,      setTLng]      = useState("75.74");
  const [elevation, setElevation] = useState("1150");
  const [rainfall,  setRainfall]  = useState("45");
  const [lithology, setLithology] = useState(LITHOLOGY_OPTIONS[4]);
  const [geomorph,  setGeomorph]  = useState(GEOMORPHOLOGY_OPTIONS[3]);
  const [landUse,   setLandUse]   = useState(LANDUSE_OPTIONS[0]);
  const [roadType,  setRoadType]  = useState(ROAD_OPTIONS[3]);

  const { mutate: predict, data: result, isPending, reset, error: mutationError } = usePredictLandslide();

  // Parse invalid-image errors (422 from server)
  // ApiError stores the parsed JSON response body in .data
  const invalidError: InvalidImageError | null = (() => {
    if (!mutationError) return null;
    try {
      const body = (mutationError as any)?.data;
      if (body?.invalidImage) return body as InvalidImageError;
    } catch { /* ignore */ }
    return null;
  })();

  // ── File handling ─────────────────────────────────────────────
  const pickFile = (f: File) => {
    setFile(f);
    const reader = new FileReader();
    reader.onloadend = () => setPreview(reader.result as string);
    reader.readAsDataURL(f);
    if (result) reset();
  };
  const clearFile = () => {
    setFile(null); setPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    reset();
  };

  // ── Submit handlers ───────────────────────────────────────────
  const handleVisualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    predict({ data: {
      image: file,
      latitude:  parseFloat(vLat),
      longitude: parseFloat(vLng),
      elevation: 800,
      rainfall:  50,
    }});
  };

  const handleTelemetrySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    predict({ data: {
      latitude:     parseFloat(tLat),
      longitude:    parseFloat(tLng),
      elevation:    parseFloat(elevation),
      rainfall:     parseFloat(rainfall),
      lithology,
      geomorphology: geomorph,
    }});
  };

  const getRiskIcon = (level: string) =>
    (level === "critical" || level === "very_high" || level === "high")
      ? <AlertTriangle className="w-16 h-16" />
      : <ShieldCheck className="w-16 h-16" />;

  // ── Shared select style ───────────────────────────────────────
  const selectCls = "w-full bg-black/30 border border-white/10 rounded-lg p-3 text-white focus:border-primary focus:outline-none transition-colors appearance-none cursor-pointer";
  const inputCls  = "w-full bg-black/30 border border-white/10 rounded-lg p-3 text-white font-mono focus:border-primary focus:outline-none transition-colors";

  return (
    <div className="max-w-5xl mx-auto space-y-6">

      {/* ── Header ── */}
      <div>
        <h1 className="text-3xl font-display font-bold text-white">Terrain Risk Predictor</h1>
        <p className="text-muted-foreground mt-1">
          Choose your input method — upload a field photo or enter terrain parameters directly.
        </p>
      </div>

      {/* ── Mode Toggle Tabs ── */}
      <div className="flex gap-2 p-1 bg-black/30 border border-white/10 rounded-xl w-fit">
        <button
          onClick={() => { setTab("visual"); reset(); }}
          className={cn(
            "flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-bold transition-all",
            tab === "visual"
              ? "bg-primary text-primary-foreground shadow"
              : "text-muted-foreground hover:text-white"
          )}
        >
          <Camera className="w-4 h-4" />
          Visual Input
        </button>
        <button
          onClick={() => { setTab("telemetry"); reset(); }}
          className={cn(
            "flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-bold transition-all",
            tab === "telemetry"
              ? "bg-primary text-primary-foreground shadow"
              : "text-muted-foreground hover:text-white"
          )}
        >
          <Sliders className="w-4 h-4" />
          Telemetry Parameters
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* ── Left Panel — dynamic per tab ── */}
        <AnimatePresence mode="wait">

          {/* VISUAL TAB */}
          {tab === "visual" && (
            <motion.div
              key="visual"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              className="glass-panel rounded-2xl p-6 space-y-5"
            >
              <div className="flex items-center gap-2 pb-1 border-b border-white/10">
                <Camera className="w-4 h-4 text-primary" />
                <span className="text-sm font-bold text-white/90 uppercase tracking-wider">Visual Analysis</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Upload a photo of the terrain. The model will analyse slope instability, soil saturation indicators, and surface features.
              </p>

              <form onSubmit={handleVisualSubmit} className="space-y-5">
                {/* Image drop zone */}
                {!preview ? (
                  <div
                    onDragOver={e => e.preventDefault()}
                    onDrop={e => {
                      e.preventDefault();
                      const f = e.dataTransfer.files?.[0];
                      if (f && f.type.startsWith("image/")) pickFile(f);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-white/20 rounded-xl p-10 flex flex-col items-center justify-center text-center cursor-pointer hover:border-primary/60 hover:bg-primary/5 transition-all group bg-black/20"
                  >
                    <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <UploadCloud className="w-8 h-8 text-muted-foreground group-hover:text-primary transition-colors" />
                    </div>
                    <p className="text-white font-semibold mb-1">Click or drag image here</p>
                    <p className="text-sm text-muted-foreground">JPG, PNG — max 5 MB</p>
                  </div>
                ) : (
                  <div className="relative rounded-xl overflow-hidden border border-white/10 group">
                    <img src={preview} alt="Terrain preview" className="w-full h-52 object-cover opacity-80" />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm">
                      <button type="button" onClick={e => { e.stopPropagation(); clearFile(); }}
                        className="p-3 bg-destructive/80 text-white rounded-full hover:bg-destructive transition-colors flex items-center gap-2 font-medium">
                        <X className="w-5 h-5" /> Remove
                      </button>
                    </div>
                    <div className="absolute bottom-3 left-3 px-3 py-1 bg-black/80 rounded-md backdrop-blur-md flex items-center gap-2 border border-white/10">
                      <ImageIcon className="w-4 h-4 text-primary" />
                      <span className="text-xs font-medium text-white truncate max-w-[200px]">{file?.name}</span>
                    </div>
                  </div>
                )}
                <input ref={fileInputRef} type="file" className="hidden" accept="image/*"
                  onChange={e => { const f = e.target.files?.[0]; if (f) pickFile(f); }} />

                {/* Optional location context */}
                <div>
                  <label className="text-xs text-muted-foreground uppercase tracking-wider font-bold mb-2 block flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> Location Context (optional)
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Latitude</label>
                      <input type="number" step="any" value={vLat} onChange={e => setVLat(e.target.value)} className={inputCls} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Longitude</label>
                      <input type="number" step="any" value={vLng} onChange={e => setVLng(e.target.value)} className={inputCls} />
                    </div>
                  </div>
                </div>

                <button type="submit" disabled={!file || isPending}
                  className="w-full py-4 rounded-xl font-bold bg-primary text-primary-foreground flex items-center justify-center gap-2 hover:bg-primary/90 transition-all disabled:opacity-40 disabled:cursor-not-allowed uppercase tracking-wider">
                  {isPending
                    ? <><Loader2 className="w-5 h-5 animate-spin" /> Analysing Image...</>
                    : <><Target className="w-5 h-5" /> Analyse Terrain Photo</>}
                </button>
              </form>
            </motion.div>
          )}

          {/* TELEMETRY TAB */}
          {tab === "telemetry" && (
            <motion.div
              key="telemetry"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              className="glass-panel rounded-2xl p-6 space-y-5"
            >
              <div className="flex items-center gap-2 pb-1 border-b border-white/10">
                <Cpu className="w-4 h-4 text-primary" />
                <span className="text-sm font-bold text-white/90 uppercase tracking-wider">Terrain Parameters</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Enter field-measured or sensor values. Predictions use the XGBoost model trained on 25,000 labelled Kodagu points (Acc 92.5%, AUC 0.84).
              </p>

              <form onSubmit={handleTelemetrySubmit} className="space-y-4">

                {/* Location */}
                <div>
                  <label className="text-xs text-muted-foreground uppercase tracking-wider font-bold mb-2 block flex items-center gap-1">
                    <Navigation2 className="w-3 h-3" /> Location
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Latitude</label>
                      <input type="number" step="any" required value={tLat} onChange={e => setTLat(e.target.value)} className={inputCls} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Longitude</label>
                      <input type="number" step="any" required value={tLng} onChange={e => setTLng(e.target.value)} className={inputCls} />
                    </div>
                  </div>
                </div>

                {/* Terrain metrics */}
                <div>
                  <label className="text-xs text-muted-foreground uppercase tracking-wider font-bold mb-2 block flex items-center gap-1">
                    <Mountain className="w-3 h-3" /> Terrain Metrics
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground flex items-center gap-1">
                        <Crosshair className="w-3 h-3" /> Elevation (m)
                      </label>
                      <input type="number" required min={0} max={2500} value={elevation}
                        onChange={e => setElevation(e.target.value)} className={inputCls} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground flex items-center gap-1">
                        <Droplet className="w-3 h-3" /> Rainfall (mm/day)
                      </label>
                      <input type="number" required min={0} max={500} value={rainfall}
                        onChange={e => setRainfall(e.target.value)} className={inputCls} />
                    </div>
                  </div>
                </div>

                {/* Geology */}
                <div>
                  <label className="text-xs text-muted-foreground uppercase tracking-wider font-bold mb-2 block flex items-center gap-1">
                    <Layers className="w-3 h-3" /> Geology
                  </label>
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Lithology (rock type)</label>
                      <select value={lithology} onChange={e => setLithology(e.target.value)} className={selectCls}>
                        {LITHOLOGY_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Geomorphology</label>
                      <select value={geomorph} onChange={e => setGeomorph(e.target.value)} className={selectCls}>
                        {GEOMORPHOLOGY_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Land cover */}
                <div>
                  <label className="text-xs text-muted-foreground uppercase tracking-wider font-bold mb-2 block flex items-center gap-1">
                    <TreePine className="w-3 h-3" /> Land Cover
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Land use</label>
                      <select value={landUse} onChange={e => setLandUse(e.target.value)} className={selectCls}>
                        {LANDUSE_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Road type</label>
                      <select value={roadType} onChange={e => setRoadType(e.target.value)} className={selectCls}>
                        {ROAD_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </div>
                  </div>
                </div>

                <button type="submit" disabled={isPending}
                  className="w-full py-4 rounded-xl font-bold bg-primary text-primary-foreground flex items-center justify-center gap-2 hover:bg-primary/90 transition-all disabled:opacity-40 disabled:cursor-not-allowed uppercase tracking-wider">
                  {isPending
                    ? <><Loader2 className="w-5 h-5 animate-spin" /> Running Model...</>
                    : <><ChevronRight className="w-5 h-5" /> Run Terrain Prediction</>}
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Right Panel — Results ── */}
        <div className="h-full">
          <AnimatePresence mode="wait">

            {/* INVALID IMAGE STATE */}
            {invalidError ? (
              <motion.div
                key="invalid"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="h-full min-h-[460px] rounded-2xl p-8 flex flex-col items-center justify-center text-center border-2 border-destructive/40 bg-destructive/10"
              >
                <div className="w-20 h-20 rounded-full bg-destructive/20 flex items-center justify-center mb-5 border border-destructive/30">
                  <Ban className="w-10 h-10 text-destructive" />
                </div>
                <h3 className="text-xl font-display font-bold text-white mb-2">Invalid Image</h3>
                <p className="text-sm text-red-300 font-medium mb-4 max-w-xs">{invalidError.reason}</p>

                <div className="w-full bg-black/30 border border-white/10 rounded-xl p-4 text-left mb-6">
                  <div className="flex items-start gap-2">
                    <ScanSearch className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-white/80 uppercase tracking-wider mb-1">What to upload</p>
                      <p className="text-xs text-muted-foreground">{invalidError.hint}</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground mb-6 w-full">
                  {["Hillside / slope", "Mountain terrain", "Soil / rock face", "Valley / gorge", "Forest slope", "Landslide scar"].map(ex => (
                    <div key={ex} className="flex items-center gap-1.5 bg-white/5 rounded-lg px-3 py-2">
                      <Mountain className="w-3 h-3 text-primary shrink-0" />
                      <span>{ex}</span>
                    </div>
                  ))}
                </div>

                <button onClick={() => { reset(); clearFile(); }}
                  className="px-6 py-2.5 rounded-xl bg-white/10 border border-white/20 text-sm font-bold text-white hover:bg-white/20 transition-all flex items-center gap-2">
                  <RefreshCw className="w-4 h-4" /> Try a Different Image
                </button>
              </motion.div>

            ) : !result ? (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="h-full min-h-[460px] glass-panel rounded-2xl p-8 flex flex-col items-center justify-center text-center text-muted-foreground border-dashed border-2"
              >
                <div className="w-24 h-24 rounded-full bg-black/20 flex items-center justify-center mb-6">
                  <Target className="w-12 h-12 opacity-20" />
                </div>
                <h3 className="text-xl font-display font-medium text-white mb-2">Awaiting Input</h3>
                <p className="max-w-xs text-sm">
                  {tab === "visual"
                    ? "Upload a terrain photo to run visual risk analysis."
                    : "Fill in terrain parameters and click Run to get a model-based risk prediction."}
                </p>

                {tab === "visual" && (
                  <div className="mt-5 w-full bg-black/20 border border-white/10 rounded-xl p-4 text-left">
                    <p className="text-xs font-bold text-white/70 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <ScanSearch className="w-3 h-3 text-primary" /> AI Image Validation Active
                    </p>
                    <p className="text-xs text-muted-foreground">Only terrain and mountain images are accepted. Selfies, food, vehicles, and other non-terrain photos will be rejected.</p>
                  </div>
                )}

                <div className="mt-6 px-4 py-3 bg-white/5 border border-white/10 rounded-xl flex items-center gap-3 text-left">
                  <Cpu className="w-8 h-8 text-primary shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-white">XGBoost + GPT Vision</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Acc 92.5% · F1 0.61 · AUC 0.84</p>
                    <p className="text-xs text-muted-foreground">Trained on 25,000 Kodagu points</p>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="result"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className={cn(
                  "h-full rounded-2xl p-8 flex flex-col relative overflow-hidden border-2 shadow-2xl",
                  getRiskColor(result.riskLevel)
                )}
              >
                <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none mix-blend-overlay">
                  {getRiskIcon(result.riskLevel)}
                </div>

                {/* Source badge + scene type */}
                <div className="flex items-center gap-2 mb-1">
                  {tab === "visual"
                    ? <><Camera className="w-4 h-4 opacity-70" /><span className="text-xs opacity-70 uppercase tracking-wider font-bold">Visual Analysis</span></>
                    : <><Cpu className="w-4 h-4 opacity-70" /><span className="text-xs opacity-70 uppercase tracking-wider font-bold">Telemetry Model</span></>}
                </div>
                {(result as any).sceneType && (
                  <p className="text-xs opacity-60 italic mb-3 capitalize">{(result as any).sceneType}</p>
                )}

                <h2 className="text-xl font-bold opacity-80 uppercase tracking-widest mb-1">Assessment Complete</h2>
                <div className="text-4xl font-display font-bold uppercase mb-6">
                  {result.riskLevel.replace("_", " ")} RISK
                </div>

                <div className="space-y-4 mt-auto">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-black/20 p-4 rounded-xl backdrop-blur-md">
                      <p className="text-xs opacity-70 uppercase tracking-wider font-bold mb-1">Risk Score</p>
                      <p className="text-3xl font-mono font-bold">{Math.round((result.riskScore ?? 0) * 100)}%</p>
                    </div>
                    <div className="bg-black/20 p-4 rounded-xl backdrop-blur-md">
                      <p className="text-xs opacity-70 uppercase tracking-wider font-bold mb-1">Confidence</p>
                      <p className="text-3xl font-mono font-bold">{Math.round((result.confidence ?? 0) * 100)}%</p>
                    </div>
                  </div>

                  {result.factors && result.factors.length > 0 && (
                    <div className="bg-black/20 p-4 rounded-xl backdrop-blur-md">
                      <p className="text-xs opacity-70 uppercase tracking-wider font-bold mb-3">Key Factors</p>
                      <ul className="space-y-1.5">
                        {result.factors.map((f: string, i: number) => (
                          <li key={i} className="flex items-start gap-2 text-sm font-medium">
                            <span className="mt-1 opacity-50">▹</span> {f}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="pt-3 border-t border-current/20">
                    <p className="text-xs opacity-70 uppercase tracking-wider font-bold mb-1">Recommendation</p>
                    <p className="font-medium leading-snug">{result.recommendation}</p>
                  </div>

                  {result.immediateAction && (
                    <div className="p-4 bg-white text-black font-bold uppercase tracking-wider text-center rounded-xl animate-pulse shadow-[0_0_30px_rgba(255,255,255,0.5)]">
                      Immediate Evacuation Recommended
                    </div>
                  )}

                  <button
                    onClick={() => reset()}
                    className="w-full mt-2 py-2.5 rounded-xl border border-current/30 text-sm font-bold flex items-center justify-center gap-2 hover:bg-black/20 transition-all opacity-80"
                  >
                    <RefreshCw className="w-4 h-4" /> New Prediction
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
