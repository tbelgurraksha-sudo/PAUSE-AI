import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { EvidenceItem, LanguageCode, ScanMode } from '../src/types/scam';
import type { DeterministicMessageResult } from './riskEngine';

const LANGUAGE_NAMES: Record<LanguageCode, string> = {
  en: 'English',
  kn: 'Kannada (ಕನ್ನಡ)',
  hi: 'Hindi (हिन्दी)',
  ta: 'Tamil (தமிழ்)',
  te: 'Telugu (తెలుగు)',
  ml: 'Malayalam (മലയാളം)',
  mr: 'Marathi (मराठी)',
  bn: 'Bengali (বাংলা)',
  gu: 'Gujarati (ગુજરાતી)',
  pa: 'Punjabi (ਪੰਜਾਬੀ)',
  or: 'Odia (ଓଡ଼ିଆ)',
  ur: 'Urdu (اردو)',
};

function getLanguageName(code?: LanguageCode): string {
  return (code && LANGUAGE_NAMES[code]) || 'English';
}

export interface GeminiMessageAnalysis {
  aiScore: number;
  category: string;
  explanation: string;
  manipulationSummary: string;
  evidence: EvidenceItem[];
  recommendations: string[];
  shouldTriggerPaymentPause: boolean;
}

export interface GeminiUrlAnalysis {
  aiScore: number;
  category: string;
  explanation: string;
  recommendations: string[];
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? 'Upstream Gemini AI request failed.');
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return 'Gemini AI is experiencing temporary high demand (503).';
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return 'Gemini AI quota limit was reached (429).';
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('403') || raw.includes('PERMISSION_DENIED')) {
    return 'Gemini API key was rejected or lacks permission (403).';
  }
  if (raw.includes('404') || raw.includes('NOT_FOUND')) {
    return 'Requested Gemini model was not found (404).';
  }
  if (raw.includes('timed out') || raw.includes('AbortError')) {
    return 'Gemini AI timed out while waiting for a response.';
  }
  return 'Gemini AI could not complete the request right now.';
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Gemini AI request timed out.')), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function generateStructuredJson(
  ai: GoogleGenAI,
  params: {
    contents: string;
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  }
) {
  try {
    return await withTimeout(
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
        },
      }),
      6500
    );
  } catch (primaryErr) {
    const raw = primaryErr instanceof Error ? primaryErr.message : String(primaryErr ?? '');
    const isTransient =
      raw.includes('503') ||
      raw.includes('429') ||
      raw.includes('UNAVAILABLE') ||
      raw.includes('RESOURCE_EXHAUSTED') ||
      raw.includes('timed out');
    if (!isTransient) {
      throw primaryErr;
    }
    return await withTimeout(
      ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
        },
      }),
      4500
    );
  }
}

