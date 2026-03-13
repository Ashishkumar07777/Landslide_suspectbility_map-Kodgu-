import { useState, useRef } from "react";
import { usePredictLandslide } from "@workspace/api-client-react";
import { UploadCloud, Image as ImageIcon, MapPin, X, AlertTriangle, ShieldCheck, Crosshair, Droplet, Target, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn, getRiskColor } from "@/lib/utils";

export default function Upload() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [lat, setLat] = useState("12.42");
  const [lng, setLng] = useState("75.74");
  const [elevation, setElevation] = useState("1150");
  const [rainfall, setRainfall] = useState("45");

  const { mutate: predict, data: result, isPending, reset } = usePredictLandslide();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      setFile(selected);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result as string);
      };
      reader.readAsDataURL(selected);
      // Reset previous prediction
      if (result) reset();
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile && droppedFile.type.startsWith('image/')) {
      setFile(droppedFile);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result as string);
      };
      reader.readAsDataURL(droppedFile);
      if (result) reset();
    }
  };

  const clearFile = () => {
    setFile(null);
    setPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    reset();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;

    predict({
      data: {
        image: file,
        latitude: parseFloat(lat),
        longitude: parseFloat(lng),
        elevation: parseFloat(elevation),
        rainfall: parseFloat(rainfall),
      }
    });
  };

  const getRiskIcon = (level: string) => {
    if (level === 'critical' || level === 'very_high' || level === 'high') {
      return <AlertTriangle className="w-16 h-16" />;
    }
    return <ShieldCheck className="w-16 h-16" />;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold text-white">Terrain Risk Predictor</h1>
        <p className="text-muted-foreground mt-1">Upload visual data combined with telemetry for ML-based risk assessment.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Input Form */}
        <div className="glass-panel rounded-2xl p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            
            {/* Image Upload Area */}
            <div>
              <label className="text-sm font-bold text-white/90 mb-3 block uppercase tracking-wider">Visual Input</label>
              
              {!preview ? (
                <div 
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-white/20 rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-all group bg-black/20"
                >
                  <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <UploadCloud className="w-8 h-8 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <p className="text-white font-medium mb-1">Click or drag image to upload</p>
                  <p className="text-sm text-muted-foreground">Supports JPG, PNG (Max 5MB)</p>
                </div>
              ) : (
                <div className="relative rounded-xl overflow-hidden border border-white/10 group">
                  <img src={preview} alt="Terrain preview" className="w-full h-48 object-cover opacity-80" />
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm">
                    <button 
                      type="button"
                      onClick={(e) => { e.stopPropagation(); clearFile(); }}
                      className="p-3 bg-destructive/80 text-white rounded-full hover:bg-destructive transition-colors flex items-center gap-2 font-medium"
                    >
                      <X className="w-5 h-5" /> Remove Image
                    </button>
                  </div>
                  <div className="absolute bottom-3 left-3 px-3 py-1 bg-black/80 rounded-md backdrop-blur-md flex items-center gap-2 border border-white/10">
                    <ImageIcon className="w-4 h-4 text-primary" />
                    <span className="text-xs font-medium text-white truncate max-w-[200px]">{file?.name}</span>
                  </div>
                </div>
              )}
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*"
                onChange={handleFileChange}
              />
            </div>

            {/* Telemetry Data */}
            <div>
              <label className="text-sm font-bold text-white/90 mb-3 block uppercase tracking-wider">Telemetry Parameters</label>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground flex items-center gap-1"><MapPin className="w-3 h-3"/> Latitude</label>
                  <input type="number" step="any" required value={lat} onChange={e=>setLat(e.target.value)} className="w-full bg-black/30 border border-white/10 rounded-lg p-3 text-white font-mono focus:border-primary focus:outline-none transition-colors" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground flex items-center gap-1"><MapPin className="w-3 h-3"/> Longitude</label>
                  <input type="number" step="any" required value={lng} onChange={e=>setLng(e.target.value)} className="w-full bg-black/30 border border-white/10 rounded-lg p-3 text-white font-mono focus:border-primary focus:outline-none transition-colors" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground flex items-center gap-1"><Crosshair className="w-3 h-3"/> Elevation (m)</label>
                  <input type="number" required value={elevation} onChange={e=>setElevation(e.target.value)} className="w-full bg-black/30 border border-white/10 rounded-lg p-3 text-white font-mono focus:border-primary focus:outline-none transition-colors" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground flex items-center gap-1"><Droplet className="w-3 h-3"/> Rainfall (mm)</label>
                  <input type="number" required value={rainfall} onChange={e=>setRainfall(e.target.value)} className="w-full bg-black/30 border border-white/10 rounded-lg p-3 text-white font-mono focus:border-primary focus:outline-none transition-colors" />
                </div>
              </div>
            </div>

            <button 
              type="submit" 
              disabled={!file || isPending}
              className="w-full py-4 rounded-xl font-bold bg-primary text-primary-foreground flex items-center justify-center gap-2 shadow-lg hover:shadow-primary/20 hover:bg-primary/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed uppercase tracking-wider"
            >
              {isPending ? (
                <><Loader2 className="w-5 h-5 animate-spin" /> Analyzing Target...</>
              ) : (
                <><Target className="w-5 h-5" /> Execute Prediction</>
              )}
            </button>
          </form>
        </div>

        {/* Results Panel */}
        <div className="h-full">
          <AnimatePresence mode="wait">
            {!result ? (
              <motion.div 
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="h-full min-h-[400px] glass-panel rounded-2xl p-8 flex flex-col items-center justify-center text-center text-muted-foreground border-dashed border-2"
              >
                <div className="w-24 h-24 rounded-full bg-black/20 flex items-center justify-center mb-6">
                  <Target className="w-12 h-12 opacity-20" />
                </div>
                <h3 className="text-xl font-display font-medium text-white mb-2">Awaiting Data</h3>
                <p className="max-w-xs">Upload an image and provide location telemetry to generate a risk assessment.</p>
              </motion.div>
            ) : (
              <motion.div
                key="result"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className={cn("h-full rounded-2xl p-8 flex flex-col relative overflow-hidden border-2 shadow-2xl", getRiskColor(result.riskLevel))}
              >
                <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none mix-blend-overlay">
                  {getRiskIcon(result.riskLevel)}
                </div>
                
                <h2 className="text-xl font-bold opacity-80 uppercase tracking-widest mb-1">Assessment Complete</h2>
                <div className="text-5xl font-display font-bold uppercase mb-8">{result.riskLevel.replace('_', ' ')} RISK</div>
                
                <div className="space-y-6 mt-auto">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-black/20 p-4 rounded-xl backdrop-blur-md">
                      <p className="text-xs opacity-70 uppercase tracking-wider font-bold mb-1">Risk Score</p>
                      <p className="text-3xl font-mono font-bold">{result.riskScore}%</p>
                    </div>
                    <div className="bg-black/20 p-4 rounded-xl backdrop-blur-md">
                      <p className="text-xs opacity-70 uppercase tracking-wider font-bold mb-1">AI Confidence</p>
                      <p className="text-3xl font-mono font-bold">{result.confidence}%</p>
                    </div>
                  </div>

                  {result.factors && result.factors.length > 0 && (
                    <div className="bg-black/20 p-5 rounded-xl backdrop-blur-md">
                      <p className="text-xs opacity-70 uppercase tracking-wider font-bold mb-3">Key Determining Factors</p>
                      <ul className="space-y-2">
                        {result.factors.map((factor, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm font-medium">
                            <span className="mt-1 opacity-50">▹</span> {factor}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="pt-4 border-t border-current/20">
                    <p className="text-xs opacity-70 uppercase tracking-wider font-bold mb-2">Recommendation</p>
                    <p className="font-medium text-lg leading-snug">{result.recommendation}</p>
                  </div>
                  
                  {result.immediateAction && (
                    <div className="mt-4 p-4 bg-white text-black font-bold uppercase tracking-wider text-center rounded-xl animate-pulse shadow-[0_0_30px_rgba(255,255,255,0.5)]">
                      Immediate Evacuation Recommended
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
