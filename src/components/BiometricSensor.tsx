import type { SensorState } from '../lib/biometrics';

const RIDGES = [
  'M33 66c3-5 4-10 4-16 0-8 6-13 13-13s13 6 13 13c0 4 0 7-1 10',
  'M43 71c4-7 6-13 6-21',
  'M29 56c1-2 1-4 1-7 0-11 9-19 20-19 7 0 13 3 17 9',
  'M52 70c3-6 5-12 5-20 0-4-3-7-7-7s-7 3-7 7c0 9-2 14-6 19',
  'M63 68c2-4 3-8 4-12m3-9c0 1 0 2 0 4',
  'M34 29c5-4 10-6 16-6 8 0 15 3 20 9',
];

/** Layered metallic sensor emblem. Decorative: the real check is done by the device. */
export function BiometricSensor({ state = 'idle', size = 84 }: { state?: SensorState; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className={`av-sensor av-sensor-${state} shrink-0`}>
      <defs>
        <linearGradient id="avs-metal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.35" stopColor="#C8D1DF" />
          <stop offset="0.62" stopColor="#5E6C86" />
          <stop offset="0.82" stopColor="#E8EDF5" />
          <stop offset="1" stopColor="#8996AB" />
        </linearGradient>
        <radialGradient id="avs-dome" cx="0.38" cy="0.28" r="0.85">
          <stop offset="0" stopColor="#2A4A86" />
          <stop offset="0.55" stopColor="#102448" />
          <stop offset="1" stopColor="#050912" />
        </radialGradient>
        <linearGradient id="avs-ridge" gradientUnits="userSpaceOnUse" x1="30" y1="22" x2="70" y2="74">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.5" stopColor="#25DDF5" />
          <stop offset="1" stopColor="#287BFF" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="92" rx="30" ry="5" fill="#000" opacity="0.28" />
      <circle cx="50" cy="48" r="44" fill="url(#avs-metal)" />
      <circle cx="50" cy="48" r="38" fill="#0A1124" />
      <circle cx="50" cy="49" r="34" fill="url(#avs-dome)" />
      <g fill="none" strokeLinecap="round">
        <g stroke="#02050C" strokeWidth="3.2" transform="translate(0.8 1.2)">{RIDGES.map((d) => <path key={d} d={d} />)}</g>
        <g stroke="url(#avs-ridge)" strokeWidth="2.4" className="av-ridges">{RIDGES.map((d) => <path key={d} d={d} />)}</g>
      </g>
      <path d="M22 38C28 23 43 16 60 19" fill="none" stroke="#FFF" strokeOpacity="0.35" strokeWidth="3" strokeLinecap="round" />
      <g className="av-sensor-orbit">
        <circle cx="50" cy="48" r="41" fill="none" stroke="#25DDF5" strokeWidth="2" strokeLinecap="round" pathLength="100" strokeDasharray="16 84" />
        <circle cx="91" cy="48" r="2.2" fill="#FFF" />
      </g>
      <circle className="av-sensor-status" cx="50" cy="48" r="41" fill="none" strokeWidth="2.5" />
    </svg>
  );
}