export async function analyzeMessageWithGemini(params: {
  text: string;
  mode: ScanMode;
  language?: LanguageCode;
  sender?: string;
  subject?: string;
  deterministic: DeterministicMessageResult;
}): Promise<{ data: GeminiMessageAnalysis | null; error?: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      data: null,
      error: 'Gemini API key is not configured on the server (GEMINI_API_KEY). Showing built-in safety word checks only.',
    };
  }

  const { text, mode, language = 'en', sender, subject, deterministic } = params;
  const targetLanguage = getLanguageName(language);

  const systemInstruction = `You are PAUSE AI, a calm, friendly scam-prevention helper protecting everyday people, beginners, and elderly users from fraud.
Analyze the user's ORIGINAL ${mode} submission faithfully without altering its meaning for scams, social engineering, and psychological manipulation (fear, threats, urgency, authority impersonation, secrecy, OTP/PIN requests, banking/KYC fraud, fake investments, fake jobs, and financial pressure).

LANGUAGE & STYLE RULES:
1. Write "category", "explanation", "manipulationSummary", "evidence[].tactic", "evidence[].reason", and every item in "recommendations" in natural, simple, everyday ${targetLanguage}.
2. Use plain everyday words suitable for elderly readers. Avoid technical jargon (do NOT use terms like heuristics, phishing vector, social engineering framework, spoofing payload).
3. Keep each "evidence[].quote" as an EXACT verbatim snippet copied directly from the user's submitted content (do not translate the quote itself).
4. Never tell the user to click a suspicious link or call a phone number inside the suspicious message.
5. Give clear, practical safety advice (for example: do not share your OTP or PIN, hang up, call the official number printed on your bank card, or ask a trusted family member).
6. Keep explanation concise (2-4 clear sentences) and manipulationSummary concise (2-3 clear sentences).`;

  const promptPayload = JSON.stringify({
    mode,
    outputLanguage: targetLanguage,
    sender: sender || undefined,
    subject: subject || undefined,
    content: text.slice(0, 8000),
    ruleEngineSignals: deterministic.detectedPatterns.map((p) => ({
      label: p.label,
      matches: p.matches,
    })),
    emailHeaderFindings: deterministic.emailHeaderFindings,
  });

  try {
    const response = await generateStructuredJson(ai, {
      contents: `Analyze this original ${mode} submission for scam risk and write your report in ${targetLanguage}:\n${promptPayload}`,
      systemInstruction,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          aiScore: {
            type: Type.INTEGER,
            description: 'Risk score from 0 (completely safe) to 100 (definite scam).',
          },
          category: {
            type: Type.STRING,
            description: `Short everyday category name in ${targetLanguage}.`,
          },
          explanation: {
            type: Type.STRING,
            description: `Simple, clear explanation in ${targetLanguage} of why this message is risky or safe.`,
          },
          manipulationSummary: {
            type: Type.STRING,
            description: `Simple explanation in ${targetLanguage} of any emotional or time-pressure tricks found.`,
          },
          evidence: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                quote: { type: Type.STRING },
                tactic: { type: Type.STRING },
                reason: { type: Type.STRING },
                severity: { type: Type.STRING },
              },
            },
          },
          recommendations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          shouldTriggerPaymentPause: {
            type: Type.BOOLEAN,
            description: 'True if this message asks for money, OTP, banking action, gift cards, or investment transfers.',
          },
        },
        required: [
          'aiScore',
          'category',
          'explanation',
          'manipulationSummary',
          'evidence',
          'recommendations',
          'shouldTriggerPaymentPause',
        ],
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      return { data: null, error: 'Gemini returned an empty response.' };
    }

    const parsed = JSON.parse(rawText) as {
      aiScore?: number;
      category?: string;
      explanation?: string;
      manipulationSummary?: string;
      evidence?: Array<{ quote?: string; tactic?: string; reason?: string; severity?: string }>;
      recommendations?: string[];
      shouldTriggerPaymentPause?: boolean;
    };

    const normalizedEvidence: EvidenceItem[] = (parsed.evidence ?? [])
      .filter((e) => e.quote && e.reason)
      .slice(0, 8)
      .map((e) => ({
        quote: String(e.quote),
        tactic: String(e.tactic || 'Warning Sign'),
        reason: String(e.reason),
        severity: e.severity === 'high' || e.severity === 'low' ? e.severity : 'medium',
        source: 'gemini_ai',
      }));

    return {
      data: {
        aiScore: Math.max(0, Math.min(100, Math.round(Number(parsed.aiScore ?? deterministic.score)))),
        category: String(parsed.category || deterministic.primaryCategory),
        explanation: String(parsed.explanation || ''),
        manipulationSummary: String(parsed.manipulationSummary || ''),
        evidence: normalizedEvidence,
        recommendations: (parsed.recommendations ?? []).slice(0, 6).map(String),
        shouldTriggerPaymentPause: Boolean(parsed.shouldTriggerPaymentPause),
      },
    };
  } catch (err) {
    return { data: null, error: formatGeminiError(err) };
  }
}

export async function analyzeUrlWithGemini(params: {
  defangedUrl: string;
  hostname: string;
  heuristicScore: number;
  heuristicEvidence: EvidenceItem[];
  urlscanSummary: string;
  urlscanStatus: string;
  language?: LanguageCode;
}): Promise<{ data: GeminiUrlAnalysis | null; error?: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      data: null,
      error: 'Gemini API key is not configured on the server (GEMINI_API_KEY). Showing structural link checks only.',
    };
  }

  const targetLanguage = getLanguageName(params.language);

  const systemInstruction = `You are PAUSE AI, a calm, friendly website link safety helper for everyday people and elderly users.
You NEVER visit or open the suspicious URL. You evaluate only its domain structure, misspelled brand lookalikes, unusual subdomains, IP links, shorteners, and external scan status.
CRITICAL RULE: If urlscanStatus is "pending" or "unavailable", you MUST NOT claim the link is safe or verified. Clearly state it has not been verified safe even if the website address looks ordinary.
LANGUAGE RULE: Write "category", "explanation", and every item in "recommendations" in natural, simple, everyday ${targetLanguage} without technical jargon.`;

  try {
    const response = await generateStructuredJson(ai, {
      contents: `Inspect this defanged URL metadata and write your response in ${targetLanguage}:\n${JSON.stringify(params)}`,
      systemInstruction,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          aiScore: { type: Type.INTEGER },
          category: { type: Type.STRING },
          explanation: { type: Type.STRING },
          recommendations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['aiScore', 'category', 'explanation', 'recommendations'],
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      return { data: null, error: 'Gemini returned an empty response.' };
    }

    const parsed = JSON.parse(rawText) as {
      aiScore?: number;
      category?: string;
      explanation?: string;
      recommendations?: string[];
    };

    return {
      data: {
        aiScore: Math.max(0, Math.min(100, Math.round(Number(parsed.aiScore ?? params.heuristicScore)))),
        category: String(parsed.category || 'URL Inspection'),
        explanation: String(parsed.explanation || ''),
        recommendations: (parsed.recommendations ?? []).slice(0, 6).map(String),
      },
    };
  } catch (err) {
    return { data: null, error: formatGeminiError(err) };
  }
}

