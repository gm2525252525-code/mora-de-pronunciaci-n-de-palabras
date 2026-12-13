export type TongueZone =
  | 'bilabial'
  | 'labiodental'
  | 'interdental'
  | 'alveolar'
  | 'palatal'
  | 'velar'
  | 'uvular'
  | 'glottal'
  | 'front_vowel'
  | 'central_vowel'
  | 'back_vowel';

export type LipShape = 'neutral' | 'rounded' | 'spread' | 'pressed' | 'tucked';

export type AirflowMode = 'plosive' | 'fricative' | 'nasal' | 'approximant' | 'vowel';

export interface SyllableGuide {
  text: string;
  ipa: string;
  stressed: boolean;
  focusSound: string;
  mouthTip: string;
  tongueZone: TongueZone;
  lipShape: LipShape;
  airflow: AirflowMode;
  voiced: boolean;
}

export interface ArticulatoryFocus {
  targetSound: string;
  tonguePosition: string;
  lipShape: string;
  airflow: string;
  vocalCords: string;
  commonMistake: string;
  quickDrill: string;
}

export interface WordEntry {
  id: string;
  word: string;
  languageCode: string;
  languageName: string;
  difficulty: 'Esencial' | 'Intermedio' | 'Desafío';
  category: string;
  ipa: string;
  phoneticSpanish: string;
  translation: string;
  syllables: SyllableGuide[];
  articulatoryFocus: ArticulatoryFocus;
  isCustom?: boolean;
}

export interface SyllableEvaluation {
  syllable: string;
  status: 'accurate' | 'close' | 'needs_work';
  heardSound: string;
  tip: string;
}

export interface PersonalizedTip {
  title: string;
  diagnosis: string;
  exercise: string;
  articulatoryZone: string;
}

export interface PronunciationEvaluation {
  isSpeechDetected: boolean;
  heardTranscript: string;
  overallScore: number;
  accuracyScore: number;
  rhythmScore: number;
  clarityScore: number;
  verdictLabel: string;
  syllableEvaluations: SyllableEvaluation[];
  personalizedTips: PersonalizedTip[];
  minimalPairDrill: string;
  coachSummary: string;
}

export interface PracticeAttempt {
  id: string;
  timestamp: number;
  word: string;
  languageCode: string;
  languageName: string;
  ipa: string;
  overallScore: number;
  verdictLabel: string;
  topTip: string;
}

export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  voiceName: string;
  phoneticFocus: string;
}
