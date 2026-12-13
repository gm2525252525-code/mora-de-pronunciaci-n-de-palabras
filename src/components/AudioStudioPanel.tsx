import React, { useEffect, useRef, useState } from 'react';
import { Volume2, Gauge, Mic, Square, Play, RotateCcw, Loader2, Sparkles } from 'lucide-react';
import type { WordEntry } from '../types';
import {
  MicrophoneWavRecorder,
  computeEnvelopeFromWavBase64,
  type RecordedAudioResult,
} from '../utils/audioRecorder';

interface AudioStudioPanelProps {
  wordEntry: WordEntry;
  voiceName: string;
  isAnalyzing: boolean;
  onAudioRecorded: (result: RecordedAudioResult) => void;
  onError: (msg: string) => void;
}

interface CachedTts {
  url: string;
  envelope: number[];
}

export const AudioStudioPanel: React.FC<AudioStudioPanelProps> = ({
  wordEntry,
  voiceName,
  isAnalyzing,
  onAudioRecorded,
  onError,
}) => {
  const [ttsLoadingSpeed, setTtsLoadingSpeed] = useState<'normal' | 'slow' | null>(null);
  const [playingTrack, setPlayingTrack] = useState<'native-normal' | 'native-slow' | 'user' | null>(null);
  const [nativeEnvelope, setNativeEnvelope] = useState<number[]>(() =>
    Array.from({ length: 32 }, (_, i) => 0.22 + 0.45 * Math.abs(Math.sin(i * 0.45)))
  );

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [liveLevels, setLiveLevels] = useState<number[]>(() => new Array(28).fill(0.12));
  const [userRecording, setUserRecording] = useState<RecordedAudioResult | null>(null);

  const ttsCacheRef = useRef<Map<string, CachedTts>>(new Map());
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const recorderRef = useRef<MicrophoneWavRecorder | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);

  // Reset user recording preview when word changes
  useEffect(() => {
    setUserRecording((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    setPlayingTrack(null);
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current = null;
    }
  }, [wordEntry.id]);

  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (audioPlayerRef.current) audioPlayerRef.current.pause();
      ttsCacheRef.current.forEach((item) => URL.revokeObjectURL(item.url));
    };
  }, []);

  const stopAnyPlayback = () => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
      audioPlayerRef.current = null;
    }
    setPlayingTrack(null);
  };

  const playUrl = (url: string, track: 'native-normal' | 'native-slow' | 'user') => {
    stopAnyPlayback();
    const audio = new Audio(url);
    audioPlayerRef.current = audio;
    setPlayingTrack(track);
    audio.onended = () => setPlayingTrack(null);
    audio.onerror = () => {
      setPlayingTrack(null);
      onError('No se pudo reproducir el archivo de audio.');
    };
    audio.play().catch(() => {
      setPlayingTrack(null);
    });
  };

  const handlePlayNative = async (speed: 'normal' | 'slow') => {
    const cacheKey = `${wordEntry.id}::${wordEntry.word}::${speed}`;
    const cached = ttsCacheRef.current.get(cacheKey);
    if (cached) {
      setNativeEnvelope(cached.envelope);
      playUrl(cached.url, speed === 'normal' ? 'native-normal' : 'native-slow');
      return;
    }

    setTtsLoadingSpeed(speed);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: wordEntry.word,
          languageName: wordEntry.languageName,
          speed,
          voiceName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al sintetizar audio nativo.');
      }

      const binary = atob(data.audioBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: 'audio/wav' });
      const url = URL.createObjectURL(blob);
      const envelope = computeEnvelopeFromWavBase64(data.audioBase64, 32);

      ttsCacheRef.current.set(cacheKey, { url, envelope });
      setNativeEnvelope(envelope);
      playUrl(url, speed === 'normal' ? 'native-normal' : 'native-slow');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'No se pudo generar el audio nativo.');
    } finally {
      setTtsLoadingSpeed(null);
    }
  };

  const handleToggleRecording = async () => {
    if (isRecording) {
      await finishRecording();
      return;
    }

    stopAnyPlayback();
    try {
      const recorder = new MicrophoneWavRecorder();
      recorderRef.current = recorder;
      await recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);

      const startTs = Date.now();
      timerRef.current = window.setInterval(() => {
        const elapsed = (Date.now() - startTs) / 1000;
        setRecordSeconds(elapsed);
        if (elapsed >= 12) {
          void finishRecording();
        }
      }, 100);

      const tickWaveform = () => {
        if (recorderRef.current) {
          setLiveLevels(recorderRef.current.getLiveLevels(28));
          animFrameRef.current = requestAnimationFrame(tickWaveform);
        }
      };
      animFrameRef.current = requestAnimationFrame(tickWaveform);
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'Permite el acceso al micrófono para grabar tu pronunciación.'
      );
    }
  };

  const finishRecording = async () => {
    if (!recorderRef.current) return;
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (timerRef.current) window.clearInterval(timerRef.current);
    setIsRecording(false);
    setLiveLevels(new Array(28).fill(0.12));

    try {
      const result = await recorderRef.current.stop();
      recorderRef.current = null;
      setUserRecording((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return result;
      });
      onAudioRecorded(result);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'No se pudo procesar la grabación.');
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Track 1: Native Reference Audio */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-slate-500">Modelo de referencia</p>
            <h4 className="text-sm font-semibold text-slate-900">Voz nativa en {wordEntry.languageName}</h4>
          </div>
          {playingTrack?.startsWith('native') && (
            <span className="text-xs font-medium text-sky-700">Reproduciendo</span>
          )}
        </div>

        {/* Acoustic Envelope Visualizer */}
        <div
          className="h-14 flex items-center gap-[3px] px-2 bg-white border border-slate-200/80 rounded-lg"
          aria-hidden="true"
        >
          {nativeEnvelope.map((val, idx) => (
            <div
              key={idx}
              className={`flex-1 rounded-full transition-colors duration-150 ${
                playingTrack?.startsWith('native') ? 'bg-sky-600' : 'bg-slate-300'
              }`}
              style={{ height: `${Math.round(val * 82 + 12)}%` }}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handlePlayNative('normal')}
            disabled={ttsLoadingSpeed !== null || isRecording}
            className="flex-1 min-h-[42px] px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {ttsLoadingSpeed === 'normal' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
            <span>Escuchar normal</span>
          </button>

          <button
            type="button"
            onClick={() => handlePlayNative('slow')}
            disabled={ttsLoadingSpeed !== null || isRecording}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-medium hover:bg-slate-100 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {ttsLoadingSpeed === 'slow' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Gauge className="w-4 h-4" />
            )}
            <span>Modo lento</span>
          </button>
        </div>
      </div>

      {/* Track 2: User Microphone Recording */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-slate-500">Tu práctica</p>
            <h4 className="text-sm font-semibold text-slate-900">Grabación y análisis IA</h4>
          </div>
          {isRecording ? (
            <span className="text-xs font-mono font-medium text-red-600 tabular-nums">
              Grabando · {recordSeconds.toFixed(1)}s
            </span>
          ) : userRecording ? (
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {userRecording.durationSec.toFixed(1)}s
            </span>
          ) : null}
        </div>

        {/* Live Mic or Recorded Envelope */}
        <div
          className="h-14 flex items-center gap-[3px] px-2 bg-white border border-slate-200/80 rounded-lg"
          aria-hidden="true"
        >
          {(isRecording ? liveLevels : userRecording?.envelope ?? new Array(28).fill(0.14)).map(
            (val, idx) => (
              <div
                key={idx}
                className={`flex-1 rounded-full transition-colors duration-75 ${
                  isRecording
                    ? 'bg-red-500'
                    : userRecording
                      ? playingTrack === 'user'
                        ? 'bg-emerald-600'
                        : 'bg-sky-700/75'
                      : 'bg-slate-200'
                }`}
                style={{ height: `${Math.round(val * 82 + 12)}%` }}
              />
            )
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleRecording}
            disabled={isAnalyzing}
            className={`flex-1 min-h-[42px] px-4 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
              isRecording
                ? 'bg-red-600 text-white hover:bg-red-700'
                : 'bg-sky-600 text-white hover:bg-sky-700'
            }`}
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Analizando voz...</span>
              </>
            ) : isRecording ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Detener y evaluar</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" />
                <span>{userRecording ? 'Grabar de nuevo' : 'Grabar mi voz'}</span>
              </>
            )}
          </button>

          {userRecording && !isRecording && (
            <>
              <button
                type="button"
                onClick={() => playUrl(userRecording.url, 'user')}
                disabled={isAnalyzing}
                className="min-h-[42px] px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-medium hover:bg-slate-100 disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                title="Escuchar tu grabación"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Oír</span>
              </button>

              <button
                type="button"
                onClick={() => onAudioRecorded(userRecording)}
                disabled={isAnalyzing}
                className="min-h-[42px] px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-medium hover:bg-slate-100 disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                title="Volver a analizar esta grabación"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <Sparkles className="w-3.5 h-3.5 hidden sm:inline" />
                <span>Re-evaluar</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