export interface VoiceTranscriptionResult {
  transcript: string | null;
  noSpeechDetected?: boolean;
  error?: string;
}

export interface GeminiVoiceAnalysis extends GeminiMessageAnalysis {
  confidence: 'High' | 'Medium' | 'Low';
  uncertaintyReason: string;
  detectedSpokenLanguage: string;
  identityDisclaimer: string;
}

export async function transcribeAudioWithGemini(params: {
  base64Audio: string;
  mimeType: string;
  languageHint?: LanguageCode;
}): Promise<VoiceTranscriptionResult> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      transcript: null,
      error: 'Gemini API key is not configured on the server. Speech transcription requires server AI credentials.',
    };
  }

  const hintName = getLanguageName(params.languageHint);
  const prompt = `Transcribe the spoken words in this audio recording verbatim into text in the original spoken language.
Supported languages include English, Kannada, Hindi, Tamil, Telugu, Malayalam, Marathi, Bengali, Gujarati, Punjabi, Odia, Urdu, and mixed speech (user UI language hint: ${hintName}).
Rules:
1. Return ONLY the exact words spoken, preserving sentences naturally with punctuation.
2. Do NOT translate, summarize, add commentary, or invent words that were not spoken.
3. If the audio is completely silent, contains only static/noise, or has no intelligible human speech, reply with literally: [NO_SPEECH]`;

  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: params.mimeType,
                data: params.base64Audio,
              },
            },
            { text: prompt },
          ],
        },
      }),
      8000
    );

    const raw = response.text?.trim() ?? '';
    if (!raw || raw === '[NO_SPEECH]' || raw.includes('[NO_SPEECH]')) {
      return {
        transcript: '',
        noSpeechDetected: true,
      };
    }

    return { transcript: raw };
  } catch (err) {
    return {
      transcript: null,
      error: formatGeminiError(err),
    };
  }
}

