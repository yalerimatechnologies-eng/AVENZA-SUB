import { useState, useEffect } from 'react';
import { AvenzaLoader } from './components/AvenzaLoader';
import type { LoadingStage } from './components/AvenzaLoader';
import { ShieldCheck, Smartphone, Zap, Tv, GraduationCap, CheckCircle2 } from 'lucide-react';

export function App() {
  const [loading, setLoading] = useState<boolean>(true);
  const [stage, setStage] = useState<LoadingStage>('initializing');
  const [progress, setProgress] = useState<number>(10);

  useEffect(() => {
    const t1 = setTimeout(() => {
      setStage('checking_network');
      setProgress(40);
    }, 600);

    const t2 = setTimeout(() => {
      setStage('connecting_backend');
      setProgress(75);
    }, 1200);

    const t3 = setTimeout(() => {
      setStage('ready');
      setProgress(100);
    }, 1800);

    const t4 = setTimeout(() => {
      setLoading(false);
    }, 2200);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, []);

  if (loading) {
    return <AvenzaLoader stage={stage} progressPercent={progress} />;
  }

  return (
    <div className="min-h-screen bg-avenza-navy-900 text-avenza-silver-light flex flex-col">
      <header className="glass-panel sticky top-0 z-30 px-6 py-3 flex items-center justify-between border-b border-avenza-silver/10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-avenza-navy-950 p-1.5 border border-avenza-silver/10 shadow-sm flex items-center justify-center">
            <img src="/avenza.png" alt="AVENZA" className="max-w-full max-h-full object-contain" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-wide text-white leading-tight">AVENZA</h1>
            <p className="text-[10px] text-avenza-cyan tracking-wider font-semibold uppercase">Digital Services</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Stage 2 Active
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-4xl mx-auto w-full p-6 flex flex-col justify-center">
        <div className="glass-panel p-8 rounded-3xl border border-avenza-silver/10 shadow-3d-card text-center mb-8 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-avenza-blue/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-avenza-navy-950 p-3 border border-avenza-silver/20 shadow-glow-blue flex items-center justify-center">
            <img src="/avenza.png" alt="AVENZA Logo" className="max-w-full max-h-full object-contain" />
          </div>

          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mb-2">
            AVENZA Digital Services Platform
          </h2>
          <p className="text-xs sm:text-sm text-avenza-silver-dim max-w-lg mx-auto mb-6">
            Production-grade digital distribution infrastructure for Nigeria. Built for speed, high-assurance transactions, and institutional operational control.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
            <div className="p-4 rounded-xl bg-avenza-navy-950/60 border border-avenza-silver/10">
              <Smartphone className="w-5 h-5 text-avenza-cyan mb-2" />
              <h3 className="text-xs font-semibold text-white">Airtime & Data</h3>
              <p className="text-[10px] text-avenza-silver-dark">MTN, Airtel, Glo, 9mobile</p>
            </div>
            <div className="p-4 rounded-xl bg-avenza-navy-950/60 border border-avenza-silver/10">
              <Zap className="w-5 h-5 text-amber-400 mb-2" />
              <h3 className="text-xs font-semibold text-white">Electricity Bills</h3>
              <p className="text-[10px] text-avenza-silver-dark">Prepaid & Postpaid DisCos</p>
            </div>
            <div className="p-4 rounded-xl bg-avenza-navy-950/60 border border-avenza-silver/10">
              <Tv className="w-5 h-5 text-avenza-blue-glow mb-2" />
              <h3 className="text-xs font-semibold text-white">Cable Subscriptions</h3>
              <p className="text-[10px] text-avenza-silver-dark">DStv, GOtv, Startimes</p>
            </div>
            <div className="p-4 rounded-xl bg-avenza-navy-950/60 border border-avenza-silver/10">
              <GraduationCap className="w-5 h-5 text-emerald-400 mb-2" />
              <h3 className="text-xs font-semibold text-white">Education PINs</h3>
              <p className="text-[10px] text-avenza-silver-dark">WAEC, NECO, JAMB</p>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-avenza-navy-850/60 border border-avenza-silver/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-avenza-cyan" />
            <div>
              <p className="text-xs font-semibold text-white">Next Stage Prepared</p>
              <p className="text-[11px] text-avenza-silver-dim">Stage 3: Supabase backend inspection & connection verification</p>
            </div>
          </div>
          <button
            onClick={() => {
              setLoading(true);
              setStage('initializing');
              setProgress(20);
              setTimeout(() => setLoading(false), 2000);
            }}
            className="px-3.5 py-1.5 rounded-lg bg-avenza-navy-950 hover:bg-avenza-navy-800 border border-avenza-silver/10 text-xs text-avenza-cyan font-medium transition"
          >
            Replay Loader
          </button>
        </div>
      </main>
    </div>
  );
}
export default App;
