import {
  Building2,
  Camera,
  CheckSquare,
  ClipboardList,
  FileText,
  ListChecks,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useState, type CSSProperties, type MouseEvent } from 'react';
import institutionLogoImg from '../assets/images/institution_logo_emblem_1797945814110.jpg';
import type { PageId } from '../types';

interface HomeTile {
  id: PageId;
  label: string;
  icon: LucideIcon;
  imageUrl?: string;
  plinthGradient: string;
  borderBottom: string;
  hoverBorder: string;
  hoverText: string;
  glow: string;
  accentBar: string;
  spanAll?: boolean;
}

const HOME_TILES: HomeTile[] = [
  {
    id: 'camera',
    label: 'Camera',
    icon: Camera,
    plinthGradient: 'from-blue-500 via-blue-600 to-indigo-700',
    borderBottom: 'border-b-blue-600/35 dark:border-b-blue-500/45',
    hoverBorder: 'hover:border-blue-400/70 dark:hover:border-blue-400/60',
    hoverText: 'group-hover:text-blue-700 dark:group-hover:text-blue-300',
    glow: 'rgba(37, 99, 235, 0.38)',
    accentBar: 'from-blue-500 to-indigo-600',
  },
  {
    id: 'documents',
    label: 'Documents',
    icon: FileText,
    plinthGradient: 'from-teal-500 via-teal-600 to-emerald-700',
    borderBottom: 'border-b-teal-600/35 dark:border-b-teal-500/45',
    hoverBorder: 'hover:border-teal-400/70 dark:hover:border-teal-400/60',
    hoverText: 'group-hover:text-teal-700 dark:group-hover:text-teal-300',
    glow: 'rgba(13, 148, 136, 0.38)',
    accentBar: 'from-teal-500 to-emerald-600',
  },
  {
    id: 'form',
    label: 'Form',
    icon: ClipboardList,
    plinthGradient: 'from-indigo-500 via-indigo-600 to-violet-700',
    borderBottom: 'border-b-indigo-600/35 dark:border-b-indigo-500/45',
    hoverBorder: 'hover:border-indigo-400/70 dark:hover:border-indigo-400/60',
    hoverText: 'group-hover:text-indigo-700 dark:group-hover:text-indigo-300',
    glow: 'rgba(79, 70, 229, 0.38)',
    accentBar: 'from-indigo-500 to-violet-600',
  },
  {
    id: 'institution',
    label: 'Institution',
    icon: Building2,
    imageUrl: institutionLogoImg,
    plinthGradient: 'from-indigo-950 via-slate-900 to-slate-950',
    borderBottom: 'border-b-amber-500/40 dark:border-b-amber-400/40',
    hoverBorder: 'hover:border-amber-400/70 dark:hover:border-amber-400/60',
    hoverText: 'group-hover:text-slate-900 dark:group-hover:text-amber-300',
    glow: 'rgba(245, 158, 11, 0.3)',
    accentBar: 'from-indigo-900 via-amber-500 to-indigo-900',
  },
  {
    id: 'review',
    label: 'Review',
    icon: CheckSquare,
    plinthGradient: 'from-amber-500 via-amber-600 to-orange-700',
    borderBottom: 'border-b-amber-600/35 dark:border-b-amber-500/45',
    hoverBorder: 'hover:border-amber-400/70 dark:hover:border-amber-400/60',
    hoverText: 'group-hover:text-amber-700 dark:group-hover:text-amber-300',
    glow: 'rgba(217, 119, 6, 0.38)',
    accentBar: 'from-amber-500 to-orange-600',
  },
  {
    id: 'hr',
    label: 'HR',
    icon: Users,
    plinthGradient: 'from-rose-500 via-rose-600 to-red-700',
    borderBottom: 'border-b-rose-600/35 dark:border-b-rose-500/45',
    hoverBorder: 'hover:border-rose-400/70 dark:hover:border-rose-400/60',
    hoverText: 'group-hover:text-rose-700 dark:group-hover:text-rose-300',
    glow: 'rgba(225, 29, 72, 0.36)',
    accentBar: 'from-rose-500 to-red-600',
  },
  {
    id: 'form-list',
    label: 'Form List',
    icon: ListChecks,
    plinthGradient: 'from-sky-500 via-sky-600 to-blue-700',
    borderBottom: 'border-b-sky-600/35 dark:border-b-sky-500/45',
    hoverBorder: 'hover:border-sky-400/70 dark:hover:border-sky-400/60',
    hoverText: 'group-hover:text-sky-700 dark:group-hover:text-sky-300',
    glow: 'rgba(2, 132, 199, 0.38)',
    accentBar: 'from-sky-500 to-blue-600',
    spanAll: true,
  },
];

