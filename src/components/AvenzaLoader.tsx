import React from 'react';

interface AvenzaLoaderProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  message?: string;
  className?: string;
}

export const AvenzaLoader: React.FC<AvenzaLoaderProps> = ({
  size = 'md',
  message,
  className = '',
}) => {
  const sizeMap = {
    sm: { box: 'w-16 h-16', logo: 'w-8 h-8', stroke: 3, radius: 28 },
    md: { box: 'w-24 h-24', logo: 'w-12 h-12', stroke: 3.5, radius: 42 },
    lg: { box: 'w-32 h-32', logo: 'w-16 h-16', stroke: 4, radius: 56 },
    xl: { box: 'w-40 h-40', logo: 'w-20 h-20', stroke: 4.5, radius: 70 },
  };

  const { box, logo, stroke, radius } = sizeMap[size];
  const center = radius + stroke * 2;
  const viewBoxSize = center * 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className={`flex flex-col items-center justify-center gap-4 ${className}`}>
      <div className={`relative ${box} flex items-center justify-center`}>
        {/* Animated Circular Progress Indicator */}
        <svg
          className="absolute inset-0 w-full h-full -rotate-90 animate-spin"
          style={{ animationDuration: '2.5s' }}
          viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        >
          <defs>
            <linearGradient id="avenza-spin-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#06B6D4" stopOpacity="1" />
              <stop offset="50%" stopColor="#2563EB" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.1" />
            </linearGradient>
          </defs>
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="url(#avenza-spin-grad)"
            strokeWidth={stroke}
            strokeDasharray={circumference}
            strokeDashoffset={circumference * 0.35}
            strokeLinecap="round"
          />
        </svg>

        {/* Logo Container */}
        <div className="relative rounded-2xl bg-slate-950/80 border border-slate-800/80 p-2 shadow-2xl flex items-center justify-center">
          <img
            src="/avenza.png"
            alt="AVENZA"
            className={`${logo} object-contain filter drop-shadow`}
          />
        </div>
      </div>

      {message && (
        <p className="text-xs sm:text-sm font-medium text-slate-400 tracking-wide animate-pulse text-center">
          {message}
        </p>
      )}
    </div>
  );
};

export default AvenzaLoader;
