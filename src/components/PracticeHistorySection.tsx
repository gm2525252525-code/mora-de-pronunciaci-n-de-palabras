import React from 'react';
import { Trash2, ArrowUpRight } from 'lucide-react';
import type { PracticeAttempt } from '../types';

interface PracticeHistorySectionProps {
  history: PracticeAttempt[];
  onPracticeAgain: (wordText: string, languageCode: string) => void;
  onClearHistory: () => void;
}

export const PracticeHistorySection: React.FC<PracticeHistorySectionProps> = ({
  history,
  onPracticeAgain,
  onClearHistory,
}) => {
  return (
    <section id="historial" className="space-y-4 pt-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-slate-900">Historial de práctica</h2>
          <p className="text-sm text-slate-600">
            Registro local de tus evaluaciones recientes y el consejo clave de cada intento.
          </p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:text-red-700 hover:border-red-200 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Limpiar historial</span>
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
          Aún no has evaluado ninguna grabación. Graba tu primera palabra en el laboratorio para guardar tu progreso aquí.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="py-3 px-4 font-medium">Palabra</th>
                  <th className="py-3 px-4 font-medium">Idioma</th>
                  <th className="py-3 px-4 font-medium">AFI</th>
                  <th className="py-3 px-4 font-medium text-right">Puntuación</th>
                  <th className="py-3 px-4 font-medium">Consejo principal</th>
                  <th className="py-3 px-4 font-medium text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {item.word}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      {item.languageName}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-sky-700 whitespace-nowrap">
                      {item.ipa}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 text-right tabular-nums whitespace-nowrap">
                      {item.overallScore}%
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 max-w-md">
                      {item.topTip}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onPracticeAgain(item.word, item.languageCode)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:text-sky-800 cursor-pointer"
                      >
                        <span>Practicar</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
