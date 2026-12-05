import React from 'react';

interface AvenzaLoaderProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  message?: string;
  className?: string;
}

const boxes = { sm: 'w-16 h-16', md: 'w-24 h-24', lg: 'w-36 h-36', xl: 'w-44 h-44' };

export const AvenzaLoader: React.FC<AvenzaLoaderProps> = ({ size = 'md', message, className = '' }) => (
  <div role="status" aria-live="polite" className={`flex flex-col items-center gap-4 ${className}`}>
    <div className={`relative ${boxes[size]}`}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full" aria-hidden="true">
        <defs>
          <linearGradient id="avl-silver" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFFFFF" /><stop offset="0.5" stopColor="#5E6C86" /><stop offset="1" stopColor="#C8D1DF" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="46" fill="none" stroke="url(#avl-silver)" strokeWidth="5" pathLength="100" className="av-ring" />
        <g className="av-orbit">
          <circle cx="50" cy="50" r="46" fill="none" stroke="#287BFF" strokeWidth="3" strokeLinecap="round"
            pathLength="100" strokeDasharray="22 78" />
          <circle cx="96" cy="50" r="2.5" fill="#20DFFF" />
        </g>
      </svg>
      <div className="absolute inset-[16%] rounded-full overflow-hidden bg-[#080D1A] flex items-center justify-center av-logo">
        <img src="/avenza.png" alt="AVENZA" className="w-4/5 h-4/5 object-contain" />
        <span className="av-sweep" aria-hidden="true" />
      </div>
    </div>
    <div className="av-bar" aria-hidden="true"><span /></div>
    {message ? <p className="text-xs text-[#C7D0E0] text-center">{message}</p> : <span className="sr-only">Loading</span>}
  </div>
);

export default AvenzaLoader;
