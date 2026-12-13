/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { CURATED_WORDS, LANGUAGES } from './data/words';
import type {
  LanguageOption,
  PracticeAttempt,
  PronunciationEvaluation,
  WordEntry,
} from './types';
import { VocalTractSimulator } from './components/VocalTractSimulator';
import { AudioStudioPanel } from './components/AudioStudioPanel';
import { CoachingFeedbackPanel } from './components/CoachingFeedbackPanel';
import { WordLibrarySection } from './components/WordLibrarySection';
import { PracticeHistorySection } from './components/PracticeHistorySection';
import type { RecordedAudioResult } from './utils/audioRecorder';
import { AlertTriangle, X } from 'lucide-react';

const STORAGE_CUSTOM_WORDS_KEY = 'fonema_studio_custom_words_v1';
const STORAGE_HISTORY_KEY = 'fonema_studio_history_v1';

export default function App() {
  const [customWords, setCustomWords] = useState<WordEntry[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CUSTOM_WORDS_KEY);
      return raw ? (JSON.parse(raw) as WordEntry[]) : [];
    } catch {
      return [];
    }
  });

  const [history, setHistory] = useState<PracticeAttempt[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
      return raw ? (JSON.parse(raw) as PracticeAttempt[]) : [];
    } catch {
      return [];
    }
  });

  const allWords = [...customWords, ...CURATED_WORDS];

  const [selectedLanguageCode, setSelectedLanguageCode] = useState<string>('en');
  const [activeWord, setActiveWord] = useState<WordEntry>(CURATED_WORDS[0]);
  const [selectedSyllableIndex, setSelectedSyllableIndex] = useState<number>(0);

  const [isAnalyzingAudio, setIsAnalyzingAudio] = useState(false);
  const [isGeneratingWord, setIsGeneratingWord] = useState(false);
  const [evaluation, setEvaluation] = useState<PronunciationEvaluation | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const customInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CUSTOM_WORDS_KEY, JSON.stringify(customWords.slice(0, 24)));
    } catch {
      // Ignore storage quota errors
    }
  }, [customWords]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(history.slice(0, 30)));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  const activeLanguage =
    LANGUAGES.find((l) => l.code === activeWord.languageCode) ?? LANGUAGES[0];

  const safeSyllableIndex = Math.min(
    selectedSyllableIndex,
    Math.max(0, activeWord.syllables.length - 1)
  );
  const currentSyllable = activeWord.syllables[safeSyllableIndex] ?? {
    text: activeWord.word,
    ipa: activeWord.ipa,
    stressed: true,
    focusSound: activeWord.articulatoryFocus.targetSound,
    mouthTip: activeWord.articulatoryFocus.tonguePosition,
    tongueZone: 'alveolar' as const,
    lipShape: 'neutral' as const,
    airflow: 'vowel' as const,
    voiced: true,
  };

  const handleSelectWord = (word: WordEntry) => {
    setActiveWord(word);
    setSelectedLanguageCode(word.languageCode);
    const stressedIdx = word.syllables.findIndex((s) => s.stressed);
    setSelectedSyllableIndex(stressedIdx >= 0 ? stressedIdx : 0);
    setEvaluation(null);
    setErrorBanner(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectLanguage = (code: string) => {
    setSelectedLanguageCode(code);
    const firstInLang = allWords.find((w) => w.languageCode === code);
    if (firstInLang && activeWord.languageCode !== code) {
      handleSelectWord(firstInLang);
    }
  };

  const handleCreateCustomWord = async (wordText: string, language: LanguageOption) => {
    setIsGeneratingWord(true);
    setErrorBanner(null);
    try {
      const res = await fetch('/api/word-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: wordText,
          languageCode: language.code,
          languageName: language.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo generar la guía fonética.');
      }

      const newEntry = data as WordEntry;
      setCustomWords((prev) => [newEntry, ...prev.filter((w) => w.word.toLowerCase() !== newEntry.word.toLowerCase() || w.languageCode !== newEntry.languageCode)]);
      setActiveWord(newEntry);
      setSelectedLanguageCode(newEntry.languageCode);
      const stressedIdx = newEntry.syllables.findIndex((s) => s.stressed);
      setSelectedSyllableIndex(stressedIdx >= 0 ? stressedIdx : 0);
      setEvaluation(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Error al analizar la palabra.');
    } finally {
      setIsGeneratingWord(false);
    }
  };

  const handleAudioRecorded = async (recorded: RecordedAudioResult) => {
    setIsAnalyzingAudio(true);
    setErrorBanner(null);
    try {
      const res = await fetch('/api/analyze-pronunciation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: recorded.base64,
          mimeType: recorded.mimeType,
          targetWord: activeWord.word,
          targetIpa: activeWord.ipa,
          languageName: activeWord.languageName,
          syllables: activeWord.syllables.map((s) => s.text),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al evaluar la grabación.');
      }

      const result = data as PronunciationEvaluation;
      setEvaluation(result);

      const attempt: PracticeAttempt = {
        id: `att-${Date.now()}`,
        timestamp: Date.now(),
        word: activeWord.word,
        languageCode: activeWord.languageCode,
        languageName: activeWord.languageName,
        ipa: activeWord.ipa,
        overallScore: result.overallScore,
        verdictLabel: result.verdictLabel,
        topTip: result.personalizedTips?.[0]?.title ?? result.coachSummary,
      };
      setHistory((prev) => [attempt, ...prev].slice(0, 30));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'No se pudo analizar tu pronunciación.');
    } finally {
      setIsAnalyzingAudio(false);
    }
  };

  const handlePracticeAgainFromHistory = (wordText: string, languageCode: string) => {
    const existing = allWords.find(
      (w) => w.word.toLowerCase() === wordText.toLowerCase() && w.languageCode === languageCode
    );
    if (existing) {
      handleSelectWord(existing);
      return;
    }
    const lang = LANGUAGES.find((l) => l.code === languageCode) ?? LANGUAGES[0];
    void handleCreateCustomWord(wordText, lang);
  };

  const scrollToCustomInput = () => {
    customInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => customInputRef.current?.focus(), 350);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 exact zones separated by gap-8 */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#laboratorio"
            className="text-xl font-semibold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0"
          >
            Fonema Studio
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#laboratorio"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Laboratorio
            </a>
            <a
              href="#articulacion"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Articulación
            </a>
            <a
              href="#biblioteca"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Biblioteca
            </a>
            <a
              href="#historial"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Historial
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={scrollToCustomInput}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Palabra libre
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        {errorBanner && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-sm text-red-800"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{errorBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              aria-label="Cerrar aviso"
              className="p-1 rounded hover:bg-red-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Language Quick Switcher Bar */}
        <section id="laboratorio" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
              {LANGUAGES.map((lang) => {
                const isSelected = lang.code === activeWord.languageCode;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => handleSelectLanguage(lang.code)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lang.name}
                  </button>
                );
              })}
            </div>

            <p className="text-xs text-slate-500">
              {activeLanguage.nativeName} · Toca cualquier sílaba para inspeccionar su articulación
            </p>
          </div>

          {/* Two-Zone Educational Sandbox Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left Zone (7 cols ~60%): Interactive Word Stage & Audio Studio */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-8">
              <div className="space-y-6">
                {/* Clean unboxed metadata header */}
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-medium text-slate-800">{activeWord.languageName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeWord.difficulty}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeWord.category}</span>
                </div>

                {/* Display Word + IPA + Spanish Approximation */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-4">
                    <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 font-display">
                      {activeWord.word}
                    </h1>
                    <span className="text-lg sm:text-xl font-mono text-sky-700">
                      {activeWord.ipa}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600">
                    <span>
                      Lectura aproximada:{' '}
                      <strong className="font-semibold text-slate-900">
                        {activeWord.phoneticSpanish}
                      </strong>
                    </span>
                    <span>
                      Significado:{' '}
                      <strong className="font-medium text-slate-800">
                        {activeWord.translation}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Interactive Syllable Stepper */}
                <div className="space-y-2.5 pt-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Desglose silábico interactivo</span>
                    <span>Sílaba acentuada resaltada</span>
                  </div>

                  <div className="flex flex-wrap items-stretch gap-2.5">
                    {activeWord.syllables.map((syl, idx) => {
                      const isActive = idx === safeSyllableIndex;
                      return (
                        <button
                          key={`${syl.text}-${idx}`}
                          type="button"
                          onClick={() => setSelectedSyllableIndex(idx)}
                          className={`min-w-[88px] px-4 py-3 rounded-xl border text-left transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-sky-600 border-sky-600 text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-900 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-lg font-semibold font-display">
                              {syl.text}
                            </span>
                            {syl.stressed && (
                              <span
                                className={`text-[11px] font-mono ${
                                  isActive ? 'text-sky-100' : 'text-sky-700'
                                }`}
                              >
                                ˈtónica
                              </span>
                            )}
                          </div>
                          <p
                            className={`text-xs font-mono mt-0.5 ${
                              isActive ? 'text-sky-100' : 'text-slate-500'
                            }`}
                          >
                            {syl.ipa}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Audio Comparison Studio */}
              <div className="pt-2 border-t border-slate-100">
                <AudioStudioPanel
                  wordEntry={activeWord}
                  voiceName={activeLanguage.voiceName}
                  isAnalyzing={isAnalyzingAudio}
                  onAudioRecorded={handleAudioRecorded}
                  onError={setErrorBanner}
                />
              </div>
            </div>

            {/* Right Zone (5 cols ~40%): Interactive Articulatory Simulator */}
            <div id="articulacion" className="lg:col-span-5 flex flex-col">
              <VocalTractSimulator syllable={currentSyllable} word={activeWord.word} />
            </div>
          </div>
        </section>

        {/* AI Coaching Feedback Section */}
        <CoachingFeedbackPanel
          evaluation={evaluation}
          isAnalyzing={isAnalyzingAudio}
          onSelectSyllableIndex={(idx) => {
            if (idx >= 0 && idx < activeWord.syllables.length) {
              setSelectedSyllableIndex(idx);
            }
          }}
        />

        {/* Articulatory Reference Summary for the Full Word */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">
              Clave fonética de «{activeWord.word}» para hispanohablantes
            </h2>
            <span className="text-xs font-mono text-sky-700">
              {activeWord.articulatoryFocus.targetSound}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
            <div className="space-y-1">
              <h3 className="text-xs font-semibold text-slate-500">Error frecuente al hablar</h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                {activeWord.articulatoryFocus.commonMistake}
              </p>
            </div>
            <div className="space-y-1">
              <h3 className="text-xs font-semibold text-slate-500">Mecánica recomendada</h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                {activeWord.articulatoryFocus.tonguePosition}{' '}
                {activeWord.articulatoryFocus.airflow}
              </p>
            </div>
            <div className="space-y-1">
              <h3 className="text-xs font-semibold text-slate-500">Micro-ejercicio rápido</h3>
              <p className="text-sm text-slate-800 font-medium leading-relaxed">
                {activeWord.articulatoryFocus.quickDrill}
              </p>
            </div>
          </div>
        </section>

        {/* Multilingual Word Library + Custom Word Analyzer */}
        <WordLibrarySection
          languages={LANGUAGES}
          words={allWords}
          activeWordId={activeWord.id}
          selectedLanguageCode={selectedLanguageCode}
          onSelectLanguage={handleSelectLanguage}
          onSelectWord={handleSelectWord}
          onCreateCustomWord={handleCreateCustomWord}
          isGeneratingWord={isGeneratingWord}
          customInputRef={customInputRef}
        />

        {/* Local Practice History */}
        <PracticeHistorySection
          history={history}
          onPracticeAgain={handlePracticeAgainFromHistory}
          onClearHistory={() => setHistory([])}
        />
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>Fonema Studio · Laboratorio de pronunciación multilingüe</span>
          <span>Audio nativo y diagnóstico fonético asistido por IA</span>
        </div>
      </footer>
    </div>
  );
}
