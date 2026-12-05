import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import type {
  AnalysisReport,
  EvidenceItem,
  HealthResponse,
  LanguageCode,
  RiskLevel,
  ScanMode,
} from '../src/types/scam';
import {
  analyzeMessageWithGemini,
  analyzeUrlWithGemini,
  analyzeVoiceTranscriptWithGemini,
  transcribeAudioWithGemini,
} from './geminiAnalyzer';
import { analyzeMessageDeterministic } from './riskEngine';
import { checkUrlScanOptional, deriveUrlRiskLevel, inspectUrlHeuristics, validateAndNormalizeUrl } from './urlEngine';

const ALLOWED_LANGUAGES: LanguageCode[] = [
  'en',
  'kn',
  'hi',
  'ta',
  'te',
  'ml',
  'mr',
  'bn',
  'gu',
  'pa',
  'or',
  'ur',
];

function parseLanguage(raw: unknown): LanguageCode {
  return typeof raw === 'string' && ALLOWED_LANGUAGES.includes(raw as LanguageCode)
    ? (raw as LanguageCode)
    : 'en';
}

type NodeReq = IncomingMessage & { body?: unknown; query?: Record<string, unknown> };
type NodeRes = ServerResponse;

function sendJson(res: NodeRes, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(
  req: NodeReq,
  maxBytes: number = 64 * 1024
): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    if (Array.isArray(req.body)) {
      throw new Error('Invalid JSON object body.');
    }
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body) as Record<string, unknown>;
  }

  return await new Promise<Record<string, unknown>>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;

    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        const limitErr = new Error(
          maxBytes > 1024 * 1024
            ? `Audio upload exceeds ${(maxBytes / (1024 * 1024)).toFixed(1)} MB request limit.`
            : 'Request payload exceeds 64 KB limit.'
        ) as Error & { statusCode?: number };
        limitErr.statusCode = 413;
        reject(limitErr);
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(new Error('Invalid JSON object body.'));
          return;
        }
        resolve(parsed as Record<string, unknown>);
      } catch {
        reject(new Error('Malformed JSON request body.'));
      }
    });
    req.on('error', () => reject(new Error('Failed to read request body.')));
  });
}

function scoreToRiskLevel(score: number): RiskLevel {
  if (score >= 80) return 'Critical Scam';
  if (score >= 58) return 'High Risk';
  if (score >= 34) return 'Suspicious';
  if (score >= 16) return 'Caution';
  return 'Low Risk';
}

function mergeEvidence(primary: EvidenceItem[], secondary: EvidenceItem[]): EvidenceItem[] {
  const merged: EvidenceItem[] = [];
  const seen = new Set<string>();
  for (const item of [...primary, ...secondary]) {
    const key = item.quote.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  return merged.slice(0, 14);
}

function buildDeterministicExplanation(score: number, patternsCount: number, mode: ScanMode): string {
  if (patternsCount === 0) {
    return `No common scam phrases were matched by our local rule engine in this ${mode}. Still pause and verify who sent it before sharing personal details or sending money.`;
  }
  if (score >= 58) {
    return `Multiple high-risk fraud signals were detected in this ${mode}. Do not reply, click any links, share codes, or transfer money until you verify through an official channel.`;
  }
  return `Some warning signs appeared in this ${mode}. Double-check the sender independently before taking any action.`;
}

function buildDeterministicRecommendations(params: {
  shouldTriggerPaymentPause: boolean;
  hasUrls: boolean;
  hasOtp: boolean;
}): string[] {
  const recs: string[] = [];
  if (params.shouldTriggerPaymentPause) {
    recs.push('Stop before paying or transferring money. Complete the Before You Pay check first.');
  }
  if (params.hasOtp) {
    recs.push('Never share one-time codes (OTP), PINs, passwords, or remote access with anyone.');
  }
  if (params.hasUrls) {
    recs.push('Do not tap any links inside the message. Visit the company website by typing it yourself.');
  }
  recs.push('Verify directly using the official phone number on the back of your bank card or official bill.');
  recs.push('If you feel rushed or pressured to keep it secret, hang up or stop replying immediately.');
  return recs;
}

export async function handleHealth(req: NodeReq, res: NodeRes): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed. Use GET.' });
    return;
  }

  const geminiConfigured = Boolean(
    process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY'
  );
  const urlscanConfigured = Boolean(process.env.URLSCAN_API_KEY?.trim());
  const supabaseConfigured = Boolean(
    process.env.VITE_SUPABASE_URL?.trim() && process.env.VITE_SUPABASE_ANON_KEY?.trim()
  );

  const payload: HealthResponse = {
    status: 'ok',
    service: 'PAUSE AI',
    timestamp: new Date().toISOString(),
    capabilities: {
      gemini: geminiConfigured,
      urlscan: urlscanConfigured,
      supabase: supabaseConfigured,
    },
  };

  sendJson(res, 200, payload);
}

