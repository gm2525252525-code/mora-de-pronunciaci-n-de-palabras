import React from 'react';
import type { AirflowMode, LipShape, SyllableGuide, TongueZone } from '../types';

interface VocalTractSimulatorProps {
  syllable: SyllableGuide;
  word: string;
}

const TONGUE_ZONE_LABELS: Record<TongueZone, string> = {
  bilabial: 'Cierre labial (ambos labios)',
  labiodental: 'Labio inferior contra dientes',
  interdental: 'Punta entre los dientes',
  alveolar: 'Punta tras dientes superiores',
  palatal: 'Dorso contra paladar duro',
  velar: 'Parte posterior contra el velo',
  uvular: 'Raíz cerca de la campanilla',
  glottal: 'Apertura directa desde glotis',
  front_vowel: 'Lengua alta y adelantada',
  central_vowel: 'Lengua centrada y relajada',
  back_vowel: 'Lengua retraída hacia atrás',
};

const LIP_SHAPE_LABELS: Record<LipShape, string> = {
  neutral: 'Relajados / neutros',
  rounded: 'Redondeados hacia adelante',
  spread: 'Estirados en sonrisa suave',
  pressed: 'Presionados brevemente',
  tucked: 'Labio inferior recogido',
};

const AIRFLOW_LABELS: Record<AirflowMode, string> = {
  plosive: 'Oclusión breve y liberación',
  fricative: 'Fricción continua de aire',
  nasal: 'Salida simultánea por nariz',
  approximant: 'Paso abierto sin fricción',
  vowel: 'Flujo vocálico libre',
};

// Target tip/body coordinates in SVG viewBox (0 0 320 250)
const TONGUE_GEOMETRY: Record<
  TongueZone,
  { path: string; targetX: number; targetY: number; zoneName: string }
> = {
  bilabial: {
    path: 'M 95 215 Q 115 168 158 168 Q 195 168 214 205 L 214 235 L 95 235 Z',
    targetX: 64,
    targetY: 148,
    zoneName: 'Labios',
  },
  labiodental: {
    path: 'M 92 215 Q 116 164 162 164 Q 198 164 214 205 L 214 235 L 92 235 Z',
    targetX: 74,
    targetY: 152,
    zoneName: 'Dientes + labio',
  },
  interdental: {
    path: 'M 72 150 Q 108 142 155 154 Q 195 164 214 205 L 214 235 L 95 235 Z',
    targetX: 74,
    targetY: 147,
    zoneName: 'Entre incisivos',
  },
  alveolar: {
    path: 'M 92 126 Q 118 118 158 142 Q 196 162 214 205 L 214 235 L 95 235 Z',
    targetX: 98,
    targetY: 117,
    zoneName: 'Alvéolos superiores',
  },
  palatal: {
    path: 'M 102 152 Q 134 94 172 110 Q 202 128 214 205 L 214 235 L 95 235 Z',
    targetX: 142,
    targetY: 94,
    zoneName: 'Paladar duro',
  },
  velar: {
    path: 'M 108 175 Q 146 150 184 96 Q 210 112 216 205 L 216 235 L 95 235 Z',
    targetX: 185,
    targetY: 94,
    zoneName: 'Velo del paladar',
  },
  uvular: {
    path: 'M 110 180 Q 152 162 198 106 Q 218 124 220 205 L 220 235 L 95 235 Z',
    targetX: 204,
    targetY: 112,
    zoneName: 'Úvula / garganta',
  },
  glottal: {
    path: 'M 105 186 Q 142 170 176 172 Q 204 176 216 208 L 216 235 L 95 235 Z',
    targetX: 214,
    targetY: 212,
    zoneName: 'Glotis / cuerdas',
  },
  front_vowel: {
    path: 'M 88 154 Q 118 116 158 126 Q 194 146 214 205 L 214 235 L 95 235 Z',
    targetX: 120,
    targetY: 120,
    zoneName: 'Zona anterior',
  },
  central_vowel: {
    path: 'M 98 174 Q 136 144 174 150 Q 202 162 214 205 L 214 235 L 95 235 Z',
    targetX: 148,
    targetY: 146,
    zoneName: 'Zona central neutra',
  },
  back_vowel: {
    path: 'M 112 184 Q 148 164 188 128 Q 210 144 216 205 L 216 235 L 95 235 Z',
    targetX: 182,
    targetY: 132,
    zoneName: 'Zona posterior',
  },
};

