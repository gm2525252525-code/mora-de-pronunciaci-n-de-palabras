import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const apiKey = process.env.GEMINI_API_KEY;

const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for Gemini 3.8 TTS (speechMetadata & speechConfig require v1beta)
const ttsAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ALLOWED_TONGUE_ZONES = [
  'bilabial',
  'labiodental',
  'interdental',
  'alveolar',
  'palatal',
  'velar',
  'uvular',
  'glottal',
  'front_vowel',
  'central_vowel',
  'back_vowel',
] as const;

const ALLOWED_LIP_SHAPES = ['neutral', 'rounded', 'spread', 'pressed', 'tucked'] as const;
const ALLOWED_AIRFLOW_MODES = ['plosive', 'fricative', 'nasal', 'approximant', 'vowel'] as const;

function sanitizeErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'No se pudo autenticar con Gemini. Verifica la clave en Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Límite temporal de solicitudes alcanzado. Intenta de nuevo en unos segundos.',
    };
  }
  return {
    status: 500,
    message: raw || 'Error inesperado al procesar la solicitud de IA.',
  };
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Generate phonetic breakdown and articulatory guide for any custom word or phrase
  app.post('/api/word-guide', async (req, res) => {
    try {
      if (!apiKey) {
        return res.status(500).json({ error: 'GEMINI_API_KEY no configurada en el servidor.' });
      }

      const { word, languageCode, languageName } = req.body as {
        word?: string;
        languageCode?: string;
        languageName?: string;
      };

      const cleanWord = (word ?? '').trim();
      if (!cleanWord || cleanWord.length > 120) {
        return res.status(400).json({ error: 'Ingresa una palabra o frase corta válida (máx. 120 caracteres).' });
      }

      const targetLang = (languageName ?? 'Inglés').trim();
      const targetCode = (languageCode ?? 'en').trim();

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Analiza fonéticamente la palabra o frase "${cleanWord}" en el idioma ${targetLang} (código: ${targetCode}) para un estudiante hispanohablante.
Devuelve:
1. Transcripción AFI (IPA) precisa con marcador de acento.
2. Aproximación fonética intuitiva pensada para alguien que habla español (usa mayúsculas en la sílaba tónica, por ejemplo: "ZÓ-rou").
3. Traducción natural al español.
4. Dificultad estimada ("Esencial", "Intermedio" o "Desafío") y categoría breve (ej. "Vocabulario cotidiano", "Expresión idiomática", "Fonética avanzada").
5. Desglose silábico o por bloques fonéticos naturales (entre 1 y 6 segmentos), indicando para cada sílaba:
   - text: el fragmento escrito
   - ipa: su AFI
   - stressed: booleano si lleva acento principal
   - focusSound: el sonido clave en esa sílaba (ej. "/θ/ dental sorda")
   - mouthTip: consejo práctico corto de articulación en español
   - tongueZone: uno exacto de [${ALLOWED_TONGUE_ZONES.join(', ')}]
   - lipShape: uno exacto de [${ALLOWED_LIP_SHAPES.join(', ')}]
   - airflow: uno exacto de [${ALLOWED_AIRFLOW_MODES.join(', ')}]
   - voiced: booleano si vibran las cuerdas vocales en el sonido principal de la sílaba
6. Un foco articulatorio principal (articulatoryFocus) explicando el sonido más difícil para un hispanohablante: posición de la lengua, forma de los labios, flujo de aire, vibración de cuerdas vocales, error común en español y un micro-ejercicio práctico.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'Eres un fonetista clínico y profesor de idiomas experto en enseñanza de pronunciación para hispanohablantes. Responde siempre en español claro, preciso y sin jerga innecesaria.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              ipa: { type: Type.STRING },
              phoneticSpanish: { type: Type.STRING },
              translation: { type: Type.STRING },
              difficulty: { type: Type.STRING },
              category: { type: Type.STRING },
              syllables: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    text: { type: Type.STRING },
                    ipa: { type: Type.STRING },
                    stressed: { type: Type.BOOLEAN },
                    focusSound: { type: Type.STRING },
                    mouthTip: { type: Type.STRING },
                    tongueZone: { type: Type.STRING },
                    lipShape: { type: Type.STRING },
                    airflow: { type: Type.STRING },
                    voiced: { type: Type.BOOLEAN },
                  },
                  required: [
                    'text',
                    'ipa',
                    'stressed',
                    'focusSound',
                    'mouthTip',
                    'tongueZone',
                    'lipShape',
                    'airflow',
                    'voiced',
                  ],
                },
              },
              articulatoryFocus: {
                type: Type.OBJECT,
                properties: {
                  targetSound: { type: Type.STRING },
                  tonguePosition: { type: Type.STRING },
                  lipShape: { type: Type.STRING },
                  airflow: { type: Type.STRING },
                  vocalCords: { type: Type.STRING },
                  commonMistake: { type: Type.STRING },
                  quickDrill: { type: Type.STRING },
                },
                required: [
                  'targetSound',
                  'tonguePosition',
                  'lipShape',
                  'airflow',
                  'vocalCords',
                  'commonMistake',
                  'quickDrill',
                ],
              },
            },
            required: [
              'ipa',
              'phoneticSpanish',
              'translation',
              'difficulty',
              'category',
              'syllables',
              'articulatoryFocus',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());

      const normalizedDifficulty =
        parsed.difficulty === 'Esencial' || parsed.difficulty === 'Intermedio' || parsed.difficulty === 'Desafío'
          ? parsed.difficulty
          : 'Intermedio';

      const normalizedSyllables = Array.isArray(parsed.syllables)
        ? parsed.syllables.map((s: Record<string, unknown>) => ({
            text: String(s.text ?? cleanWord),
            ipa: String(s.ipa ?? ''),
            stressed: Boolean(s.stressed),
            focusSound: String(s.focusSound ?? ''),
            mouthTip: String(s.mouthTip ?? ''),
            tongueZone: (ALLOWED_TONGUE_ZONES as readonly string[]).includes(String(s.tongueZone))
              ? s.tongueZone
              : 'alveolar',
            lipShape: (ALLOWED_LIP_SHAPES as readonly string[]).includes(String(s.lipShape))
              ? s.lipShape
              : 'neutral',
            airflow: (ALLOWED_AIRFLOW_MODES as readonly string[]).includes(String(s.airflow))
              ? s.airflow
              : 'vowel',
            voiced: Boolean(s.voiced),
          }))
        : [];

      res.json({
        id: `custom-${Date.now()}`,
        word: cleanWord,
        languageCode: targetCode,
        languageName: targetLang,
        difficulty: normalizedDifficulty,
        category: String(parsed.category || 'Práctica personalizada'),
        ipa: String(parsed.ipa || ''),
        phoneticSpanish: String(parsed.phoneticSpanish || ''),
        translation: String(parsed.translation || ''),
        syllables: normalizedSyllables,
        articulatoryFocus: parsed.articulatoryFocus,
        isCustom: true,
      });
    } catch (err) {
      const { status, message } = sanitizeErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // Native audio model via Gemini 3.8 Flash Lite TTS
  app.post('/api/tts', async (req, res) => {
    try {
      if (!apiKey) {
        return res.status(500).json({ error: 'GEMINI_API_KEY no configurada en el servidor.' });
      }

      const { text, languageName, speed, voiceName } = req.body as {
        text?: string;
        languageName?: string;
        speed?: 'normal' | 'slow';
        voiceName?: string;
      };

      const cleanText = (text ?? '').trim();
      if (!cleanText || cleanText.length > 200) {
        return res.status(400).json({ error: 'Texto inválido para síntesis de voz.' });
      }

      const lang = (languageName ?? 'Inglés').trim();
      const validVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
      const chosenVoice = voiceName && validVoices.includes(voiceName) ? voiceName : 'Kore';

      const styleInstruction =
        speed === 'slow'
          ? `Native ${lang} pronunciation teacher speaking slowly, deliberately, and clearly with crisp enunciation of every syllable for a language student. Say only the target word or phrase naturally, with no extra commentary.`
          : `Natural, crisp native ${lang} speaker pronouncing the word or phrase clearly at conversational pace, with no extra commentary.`;

      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanText,
                speechMetadata: {
                  style: styleInstruction,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: chosenVoice },
            },
          },
        },
      });

      const audioBase64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!audioBase64) {
        return res.status(502).json({ error: 'El modelo de voz no devolvió audio.' });
      }

      res.json({
        audioBase64,
        mimeType: 'audio/wav',
      });
    } catch (err) {
      const { status, message } = sanitizeErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // Analyze recorded user audio against target word/phonemes using Gemini multimodal audio understanding
  app.post('/api/analyze-pronunciation', async (req, res) => {
    try {
      if (!apiKey) {
        return res.status(500).json({ error: 'GEMINI_API_KEY no configurada en el servidor.' });
      }

      const { audioBase64, mimeType, targetWord, targetIpa, languageName, syllables } = req.body as {
        audioBase64?: string;
        mimeType?: string;
        targetWord?: string;
        targetIpa?: string;
        languageName?: string;
        syllables?: string[];
      };

      if (!audioBase64 || !targetWord) {
        return res.status(400).json({ error: 'Se requiere el audio grabado y la palabra objetivo.' });
      }

      const cleanMime = mimeType && mimeType.startsWith('audio/') ? mimeType : 'audio/wav';
      const syllableList = Array.isArray(syllables) && syllables.length > 0 ? syllables.join(' · ') : targetWord;

      const audioPart = {
        inlineData: {
          mimeType: cleanMime,
          data: audioBase64,
        },
      };

      const promptPart = {
        text: `Escucha atentamente esta grabación de un estudiante hispanohablante intentando pronunciar:
- Palabra o frase objetivo: "${targetWord}"
- Idioma objetivo: ${languageName || 'Inglés'}
- Transcripción AFI esperada: ${targetIpa || 'N/A'}
- Sílabas a evaluar exactamente en orden: [${syllableList}]

Evalúa con rigor fonético pero tono pedagógico cercano:
1. Primero verifica si hay voz audible y qué dijo realmente el estudiante (heardTranscript). Si solo hay silencio, ruido o dijo otra palabra completamente distinta, indícalo con isSpeechDetected: false (si solo hay silencio/ruido) o puntaje acorde si dijo otra cosa.
2. Asigna puntuaciones realistas (0 a 100) para:
   - overallScore (puntuación global)
   - accuracyScore (precisión de fonemas/vocales/consonantes)
   - rhythmScore (acento tónico, duración vocálica y fluidez)
   - clarityScore (articulación y nitidez)
3. verdictLabel: etiqueta breve en español (ej. "Pronunciación muy natural", "Buen intento — afina el acento", "Ajusta los sonidos clave", "No se detectó voz clara").
4. syllableEvaluations: un elemento por cada sílaba de [${syllableList}], indicando status ("accurate" | "close" | "needs_work"), heardSound (qué sonido se percibió o qué faltó) y tip (ajuste breve de boca/lengua/aire).
5. personalizedTips: exactamente 3 consejos personalizados basados en lo escuchado en este audio concreto (title, diagnosis, exercise, articulatoryZone).
6. minimalPairDrill: un par mínimo o contraste útil para entrenar el error principal detectado (ej. "sheet / sheep" o "bat / bet").
7. coachSummary: resumen motivador y concreto de 1-2 oraciones en español.`,
      };

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts: [audioPart, promptPart] },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'Eres un entrenador experto de pronunciación y fonética acústica. Escuchas el audio real del usuario y das retroalimentación honesta, precisa y accionable en español.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isSpeechDetected: { type: Type.BOOLEAN },
              heardTranscript: { type: Type.STRING },
              overallScore: { type: Type.INTEGER },
              accuracyScore: { type: Type.INTEGER },
              rhythmScore: { type: Type.INTEGER },
              clarityScore: { type: Type.INTEGER },
              verdictLabel: { type: Type.STRING },
              syllableEvaluations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    syllable: { type: Type.STRING },
                    status: { type: Type.STRING },
                    heardSound: { type: Type.STRING },
                    tip: { type: Type.STRING },
                  },
                  required: ['syllable', 'status', 'heardSound', 'tip'],
                },
              },
              personalizedTips: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    diagnosis: { type: Type.STRING },
                    exercise: { type: Type.STRING },
                    articulatoryZone: { type: Type.STRING },
                  },
                  required: ['title', 'diagnosis', 'exercise', 'articulatoryZone'],
                },
              },
              minimalPairDrill: { type: Type.STRING },
              coachSummary: { type: Type.STRING },
            },
            required: [
              'isSpeechDetected',
              'heardTranscript',
              'overallScore',
              'accuracyScore',
              'rhythmScore',
              'clarityScore',
              'verdictLabel',
              'syllableEvaluations',
              'personalizedTips',
              'minimalPairDrill',
              'coachSummary',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const { status, message } = sanitizeErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Fonema Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