export async function handleAnalyzeMessage(req: NodeReq, res: NodeRes): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request body.' });
    return;
  }

  const rawText = typeof body.text === 'string' ? body.text.trim() : '';
  const rawMode = typeof body.mode === 'string' ? body.mode : 'message';
  const language = parseLanguage(body.language);
  const sender = typeof body.sender === 'string' ? body.sender.trim().slice(0, 320) : '';
  const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 320) : '';

  const allowedModes: ScanMode[] = ['message', 'email', 'manipulation'];
  const mode: ScanMode = allowedModes.includes(rawMode as ScanMode) ? (rawMode as ScanMode) : 'message';

  if (!rawText) {
    sendJson(res, 400, { error: 'Please paste a message or email body to analyze.' });
    return;
  }
  if (rawText.length > 15000) {
    sendJson(res, 400, { error: 'Message exceeds the 15,000-character limit.' });
    return;
  }

  const deterministic = analyzeMessageDeterministic({
    text: rawText,
    mode,
    sender,
    subject,
  });

  const geminiResult = await analyzeMessageWithGemini({
    text: rawText,
    mode,
    language,
    sender,
    subject,
    deterministic,
  });

  let finalScore = deterministic.score;
  let category = deterministic.primaryCategory;
  let explanation = buildDeterministicExplanation(deterministic.score, deterministic.detectedPatterns.length, mode);
  let manipulationSummary =
    deterministic.detectedPatterns.length > 0
      ? `Built-in safety check flagged ${deterministic.detectedPatterns.map((p) => p.label.toLowerCase()).join(', ')}.`
      : 'No strong pressure or scam words were matched by the built-in safety check.';
  let evidence = deterministic.evidence;
  let recommendations = buildDeterministicRecommendations({
    shouldTriggerPaymentPause: deterministic.shouldTriggerPaymentPause,
    hasUrls: deterministic.extractedUrls.length > 0,
    hasOtp: deterministic.detectedPatterns.some((p) => p.key === 'otp_pin_requests'),
  });
  let shouldTriggerPaymentPause = deterministic.shouldTriggerPaymentPause;

  if (geminiResult.data) {
    const ai = geminiResult.data;
    const blended = Math.round(deterministic.score * 0.35 + ai.aiScore * 0.65);
    finalScore = Math.max(blended, deterministic.score >= 70 ? deterministic.score : blended);
    finalScore = Math.max(0, Math.min(100, finalScore));
    category = ai.category || category;
    explanation = ai.explanation || explanation;
    manipulationSummary = ai.manipulationSummary || manipulationSummary;
    evidence = mergeEvidence(deterministic.evidence, ai.evidence);
    if (ai.recommendations.length > 0) {
      recommendations = ai.recommendations;
    }
    shouldTriggerPaymentPause = shouldTriggerPaymentPause || ai.shouldTriggerPaymentPause || finalScore >= 58;
  }

  const wordCount = rawText.split(/\s+/).filter(Boolean).length;
  const modeLabel = mode === 'email' ? 'Email' : mode === 'manipulation' ? 'Text' : 'Message';
  const report: AnalysisReport = {
    id: crypto.randomUUID(),
    mode,
    language,
    translationFallback: language !== 'en' && !geminiResult.data,
    timestamp: new Date().toISOString(),
    score: finalScore,
    riskLevel: scoreToRiskLevel(finalScore),
    category,
    explanation,
    manipulationSummary,
    evidence,
    tactics: deterministic.tactics,
    detectedPatterns: deterministic.detectedPatterns,
    recommendations,
    shouldTriggerPaymentPause,
    aiStatus: geminiResult.data ? 'verified' : 'error',
    aiError: geminiResult.error,
    extractedUrls: deterministic.extractedUrls,
    privacyPreview: `${modeLabel} · ${wordCount}w · ${category}`,
  };

  sendJson(res, 200, report);
}

