import type { AnalysisReport, HealthResponse, LanguageCode, ScanMode, UrlScanInfo } from '../types/scam';

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let parsed: unknown;
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`Server returned an unexpected response (${res.status}).`);
  }

  if (!res.ok) {
    const errObj = parsed as { error?: string };
    throw new Error(errObj.error || `Request failed with status ${res.status}.`);
  }

  return parsed as T;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health', { method: 'GET' });
  return parseJsonResponse<HealthResponse>(res);
}

export async function analyzeMessageApi(params: {
  text: string;
  mode: Exclude<ScanMode, 'url' | 'voice'>;
  language?: LanguageCode;
  sender?: string;
  subject?: string;
}): Promise<AnalysisReport> {
  const res = await fetch('/api/analyze-message', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse<AnalysisReport>(res);
}

export async function analyzeVoiceApi(params: {
  audioBase64?: string;
  mimeType?: string;
  audioSource?: 'uploaded_file' | 'microphone_recording' | 'transcript_recheck';
  transcriptText?: string;
  language?: LanguageCode;
}): Promise<AnalysisReport> {
  const res = await fetch('/api/analyze-voice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse<AnalysisReport>(res);
}

export async function analyzeUrlApi(
  url: string,
  language: LanguageCode = 'en',
  externalScanConsent: boolean = false
): Promise<AnalysisReport> {
  const res = await fetch('/api/analyze-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, language, externalScanConsent }),
  });
  return parseJsonResponse<AnalysisReport>(res);
}

export async function checkUrlScanStatusApi(scanId: string): Promise<UrlScanInfo> {
  const res = await fetch(`/api/urlscan-status?id=${encodeURIComponent(scanId)}`, {
    method: 'GET',
  });
  return parseJsonResponse<UrlScanInfo>(res);
}
