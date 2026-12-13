import React from 'react';
import { CheckCircle2, AlertCircle, Target, Ear, ArrowUpRight, Loader2 } from 'lucide-react';
import type { PronunciationEvaluation } from '../types';

interface CoachingFeedbackPanelProps {
  evaluation: PronunciationEvaluation | null;
  isAnalyzing: boolean;
  onSelectSyllableIndex: (index: number) => void;
}

export const CoachingFeedbackPanel: React.FC<CoachingFeedbackPanelProps> = ({
  evaluation,
  isAnalyzing,
  onSelectSyllableIndex,
}) => {
  if (isAnalyzing) {
    return (
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex items-center justify-center gap-3 min-h-[160px]">
        <Loader2 className="w-5 h-5 text-sky-600 animate-spin" />
        <div className="text-sm text-slate-700">
          Analizando tu audio fonema por fonema y preparando consejos personalizados...
        </div>
      </section>
    );
  }

  if (!evaluation) {
    return (
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-slate-900">
            Retroalimentación acústica personalizada
          </h3>
          <p className="text-sm text-slate-600 max-w-2xl">
            Escucha la voz nativa, graba tu voz con el botón azul y recibe un diagnóstico sílaba por sílaba con ejercicios físicos de articulación adaptados a lo que pronunciaste.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-500 shrink-0">
          Listo para escuchar
        </div>
      </section>
    );
  }

  const getStatusMeta = (status: 'accurate' | 'close' | 'needs_work') => {
    if (status === 'accurate') {
      return {
        label: 'Preciso',
        colorClass: 'text-emerald-700 bg-emerald-50 border-emerald-200',
        Icon: CheckCircle2,
      };
    }
    if (status === 'close') {
      return {
        label: 'Cercano',
        colorClass: 'text-amber-700 bg-amber-50 border-amber-200',
        Icon: AlertCircle,
      };
    }
    return {
      label: 'Ajustar',
      colorClass: 'text-red-700 bg-red-50 border-red-200',
      Icon: Target,
    };
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      {/* Summary Header + Metrics */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-slate-200">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Diagnóstico de pronunciación</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-800">{evaluation.verdictLabel}</span>
          </div>
          <h3 className="text-2xl font-semibold text-slate-900">{evaluation.coachSummary}</h3>
          <div className="flex items-center gap-2 text-sm text-slate-600 pt-1">
            <Ear className="w-4 h-4 text-sky-700 shrink-0" />
            <span>
              Lo que percibió la IA:{' '}
              <strong className="font-mono font-medium text-slate-900">
                «{evaluation.heardTranscript || 'Sin habla clara detectada'}»
              </strong>
            </span>
          </div>
        </div>

        {/* Tabular Score Breakdown */}
        <div className="grid grid-cols-4 gap-4 sm:gap-6 shrink-0 bg-slate-50 border border-slate-200 rounded-lg px-5 py-4">
          <div>
            <p className="text-xs text-slate-500">Global</p>
            <p className="text-2xl font-semibold font-mono text-slate-900 tabular-nums mt-0.5">
              {evaluation.overallScore}%
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Precisión</p>
            <p className="text-lg font-semibold font-mono text-slate-800 tabular-nums mt-1.5">
              {evaluation.accuracyScore}%
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Ritmo</p>
            <p className="text-lg font-semibold font-mono text-slate-800 tabular-nums mt-1.5">
              {evaluation.rhythmScore}%
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Claridad</p>
            <p className="text-lg font-semibold font-mono text-slate-800 tabular-nums mt-1.5">
              {evaluation.clarityScore}%
            </p>
          </div>
        </div>
      </div>

      {/* Syllable-by-Syllable Evaluation */}
      {evaluation.syllableEvaluations.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-slate-900">Evaluación sílaba por sílaba</h4>
            <span className="text-xs text-slate-500">Haz clic en una sílaba para ver su posición bucal</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {evaluation.syllableEvaluations.map((item, idx) => {
              const meta = getStatusMeta(
                item.status === 'accurate' || item.status === 'close' ? item.status : 'needs_work'
              );
              const StatusIcon = meta.Icon;
              return (
                <button
                  key={`${item.syllable}-${idx}`}
                  type="button"
                  onClick={() => onSelectSyllableIndex(idx)}
                  className="text-left p-4 rounded-lg border border-slate-200 hover:border-sky-400 transition-colors flex flex-col justify-between gap-2.5 cursor-pointer bg-white"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-semibold text-slate-900">{item.syllable}</span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium border ${meta.colorClass}`}
                    >
                      <StatusIcon className="w-3.5 h-3.5" />
                      <span>{meta.label}</span>
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    <span className="text-slate-500">Sonido oído:</span> {item.heardSound}
                  </p>
                  <p className="text-xs font-medium text-slate-800 leading-relaxed">{item.tip}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Personalized Actionable Tips */}
      <div className="space-y-3 pt-2">
        <h4 className="text-sm font-semibold text-slate-900">
          Consejos personalizados para tu próxima repetición
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {evaluation.personalizedTips.map((tip, idx) => (
            <div
              key={idx}
              className="p-4 rounded-lg bg-slate-50 border border-slate-200/80 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-mono">0{idx + 1}. {tip.articulatoryZone}</span>
                </div>
                <h5 className="text-sm font-semibold text-slate-900">{tip.title}</h5>
                <p className="text-xs text-slate-600 leading-relaxed">{tip.diagnosis}</p>
              </div>
              <div className="pt-2 border-t border-slate-200/70">
                <p className="text-xs font-semibold text-sky-700 mb-1">Ejercicio práctico</p>
                <p className="text-xs text-slate-800 leading-relaxed">{tip.exercise}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Minimal Pair Contrast Drill */}
      {evaluation.minimalPairDrill && (
        <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-700">
            <ArrowUpRight className="w-4 h-4 text-sky-700 shrink-0" />
            <span>
              <strong>Contraste recomendado (par mínimo):</strong>{' '}
              <span className="font-mono text-slate-900">{evaluation.minimalPairDrill}</span>
            </span>
          </div>
        </div>
      )}
    </section>
  );
};