export async function analyzeVoiceTranscriptWithGemini(params: {
  transcript: string;
  language?: LanguageCode;
  deterministic: DeterministicMessageResult;
}): Promise<{ data: GeminiVoiceAnalysis | null; error?: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      data: null,
      error: 'Gemini API key is not configured on the server. Showing built-in safety word checks only.',
    };
  }

  const { transcript, language = 'en', deterministic } = params;
  const targetLanguage = getLanguageName(language);

  const systemInstruction = `You are PAUSE AI, a calm, friendly voice-call scam prevention helper for everyday people and elderly users.
Analyze the transcribed spoken call or voice note faithfully for ALL voice scam tactics:
1. Fake bank or government officials (RBI, CBI, police, customs, cyber cell, TRAI, IRS, FBI, bank fraud desk)
2. "Digital arrest" and police/legal threats (stay on video call, warrant, parcel with illegal items)
3. OTP, UPI PIN, ATM PIN, CVV, or password requests
4. Urgent payment demands (UPI transfer, QR scan to "receive" money, gift cards, crypto, bail/fee transfers)
5. Fake KYC, SIM card, electricity, or account-blocking threats
6. Remote access app installation requests (AnyDesk, TeamViewer, QuickSupport, APK downloads)
7. Lottery, prize, and guaranteed-return investment scams
8. Fear, secrecy, and emotional manipulation (do not tell family, do not hang up)

CRITICAL IDENTITY & HONESTY RULES:
- You MUST NEVER claim to identify a real caller, verify biometric voiceprints, or prove criminal identity from a voice recording. You only analyze the spoken words and pressure tactics.
- Write "category", "explanation", "manipulationSummary", "evidence[].tactic", "evidence[].reason", "uncertaintyReason", "identityDisclaimer", and every item in "recommendations" in natural, simple, everyday ${targetLanguage} without technical jargon.
- Keep each "evidence[].quote" as an EXACT verbatim suspicious sentence or phrase copied directly from the transcript (do not translate the quote itself).
- Assess "confidence" honestly as "High", "Medium", or "Low" based on how clear and complete the transcript words are, and explain any uncertainty in "uncertaintyReason" (for instance, short clip, background noise, or unclear words).
- In "identityDisclaimer", clearly state in ${targetLanguage} that this analysis checks only the spoken words and tactics and cannot identify the caller or prove anyone's identity.`;

  const payload = JSON.stringify({
    outputLanguage: targetLanguage,
    transcript: transcript.slice(0, 8000),
    ruleEngineSignals: deterministic.detectedPatterns.map((p) => ({
      label: p.label,
      matches: p.matches,
    })),
  });

  try {
    const response = await generateStructuredJson(ai, {
      contents: `Analyze this voice call transcript for scam tactics and respond in ${targetLanguage}:\n${payload}`,
      systemInstruction,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          aiScore: { type: Type.INTEGER },
          category: { type: Type.STRING },
          explanation: { type: Type.STRING },
          manipulationSummary: { type: Type.STRING },
          confidence: { type: Type.STRING },
          uncertaintyReason: { type: Type.STRING },
          detectedSpokenLanguage: { type: Type.STRING },
          identityDisclaimer: { type: Type.STRING },
          evidence: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                quote: { type: Type.STRING },
                tactic: { type: Type.STRING },
                reason: { type: Type.STRING },
                severity: { type: Type.STRING },
              },
            },
          },
          recommendations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          shouldTriggerPaymentPause: { type: Type.BOOLEAN },
        },
        required: [
          'aiScore',
          'category',
          'explanation',
          'manipulationSummary',
          'confidence',
          'uncertaintyReason',
          'detectedSpokenLanguage',
          'identityDisclaimer',
          'evidence',
          'recommendations',
          'shouldTriggerPaymentPause',
        ],
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      return { data: null, error: 'Gemini returned an empty voice analysis response.' };
    }

    const parsed = JSON.parse(rawText) as {
      aiScore?: number;
      category?: string;
      explanation?: string;
      manipulationSummary?: string;
      confidence?: string;
      uncertaintyReason?: string;
      detectedSpokenLanguage?: string;
      identityDisclaimer?: string;
      evidence?: Array<{ quote?: string; tactic?: string; reason?: string; severity?: string }>;
      recommendations?: string[];
      shouldTriggerPaymentPause?: boolean;
    };

    const normalizedEvidence: EvidenceItem[] = (parsed.evidence ?? [])
      .filter((e) => e.quote && e.reason)
      .slice(0, 10)
      .map((e) => ({
        quote: String(e.quote),
        tactic: String(e.tactic || 'Suspicious Call Line'),
        reason: String(e.reason),
        severity: e.severity === 'high' || e.severity === 'low' ? e.severity : 'medium',
        source: 'gemini_ai',
      }));

    const confRaw = String(parsed.confidence || 'Medium').toLowerCase();
    const confidence: 'High' | 'Medium' | 'Low' =
      confRaw === 'high' ? 'High' : confRaw === 'low' ? 'Low' : 'Medium';

    return {
      data: {
        aiScore: Math.max(0, Math.min(100, Math.round(Number(parsed.aiScore ?? deterministic.score)))),
        category: String(parsed.category || deterministic.primaryCategory),
        explanation: String(parsed.explanation || ''),
        manipulationSummary: String(parsed.manipulationSummary || ''),
        confidence,
        uncertaintyReason: String(
          parsed.uncertaintyReason ||
            'Automated speech-to-text can miss noisy or accented words; review the transcript below carefully.'
        ),
        detectedSpokenLanguage: String(parsed.detectedSpokenLanguage || 'Detected Speech'),
        identityDisclaimer: String(
          parsed.identityDisclaimer ||
            'PAUSE AI checks only the spoken words and scam tactics. It cannot identify a caller or prove criminal identity from a voice recording.'
        ),
        evidence: normalizedEvidence,
        recommendations: (parsed.recommendations ?? []).slice(0, 6).map(String),
        shouldTriggerPaymentPause: Boolean(parsed.shouldTriggerPaymentPause),
      },
    };
  } catch (err) {
    return { data: null, error: formatGeminiError(err) };
  }
}