export async function handleAnalyzeUrl(req: NodeReq, res: NodeRes): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request body.' });
    return;
  }

  const rawUrl = typeof body.url === 'string' ? body.url : '';
  const language = parseLanguage(body.language);
  const externalScanConsent = body.externalScanConsent === true;
  const validated = validateAndNormalizeUrl(rawUrl);
  if (!validated.valid || !validated.normalizedUrl || !validated.defangedUrl || !validated.hostname) {
    sendJson(res, 400, { error: validated.error || 'Invalid URL provided.' });
    return;
  }

  const heuristics = inspectUrlHeuristics(validated);
  const urlscan = await checkUrlScanOptional(
    validated.normalizedUrl,
    validated.hostname,
    externalScanConsent
  );

  let combinedScore = heuristics.score;
  if (urlscan.status === 'malicious') {
    combinedScore = Math.max(combinedScore, 88);
  }

  const geminiResult = await analyzeUrlWithGemini({
    defangedUrl: validated.defangedUrl,
    hostname: validated.hostname,
    heuristicScore: combinedScore,
    heuristicEvidence: heuristics.evidence,
    urlscanSummary: urlscan.verdictSummary ?? '',
    urlscanStatus: urlscan.status,
    language,
  });

  if (geminiResult.data) {
    const ai = geminiResult.data;
    const aiFlaggedRisk = /phish|scam|fraud|malicious|suspicious|impersonat|fake/i.test(ai.category);
    if (heuristics.score > 0 || aiFlaggedRisk) {
      combinedScore = Math.max(
        combinedScore,
        Math.round(combinedScore * 0.45 + ai.aiScore * 0.55)
      );
    } else {
      combinedScore = Math.min(25, Math.max(combinedScore, 22));
    }
  }

  // Never let an unverified link score appear deceptively "0 safe" when external check is unavailable/pending
  if ((urlscan.status === 'pending' || urlscan.status === 'unavailable') && combinedScore < 20) {
    combinedScore = Math.max(combinedScore, 22);
  }

  combinedScore = Math.max(0, Math.min(100, combinedScore));
  const riskLevel = deriveUrlRiskLevel(heuristics.score, combinedScore, urlscan);

  let fallbackExplanation =
    heuristics.evidence.length > 0
      ? `This link triggered ${heuristics.evidence.length} warning sign(s) (${heuristics.category}). Do not open it or enter any passwords.`
      : 'No obvious tricks were spotted in the web address itself, but looking normal never proves a link is safe.';
  if (urlscan.status === 'pending') {
    fallbackExplanation += ' A private outside safety check is still running; treat this link as UNVERIFIED.';
  } else if (urlscan.reason === 'consent_not_given') {
    fallbackExplanation +=
      ' External URLScan check was not run because consent was not selected. Unchecked links are labeled UNVERIFIED.';
  } else if (urlscan.status === 'unavailable') {
    fallbackExplanation +=
      ' External URLScan was unavailable, so this link remains UNVERIFIED.';
  }

  const fallbackRecommendations = [
    'Do not open unfamiliar links directly from texts, emails, or chats.',
    'If this claims to be a bank, delivery service, or store, open a new browser tab and type the official website yourself.',
    ...(urlscan.status === 'pending' || urlscan.status === 'unavailable'
      ? ['Because outside verification is incomplete, never assume this link is safe.']
      : []),
    'Never enter passwords, bank logins, or OTP codes on a linked page.',
  ];

  const category =
    geminiResult.data?.category ||
    (riskLevel === 'Unverified'
      ? 'Unverified Link — Never Assumed Safe'
      : heuristics.isBankingPhish
        ? 'Possible Fake Banking Website'
        : heuristics.category);

  const report: AnalysisReport = {
    id: crypto.randomUUID(),
    mode: 'url',
    language,
    translationFallback: language !== 'en' && !geminiResult.data,
    timestamp: new Date().toISOString(),
    score: combinedScore,
    riskLevel,
    category,
    explanation: geminiResult.data?.explanation || fallbackExplanation,
    manipulationSummary:
      heuristics.evidence.length > 0
        ? 'Suspicious link tricks often mimic familiar banks, hide behind short links, or use misleading letters.'
        : 'Always check who sent a link before opening it; ordinary-looking links can still be unsafe.',
    evidence: heuristics.evidence,
    tactics: {
      fear: 0,
      threats: 0,
      urgency: 0,
      authority: heuristics.evidence.some(
        (e) =>
          e.tactic.includes('Impersonation') ||
          e.tactic.includes('Misspelled') ||
          e.tactic.includes('Banking')
      )
        ? 80
        : 0,
      secrecy: heuristics.isShortener ? 55 : 0,
      financialPressure: heuristics.score >= 50 || heuristics.isBankingPhish ? 70 : 0,
    },
    detectedPatterns: [],
    recommendations:
      geminiResult.data?.recommendations && geminiResult.data.recommendations.length > 0
        ? geminiResult.data.recommendations
        : fallbackRecommendations,
    shouldTriggerPaymentPause: combinedScore >= 55 || heuristics.isBankingPhish,
    aiStatus: geminiResult.data ? 'verified' : 'error',
    aiError: geminiResult.error,
    urlDetails: {
      normalizedUrl: validated.normalizedUrl,
      defangedUrl: validated.defangedUrl,
      hostname: validated.hostname,
      protocol: validated.protocol ?? 'https:',
      isShortener: heuristics.isShortener,
      urlscan,
    },
    privacyPreview: `${validated.hostname} · ${category}`,
  };

  sendJson(res, 200, report);
}

