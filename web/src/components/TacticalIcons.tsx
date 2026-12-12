import React from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  Sun,
  Zap
} from 'lucide-react';

export const WeatherIcon: React.FC<{ code: string; hasLightning?: boolean; className?: string }> = ({
  code,
  hasLightning,
  className = 'w-6 h-6'
}) => {
  if (hasLightning || code === 'thunderstorm') {
    return <CloudLightning className={`${className} text-amber-400`} />;
  }
  switch (code) {
    case 'clear':
      return <Sun className={`${className} text-amber-300`} />;
    case 'heavy_rain':
      return <CloudRain className={`${className} text-sky-400`} />;
    case 'rain':
      return <CloudDrizzle className={`${className} text-sky-300`} />;
    case 'fog':
      return <CloudFog className={`${className} text-slate-300`} />;
    case 'overcast':
      return <Cloud className={`${className} text-slate-400`} />;
    default:
      return <Cloud className={`${className} text-sky-200`} />;
  }
};

export const LightningBadge: React.FC<{ active: boolean }> = ({ active }) => {
  if (!active) return null;
  return (
    <span className="inline-flex items-center gap-0.5 rounded bg-red-500/20 border border-red-400/50 px-1.5 py-0.5 text-[10px] font-bold text-red-300">
      <Zap className="w-3 h-3 fill-red-400 text-red-300" />
      雷擊
    </span>
  );
};

/**
 * 戰術剪影 SVG 圖示：依共軍兩棲載具類別繪製高辨識度輪廓
 */
export const VehicleSilhouetteIcon: React.FC<{ iconKey: string; className?: string }> = ({
  iconKey,
  className = 'w-7 h-5'
}) => {
  const key = iconKey.toLowerCase();

  // 氣墊登陸艇 (LCAC: 726 / 728)
  if (key.includes('lcac') || key.includes('726') || key.includes('728')) {
    return (
      <svg viewBox="0 0 48 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M4 17C4 15.5 6 14 9 14H39C42 14 44 15.5 44 17V19C44 20 42 21 39 21H9C6 21 4 20 4 19V17Z"
          fill="currentColor"
          fillOpacity="0.28"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <path d="M9 14L12 8H20V14" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        <rect x="26" y="7" width="9" height="7" rx="1" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="30.5" cy="10.5" r="2" stroke="currentColor" strokeWidth="1.3" />
        <line x1="6" y1="18" x2="42" y2="18" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 2" />
      </svg>
    );
  }

  // 兩棲裝甲車 (AAV: ZTD-05 / ZBD-05)
  if (key.includes('aav') || key.includes('05')) {
    return (
      <svg viewBox="0 0 48 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M5 14L10 11H34L42 13L40 18H8L5 14Z"
          fill="currentColor"
          fillOpacity="0.28"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M16 11L19 7H29L31 11" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        <line x1="30" y1="8.5" x2="44" y2="8.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <rect x="9" y="18" width="29" height="3.2" rx="1.6" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    );
  }

  // 大型兩棲艦艇 (LPD / LHD: 071 / 075 / 076)
  if (key.includes('lpd') || key.includes('lhd') || key.includes('071') || key.includes('075') || key.includes('076')) {
    return (
      <svg viewBox="0 0 48 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M3 13H45L42 20H7L3 13Z"
          fill="currentColor"
          fillOpacity="0.28"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M27 13V6H35V13" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        <line x1="31" y1="6" x2="31" y2="3" stroke="currentColor" strokeWidth="1.5" />
        <line x1="7" y1="13" x2="24" y2="13" stroke="currentColor" strokeWidth="2.2" />
      </svg>
    );
  }

  // 坦克登陸艦 (LST: 072A / 073A)
  if (key.includes('lst') || key.includes('072') || key.includes('073')) {
    return (
      <svg viewBox="0 0 48 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M4 19L7 12H42L44 19H4Z"
          fill="currentColor"
          fillOpacity="0.28"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M7 12L4 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M29 12V7H39V12" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        <line x1="34" y1="7" x2="34" y2="4" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    );
  }

  // 戰略後勤／人工棧橋 (水橋級自升式駁船＋民用滾裝船)
  if (key.includes('barge') || key.includes('shuiqiao') || key.includes('roro') || key.includes('logistics')) {
    return (
      <svg viewBox="0 0 48 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M15 11H44L42 17H17L15 11Z"
          fill="currentColor"
          fillOpacity="0.28"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M3 14L16 11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="20" y1="6" x2="20" y2="22" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <line x1="30" y1="6" x2="30" y2="22" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <line x1="40" y1="6" x2="40" y2="22" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  // 機械化/通用登陸艇 (LCM / LCU: 067 / 271III / 074A)
  return (
    <svg viewBox="0 0 48 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 13H39L43 19H8L5 13Z"
        fill="currentColor"
        fillOpacity="0.28"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M31 13V8H38V13" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <line x1="5" y1="13" x2="3" y2="9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
};