export const VocalTractSimulator: React.FC<VocalTractSimulatorProps> = ({ syllable, word }) => {
  const geo = TONGUE_GEOMETRY[syllable.tongueZone] ?? TONGUE_GEOMETRY.alveolar;
  const isNasal = syllable.airflow === 'nasal';

  const upperLipOffset =
    syllable.lipShape === 'rounded'
      ? -6
      : syllable.lipShape === 'pressed'
        ? 4
        : syllable.lipShape === 'spread'
          ? -3
          : 0;
  const lowerLipOffset =
    syllable.lipShape === 'rounded'
      ? 4
      : syllable.lipShape === 'pressed'
        ? -4
        : syllable.lipShape === 'tucked'
          ? -3
          : 0;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">Simulador articulatorio</p>
          <h3 className="text-lg font-semibold text-slate-900 mt-0.5">
            Sílaba «{syllable.text}»{' '}
            <span className="font-mono text-sm font-normal text-sky-700 ml-1">{syllable.ipa}</span>
          </h3>
        </div>
        <span className="text-xs font-mono text-slate-500 tabular-nums shrink-0">{word}</span>
      </div>

      {/* Interactive SVG Cross-Section of Vocal Tract */}
      <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 relative overflow-hidden">
        <svg
          viewBox="0 0 320 245"
          className="w-full h-auto max-h-[230px] select-none"
          role="img"
          aria-label={`Diagrama articulatorio para la sílaba ${syllable.text}`}
        >
          <defs>
            <marker
              id="airflowArrow"
              markerWidth="6"
              markerHeight="6"
              refX="5"
              refY="3"
              orient="auto"
            >
              <path d="M0,0 L6,3 L0,6 Z" fill="#0284C7" />
            </marker>
            <marker
              id="nasalArrow"
              markerWidth="6"
              markerHeight="6"
              refX="5"
              refY="3"
              orient="auto"
            >
              <path d="M0,0 L6,3 L0,6 Z" fill="#059669" />
            </marker>
          </defs>

          {/* Subtle coordinate reference grid */}
          <g stroke="#E2E8F0" strokeWidth="0.75" strokeDasharray="3 3">
            <line x1="40" y1="60" x2="290" y2="60" />
            <line x1="40" y1="120" x2="290" y2="120" />
            <line x1="40" y1="180" x2="290" y2="180" />
            <line x1="110" y1="20" x2="110" y2="230" />
            <line x1="180" y1="20" x2="180" y2="230" />
          </g>

          {/* Nasal Cavity Outline */}
          <path
            d="M 58 92 C 74 44, 152 34, 210 54 C 232 62, 238 88, 224 114"
            fill={isNasal ? 'rgba(5, 150, 105, 0.08)' : '#F1F5F9'}
            stroke={isNasal ? '#059669' : '#CBD5E1'}
            strokeWidth="1.5"
          />

          {/* Hard Palate & Alveolar Ridge & Velum */}
          <path
            d="M 76 126 Q 94 114 114 96 Q 152 78 194 94 Q 208 104 206 126"
            fill="none"
            stroke="#334155"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Velum / Uvula drops slightly if nasal */}
          <path
            d={isNasal ? 'M 194 94 Q 200 116 196 130' : 'M 194 94 Q 208 102 212 118'}
            fill="none"
            stroke={isNasal ? '#059669' : '#475569'}
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Pharynx Back Wall */}
          <path
            d="M 234 90 L 238 228"
            fill="none"
            stroke="#334155"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Upper & Lower Teeth */}
          <rect x="74" y="126" width="8" height="16" rx="2" fill="#FFFFFF" stroke="#64748B" strokeWidth="1.2" />
          <rect x="76" y="158" width="8" height="14" rx="2" fill="#FFFFFF" stroke="#64748B" strokeWidth="1.2" />

          {/* Upper & Lower Lips (dynamic shape) */}
          <path
            d={`M ${56 + upperLipOffset} 130 Q 68 124 74 134 Q 68 142 ${56 + upperLipOffset} 138 Z`}
            fill="#CBD5E1"
            stroke="#475569"
            strokeWidth="1.3"
            className="transition-all duration-200"
          />
          <path
            d={`M ${58 + lowerLipOffset} 162 Q 70 156 76 164 Q 70 174 ${58 + lowerLipOffset} 170 Z`}
            fill="#CBD5E1"
            stroke="#475569"
            strokeWidth="1.3"
            className="transition-all duration-200"
          />

          {/* Tongue Body (smoothly interpolated path) */}
          <path
            d={geo.path}
            fill="rgba(2, 132, 199, 0.22)"
            stroke="#0284C7"
            strokeWidth="2.2"
            className="transition-all duration-300 ease-out"
          />

          {/* Airflow Pathways */}
          {isNasal ? (
            <path
              d="M 218 214 C 218 158, 212 94, 184 72 C 145 58, 92 66, 46 86"
              fill="none"
              stroke="#059669"
              strokeWidth="2"
              strokeDasharray="5 4"
              markerEnd="url(#nasalArrow)"
            />
          ) : (
            <path
              d="M 218 212 C 218 164, 194 128, 146 124 C 106 124, 78 142, 34 148"
              fill="none"
              stroke="#0284C7"
              strokeWidth="2"
              strokeDasharray={syllable.airflow === 'plosive' ? '2 4' : '6 3'}
              markerEnd="url(#airflowArrow)"
            />
          )}

          {/* Target Articulation Focal Ring */}
          <circle
            cx={geo.targetX}
            cy={geo.targetY}
            r="10"
            fill="rgba(2, 132, 199, 0.14)"
            stroke="#0284C7"
            strokeWidth="1.5"
            className="transition-all duration-300"
          />
          <circle
            cx={geo.targetX}
            cy={geo.targetY}
            r="3.5"
            fill="#0284C7"
            className="transition-all duration-300"
          />

          {/* Vocal Cords Indicator at Glottis */}
          <g transform="translate(212, 215)">
            <rect
              x="-10"
              y="-5"
              width="20"
              height="10"
              rx="3"
              fill={syllable.voiced ? '#059669' : '#E2E8F0'}
              stroke={syllable.voiced ? '#047857' : '#94A3B8'}
              strokeWidth="1.2"
            />
            {syllable.voiced && (
              <path
                d="M -6 0 Q -3 -3 0 0 Q 3 3 6 0"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.4"
              />
            )}
          </g>

          {/* Clean Diagram Labels */}
          <text x="12" y="20" fontSize="10" fill="#64748B" fontFamily="IBM Plex Mono, monospace">
            Foco: {geo.zoneName}
          </text>
          <text x="230" y="220" fontSize="9.5" fill="#475569" fontFamily="Plus Jakarta Sans, sans-serif">
            {syllable.voiced ? 'Con voz' : 'Sin voz'}
          </text>
        </svg>
      </div>

      {/* Explicit Physiological Specs Grid */}
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-t border-slate-100 pt-3">
        <div>
          <dt className="text-slate-500">Posición de lengua</dt>
          <dd className="font-medium text-slate-900 mt-0.5">{TONGUE_ZONE_LABELS[syllable.tongueZone]}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Forma de labios</dt>
          <dd className="font-medium text-slate-900 mt-0.5">{LIP_SHAPE_LABELS[syllable.lipShape]}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Flujo de aire</dt>
          <dd className="font-medium text-slate-900 mt-0.5">{AIRFLOW_LABELS[syllable.airflow]}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Cuerdas vocales</dt>
          <dd className="font-medium text-slate-900 mt-0.5">
            {syllable.voiced ? 'Vibran (sonido sonoro)' : 'Abiertas sin vibrar (sordo)'}
          </dd>
        </div>
      </dl>

      {/* Practical Tip for Selected Syllable */}
      <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3.5 text-sm text-slate-700 leading-relaxed">
        <p className="text-xs font-semibold text-sky-700 mb-1">
          Sonido clave: {syllable.focusSound}
        </p>
        <p>{syllable.mouthTip}</p>
      </div>
    </div>
  );
};