export async function handleUrlScanStatus(req: NodeReq, res: NodeRes): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed. Use GET.' });
    return;
  }

  const apiKey = process.env.URLSCAN_API_KEY?.trim();
  if (!apiKey) {
    sendJson(res, 200, { status: 'unavailable', verdictSummary: 'URLScan is not configured.' });
    return;
  }

  const rawUrl = req.url || '';
  const queryId =
    (typeof req.query?.id === 'string' ? req.query.id : '') ||
    new URL(rawUrl, 'http://localhost').searchParams.get('id') ||
    '';

  if (!/^[a-zA-Z0-9-]{8,64}$/.test(queryId)) {
    sendJson(res, 400, { error: 'Invalid scan ID.' });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const resultRes = await fetch(`https://urlscan.io/api/v1/result/${encodeURIComponent(queryId)}/`, {
      headers: { 'API-Key': apiKey },
      signal: controller.signal,
    });

    if (resultRes.status === 404) {
      sendJson(res, 200, {
        status: 'pending',
        scanId: queryId,
        verdictSummary: 'URLScan is still analyzing the page.',
      });
      return;
    }

    if (!resultRes.ok) {
      sendJson(res, 200, {
        status: 'unavailable',
        scanId: queryId,
        verdictSummary: `URLScan status check returned HTTP ${resultRes.status}.`,
      });
      return;
    }

    const data = (await resultRes.json()) as {
      verdicts?: { overall?: { malicious?: boolean } };
    };
    const malicious = Boolean(data.verdicts?.overall?.malicious);
    sendJson(res, 200, {
      status: malicious ? 'malicious' : 'verified_clean',
      scanId: queryId,
      reportUrl: `https://urlscan.io/result/${queryId}/`,
      verdictSummary: malicious
        ? 'URLScan flagged this URL as malicious.'
        : 'URLScan completed with no malicious flags.',
      checkedAt: new Date().toISOString(),
    });
  } catch {
    sendJson(res, 200, {
      status: 'pending',
      scanId: queryId,
      verdictSummary: 'URLScan result is still pending.',
    });
  } finally {
    clearTimeout(timeout);
  }
}

const MAX_RAW_AUDIO_BYTES = 3 * 1024 * 1024; // 3 MB raw audio (fits Vercel 4.5 MB JSON limit)
const MAX_VOICE_JSON_BYTES = 4500 * 1024;

function normalizeAudioMimeType(rawMime: unknown): string | null {
  if (typeof rawMime !== 'string') return null;
  const base = rawMime.split(';')[0].trim().toLowerCase();
  const map: Record<string, string> = {
    'audio/mpeg': 'audio/mp3',
    'audio/mp3': 'audio/mp3',
    'audio/wav': 'audio/wav',
    'audio/x-wav': 'audio/wav',
    'audio/wave': 'audio/wav',
    'audio/mp4': 'audio/mp4',
    'audio/m4a': 'audio/mp4',
    'audio/x-m4a': 'audio/mp4',
    'audio/aac': 'audio/aac',
    'audio/ogg': 'audio/ogg',
    'audio/webm': 'audio/webm',
    'audio/flac': 'audio/flac',
    'video/webm': 'audio/webm',
  };
  return map[base] || null;
}

