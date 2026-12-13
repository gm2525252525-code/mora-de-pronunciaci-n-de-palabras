import React, { useState } from 'react';
import { Loader2, Plus, ArrowRight } from 'lucide-react';
import type { LanguageOption, WordEntry } from '../types';

interface WordLibrarySectionProps {
  languages: LanguageOption[];
  words: WordEntry[];
  activeWordId: string;
  selectedLanguageCode: string;
  onSelectLanguage: (code: string) => void;
  onSelectWord: (word: WordEntry) => void;
  onCreateCustomWord: (wordText: string, language: LanguageOption) => Promise<void>;
  isGeneratingWord: boolean;
  customInputRef: React.RefObject<HTMLInputElement | null>;
}

export const WordLibrarySection: React.FC<WordLibrarySectionProps> = ({
  languages,
  words,
  activeWordId,
  selectedLanguageCode,
  onSelectLanguage,
  onSelectWord,
  onCreateCustomWord,
  isGeneratingWord,
  customInputRef,
}) => {
  const [difficultyFilter, setDifficultyFilter] = useState<string>('Todas');
  const [customText, setCustomText] = useState('');
  const [customLangCode, setCustomLangCode] = useState(selectedLanguageCode);

  const handleSubmitCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customText.trim();
    if (!trimmed) return;
    const lang = languages.find((l) => l.code === customLangCode) ?? languages[0];
    await onCreateCustomWord(trimmed, lang);
    setCustomText('');
  };

  const filteredWords = words.filter((w) => {
    const matchLang = w.languageCode === selectedLanguageCode;
    const matchDiff = difficultyFilter === 'Todas' || w.difficulty === difficultyFilter;
    return matchLang && matchDiff;
  });

  const activeLanguage = languages.find((l) => l.code === selectedLanguageCode) ?? languages[0];

  return (
    <section id="biblioteca" className="space-y-6 pt-4">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold text-slate-900">
            Biblioteca multilingüe y palabra libre
          </h2>
          <p className="text-sm text-slate-600">
            Elige palabras desafiantes por idioma o escribe cualquier palabra o frase para que la IA genere su guía fonética.
          </p>
        </div>

        {/* Custom Word / Phrase Generator Form */}
        <form
          onSubmit={handleSubmitCustom}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-white border border-slate-200 rounded-xl p-2"
        >
          <select
            aria-label="Idioma para palabra personalizada"
            value={customLangCode}
            onChange={(e) => setCustomLangCode(e.target.value)}
            className="min-h-[40px] px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-600"
          >
            {languages.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.name}
              </option>
            ))}
          </select>

          <input
            ref={customInputRef}
            type="text"
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder="Escribe cualquier palabra o frase..."
            maxLength={120}
            className="min-h-[40px] min-w-[220px] px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
          />

          <button
            type="submit"
            disabled={isGeneratingWord || !customText.trim()}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-sky-600 text-white text-xs font-medium hover:bg-sky-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isGeneratingWord ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Generando...</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                <span>Analizar palabra</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {languages.map((lang) => {
            const active = lang.code === selectedLanguageCode;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => {
                  onSelectLanguage(lang.code);
                  setCustomLangCode(lang.code);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang.name}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {['Todas', 'Esencial', 'Intermedio', 'Desafío'].map((diff) => {
            const active = difficultyFilter === diff;
            return (
              <button
                key={diff}
                type="button"
                onClick={() => setDifficultyFilter(diff)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {diff}
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-xs text-slate-500">
        Foco fonético en {activeLanguage.name}: {activeLanguage.phoneticFocus}
      </p>

      {/* Word Cards Grid — Unboxed Metadata, Clean Typography */}
      {filteredWords.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
          No hay palabras en este nivel de dificultad. Selecciona «Todas» o genera una palabra libre arriba.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredWords.map((entry) => {
            const isSelected = entry.id === activeWordId;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => onSelectWord(entry)}
                className={`text-left p-5 rounded-xl border transition-colors flex flex-col justify-between gap-4 cursor-pointer ${
                  isSelected
                    ? 'bg-sky-50/50 border-sky-500'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <span>{entry.difficulty}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{entry.category}</span>
                  </div>
                  <h3 className="text-xl font-semibold text-slate-900 font-display">
                    {entry.word}
                  </h3>
                  <p className="text-xs font-mono text-sky-700">{entry.ipa}</p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs">
                  <span className="text-slate-600 truncate">{entry.translation}</span>
                  <ArrowRight
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected ? 'text-sky-700' : 'text-slate-400'
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