interface TileButtonProps {
  tile: HomeTile;
  onNavigate: (page: PageId) => void;
}

function TileButton({ tile, onNavigate }: TileButtonProps) {
  const Icon = tile.icon;
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  const [pressed, setPressed] = useState(false);

  const handleMouseMove = (event: MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    const maxTilt = tile.spanAll ? 4 : 9;
    setTilt({
      rx: (0.5 - y) * maxTilt * 2,
      ry: (x - 0.5) * maxTilt * 2,
      gx: x * 100,
      gy: y * 100,
      active: true,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
    setPressed(false);
  };

  const transformStyle: CSSProperties = {
    transform: pressed
      ? 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(2px) scale(0.985)'
      : tilt.active
        ? `perspective(1000px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) translateY(-6px)`
        : 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)',
    ['--tile-glow' as string]: tile.glow,
  };

  const glareStyle: CSSProperties = {
    opacity: tilt.active && !pressed ? 1 : 0,
    background: `radial-gradient(240px circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.28), transparent 65%)`,
  };

  return (
    <button
      type="button"
      onClick={() => onNavigate(tile.id)}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onMouseDown={() => setPressed(true)}
      onMouseUp={() => setPressed(false)}
      style={transformStyle}
      className={`card-3d-surface group relative flex cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-b-[4px] border-slate-200/90 bg-gradient-to-b from-white via-white to-slate-50/90 text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 dark:border-slate-700/80 dark:from-slate-800/95 dark:via-slate-900/95 dark:to-slate-950/95 dark:text-slate-100 ${tile.borderBottom} ${tile.hoverBorder} ${
        tile.spanAll
          ? 'col-span-2 min-h-24 flex-row gap-4 px-8 py-5 sm:col-span-3 sm:min-h-[6.5rem]'
          : 'min-h-36 flex-col gap-4 p-6 sm:min-h-44 sm:p-8'
      }`}
    >
      {/* Top specular accent edge */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r opacity-75 transition-opacity duration-200 group-hover:opacity-100 ${tile.accentBar}`}
      />

      {/* Pointer-tracked 3D light reflection */}
      <span
        aria-hidden="true"
        style={glareStyle}
        className="pointer-events-none absolute inset-0 transition-opacity duration-200 dark:mix-blend-soft-light"
      />

      {/* Raised 3D icon plinth */}
      <span
        aria-hidden="true"
        style={{ transform: 'translateZ(26px)' }}
        className={`plinth-3d relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br text-white transition-transform duration-200 group-hover:scale-105 ${tile.plinthGradient} ${
          tile.spanAll ? 'h-12 w-12' : 'h-14 w-14 sm:h-16 sm:w-16'
        }`}
      >
        {tile.imageUrl ? (
          <img
            src={tile.imageUrl}
            alt={tile.label}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        ) : (
          <Icon
            className={tile.spanAll ? 'h-6 w-6 stroke-[2]' : 'h-7 w-7 stroke-[2] sm:h-8 sm:w-8'}
          />
        )}
      </span>

      <span
        style={{ transform: 'translateZ(18px)' }}
        className={`relative whitespace-nowrap font-bold tracking-tight transition-colors duration-150 ${tile.hoverText} ${
          tile.spanAll ? 'text-lg' : 'text-base sm:text-lg'
        }`}
      >
        {tile.label}
      </span>
    </button>
  );
}

interface HomePageProps {
  onNavigate: (page: PageId) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  return (
    <section className="tile-grid-floor relative flex flex-1 items-center justify-center overflow-hidden px-4 py-10 sm:px-6 sm:py-14">
      <div className="relative z-10 grid w-full max-w-4xl grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6">
        {HOME_TILES.map((tile) => (
          <TileButton key={tile.id} tile={tile} onNavigate={onNavigate} />
        ))}
      </div>
    </section>
  );
}