export async function handleAnalyzeVoice(req: NodeReq, res: NodeRes): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req, MAX_VOICE_JSON_BYTES);
  } catch (err) {
    const status = (err as { statusCode?: number })?.statusCode === 413 ? 413 : 400;
    sendJson(res, status, { error: err instanceof Error ? err.message : 'Invalid request body.' });
    return;
  }

  const language = parseLanguage(body.language);
  const rawTranscriptOverride =
    typeof body.transcriptText === 'string' ? body.transcriptText.trim() : '';

  const defaultIdentityDisclaimer =
    'PAUSE AI checks only the spoken words and scam pressure tactics. It never identifies a caller or proves criminal identity from their voice.';

  let transcript = '';
  let normalizedMime = normalizeAudioMimeType(body.mimeType) || 'audio/wav';
  let audioSource: 'uploaded_file' | 'microphone_recording' | 'transcript_recheck' =
    body.audioSource === 'microphone_recording' ? 'microphone_recording' : 'uploaded_file';

  if (rawTranscriptOverride) {
    if (rawTranscriptOverride.length > 15000) {
      sendJson(res, 400, { error: 'Transcript exceeds the 15,000-character limit.' });
      return;
    }
    transcript = rawTranscriptOverride;
    audioSource = 'transcript_recheck';
  } else {
    const rawMime = typeof body.mimeType === 'string' ? body.mimeType : '';
    const checkedMime = normalizeAudioMimeType(rawMime);
    if (!checkedMime) {
      sendJson(res, 400, {
        error:
          'Unsupported audio format. Please upload or record MP3, WAV, M4A, OGG, WEBM, AAC, or FLAC audio.',
      });
      return;
    }
    normalizedMime = checkedMime;

    let rawBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    if (rawBase64.startsWith('data:')) {
      const commaIdx = rawBase64.indexOf(',');
      rawBase64 = commaIdx >= 0 ? rawBase64.slice(commaIdx + 1).trim() : '';
    }

    if (!rawBase64 || !/^[A-Za-z0-9+/=\s]+$/.test(rawBase64)) {
      sendJson(res, 400, { error: 'Please upload or record a valid audio clip first.' });
      return;
    }

    const cleanBase64 = rawBase64.replace(/\s+/g, '');
    const decoded = Buffer.from(cleanBase64, 'base64');

    if (decoded.byteLength < 256) {
      sendJson(res, 400, {
        error: 'The audio recording appears empty or too short. Please record or upload a clearer clip.',
      });
      return;
    }

    if (decoded.byteLength > MAX_RAW_AUDIO_BYTES) {
      sendJson(res, 413, {
        error:
          'Audio file is larger than 3 MB. Please upload a shorter clip (under ~2 minutes) or a compressed MP3/M4A file.',
      });
      return;
    }

    const transcription = await transcribeAudioWithGemini({
      base64Audio: cleanBase64,
      mimeType: normalizedMime,
      languageHint: language,
    });

    if (transcription.error || transcription.transcript === null) {
      sendJson(res, 503, {
        error:
          transcription.error ||
          'Unable to transcribe this audio recording right now. Please try again or paste what the caller said in Message Check.',
      });
      return;
    }

    if (transcription.noSpeechDetected || !transcription.transcript.trim()) {
      const emptyReport: AnalysisReport = {
        id: crypto.randomUUID(),
        mode: 'voice',
        language,
        translationFallback: false,
        timestamp: new Date().toISOString(),
        score: 20,
        riskLevel: 'Caution',
        category: 'Unclear / Silent Recording',
        explanation:
          'No clear spoken words were detected in this audio clip. If someone called asking for money, OTP, UPI PIN, or secrecy, stop and verify independently.',
        manipulationSummary:
          'Because no clear speech could be transcribed, PAUSE AI cannot score the caller words reliably.',
        evidence: [],
        tactics: {
          fear: 0,
          threats: 0,
          urgency: 0,
          authority: 0,
          secrecy: 0,
          financialPressure: 0,
        },
        detectedPatterns: [],
        recommendations: [
          'Check that the recording is audible and try uploading a clearer clip or recording closer to the microphone.',
          'You can also type or edit what the caller said in the transcript box to re-check it.',
          'Never share an OTP, UPI PIN, or password over a phone call.',
        ],
        shouldTriggerPaymentPause: false,
        aiStatus: 'verified',
        voiceDetails: {
          transcript: '',
          detectedSpokenLanguage: 'No clear speech detected',
          confidence: 'Low',
          uncertaintyReason:
            'Only silence, background noise, or unclear audio was heard, so scam risk from spoken words could not be confirmed.',
          audioSource,
          mimeType: normalizedMime,
          identityDisclaimer: defaultIdentityDisclaimer,
        },
        privacyPreview: 'Voice Recording · No clear speech',
      };
      sendJson(res, 200, emptyReport);
      return;
    }

    transcript = transcription.transcript.trim();
  }

  const deterministic = analyzeMessageDeterministic({
    text: transcript,
    mode: 'voice',
  });

  const geminiVoice = await analyzeVoiceTranscriptWithGemini({
    transcript,
    language,
    deterministic,
  });

  let finalScore = deterministic.score;
  let category = deterministic.primaryCategory;
  let explanation = buildDeterministicExplanation(
    deterministic.score,
    deterministic.detectedPatterns.length,
    'voice'
  );
  let manipulationSummary =
    deterministic.detectedPatterns.length > 0
      ? `Built-in safety check spotted ${deterministic.detectedPatterns.map((p) => p.label.toLowerCase()).join(', ')} in the call transcript.`
      : 'No strong scam phrases matched locally, but always review the transcript carefully and verify unexpected callers independently.';
  let evidence = deterministic.evidence;
  let recommendations = [
    ...buildDeterministicRecommendations({
      shouldTriggerPaymentPause: deterministic.shouldTriggerPaymentPause,
      hasUrls: deterministic.extractedUrls.length > 0,
      hasOtp: deterministic.detectedPatterns.some((p) => p.key === 'otp_pin_requests'),
    }),
    'Never install screen-sharing apps such as AnyDesk or TeamViewer requested by a caller.',
  ];
  let shouldTriggerPaymentPause = deterministic.shouldTriggerPaymentPause;
  let confidence: 'High' | 'Medium' | 'Low' = transcript.split(/\s+/).length >= 8 ? 'Medium' : 'Low';
  let uncertaintyReason =
    'Automated speech-to-text can miss accented, fast, or noisy words. Check the transcript below carefully before trusting it.';
  let detectedSpokenLanguage = 'Detected Speech';
  let identityDisclaimer = defaultIdentityDisclaimer;

  if (geminiVoice.data) {
    const ai = geminiVoice.data;
    const blended = Math.round(deterministic.score * 0.35 + ai.aiScore * 0.65);
    finalScore = Math.max(blended, deterministic.score >= 70 ? deterministic.score : blended);
    finalScore = Math.max(0, Math.min(100, finalScore));
    category = ai.category || category;
    explanation = ai.explanation || explanation;
    manipulationSummary = ai.manipulationSummary || manipulationSummary;
    evidence = mergeEvidence(ai.evidence, deterministic.evidence);
    if (ai.recommendations.length > 0) {
      recommendations = ai.recommendations;
    }
    shouldTriggerPaymentPause =
      shouldTriggerPaymentPause || ai.shouldTriggerPaymentPause || finalScore >= 58;
    confidence = ai.confidence;
    uncertaintyReason = ai.uncertaintyReason || uncertaintyReason;
    detectedSpokenLanguage = ai.detectedSpokenLanguage || detectedSpokenLanguage;
    identityDisclaimer = ai.identityDisclaimer || identityDisclaimer;
  }

  const wordCount = transcript.split(/\s+/).filter(Boolean).length;
  const report: AnalysisReport = {
    id: crypto.randomUUID(),
    mode: 'voice',
    language,
    translationFallback: language !== 'en' && !geminiVoice.data,
    timestamp: new Date().toISOString(),
    score: finalScore,
    riskLevel: scoreToRiskLevel(finalScore),
    category,
    explanation,
    manipulationSummary,
    evidence,
    tactics: deterministic.tactics,
    detectedPatterns: deterministic.detectedPatterns,
    recommendations,
    shouldTriggerPaymentPause,
    aiStatus: geminiVoice.data ? 'verified' : 'error',
    aiError: geminiVoice.error,
    extractedUrls: deterministic.extractedUrls,
    voiceDetails: {
      transcript,
      detectedSpokenLanguage,
      confidence,
      uncertaintyReason,
      audioSource,
      mimeType: normalizedMime,
      identityDisclaimer,
    },
    privacyPreview: `Voice Call · ${wordCount}w · ${category}`,
  };

  sendJson(res, 200, report);
}
