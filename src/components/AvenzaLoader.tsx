import React from 'react';
import { WifiOff, AlertCircle } from 'lucide-react';

export type LoadingStage = 
  | 'initializing'
  | 'checking_network'
  | 'restoring_session'
  | 'connecting_backend'
  | 'ready'
  | 'offline'
  | 'error';

interface AvenzaLoaderProps {
  stage?: LoadingStage;
  progressPercent?: number;
  statusMessage?: string;
  errorMessage?: string;
  onRetry?: () => void;
}

const STAGE_LABELS: Record<LoadingStage, string> = {
  initializing: 'Initializing AVENZA platform...',
  checking_network: 'Verifying network connectivity...',
  restoring_session: 'Restoring secure customer session...',
  connecting_backend: 'Connecting to AVENZA core engine...',
  ready: 'Entering dashboard...',
  offline: 'Network connection unavailable',
  error: 'Unable to complete initialization',
};

export const AvenzaLoader: React.FC<AvenzaLoaderProps> = ({
  stage = 'initializing',
  progressPercent,
  statusMessage,
  onRetry
}) => {
  const isOffline = stage === 'offline';
  const isError = stage === 'error';
  const displayMessage = statusMessage || STAGE_LABELS[stage];

  return (
    <div className="min-h-screen w-full bg-avenza-navy-900 flex flex-col items-center justify-center p-6 relative overflow-hidden select-none">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-avenza-blue/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-avenza-cyan/15 rounded-full blur-2xl pointer-events-none" />

      <div className="relative flex items-center justify-center z-10 mb-8">
        <div className="w-48 h-48 rounded-full border border-avenza-silver-dark/30 shadow-3d-card flex items-center justify-center bg-avenza-navy-850/80 backdrop-blur-md">
          {!isOffline && !isError && (
            <svg 
              className="absolute inset-0 w-full h-full animate-spin" 
              style={{ animationDuration: '2.4s' }}
              viewBox="0 0 192 192"
            >
              <defs>
                <linearGradient id="avenzaRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#00F0FF" stopOpacity="1" />
                  <stop offset="50%" stopColor="#0066FF" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0.1" />
                </linearGradient>
              </defs>
              <circle
                cx="96"
                cy="96"
                r="90"
                fill="none"
                stroke="url(#avenzaRingGrad)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="280 280"
                strokeDashoffset="70"
              />
            </svg>
          )}

          <div className="w-36 h-36 rounded-full bg-avenza-navy-950 flex items-center justify-center p-4 relative shadow-inner border border-avenza-silver/10 overflow-hidden">
            <img 
              src="/avenza.png" 
              alt="AVENZA" 
              className="max-w-full max-h-full object-contain filter drop-shadow-[0_2px_8px_rgba(0,102,255,0.4)]"
            />
          </div>
        </div>

        {!isOffline && !isError && (
          <div 
            className="absolute inset-0 w-48 h-48 rounded-full animate-spin pointer-events-none"
            style={{ animationDuration: '2.4s', animationTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)' }}
          >
            <div className="w-2.5 h-2.5 rounded-full bg-avenza-cyan shadow-glow-cyan absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1" />
          </div>
        )}
      </div>

      <div className="text-center z-10 max-w-sm flex flex-col items-center">
        <h2 className="text-lg font-semibold tracking-wide text-avenza-silver-light mb-1">
          AVENZA
        </h2>
        
        <p className="text-sm text-avenza-silver-dim mb-4 flex items-center gap-2">
          {isOffline && <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />}
          {isError && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
          <span>{displayMessage}</span>
        </p>

        {typeof progressPercent === 'number' && !isOffline && !isError && (
          <div className="w-48 bg-avenza-navy-800 rounded-full h-1.5 overflow-hidden border border-avenza-silver/10 mb-2">
            <div 
              className="bg-gradient-to-r from-avenza-blue to-avenza-cyan h-full rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
            />
          </div>
        )}

        {(isOffline || isError) && onRetry && (
          <button
            onClick={onRetry}
            className="mt-2 px-5 py-2 rounded-lg bg-avenza-blue hover:bg-avenza-blue-glow text-white text-xs font-semibold tracking-wider uppercase transition-all shadow-3d-btn"
          >
            Retry Connection
          </button>
        )}
      </div>

      <div className="absolute bottom-6 text-[11px] tracking-widest text-avenza-silver-dark uppercase font-medium">
        Secured by AVENZA Digital Services Engine
      </div>
    </div>
  );
};
