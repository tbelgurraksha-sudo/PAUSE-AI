export type ScanMode = 'message' | 'email' | 'manipulation' | 'url' | 'voice';

export type RiskLevel =
  | 'Low Risk'
  | 'Unverified'
  | 'Caution'
  | 'Suspicious'
  | 'High Risk'
  | 'Critical Scam';

export type TacticKey =
  | 'fear'
  | 'threats'
  | 'urgency'
  | 'authority_impersonation'
  | 'secrecy'
  | 'otp_pin_requests'
  | 'banking_kyc_fraud'
  | 'fake_investments'
  | 'fake_jobs'
  | 'financial_pressure';

export interface EvidenceItem {
  quote: string;
  tactic: string;
  reason: string;
  severity: 'low' | 'medium' | 'high';
  source: 'rule_engine' | 'gemini_ai' | 'url_engine';
}

export interface PsychologicalTactics {
  fear: number;
  threats: number;
  urgency: number;
  authority: number;
  secrecy: number;
  financialPressure: number;
}

export interface PatternMatchSummary {
  key: TacticKey;
  label: string;
  score: number;
  matches: string[];
}

export interface UrlScanInfo {
  status: 'verified_clean' | 'malicious' | 'pending' | 'unavailable';
  reason?: 'consent_not_given' | 'not_configured' | 'private_unsupported' | 'service_error';
  visibility?: 'private' | 'unlisted' | 'public';
  consentGranted?: boolean;
  scanId?: string;
  reportUrl?: string;
  verdictSummary?: string;
  checkedAt?: string;
}

export interface UrlDetails {
  normalizedUrl: string;
  defangedUrl: string;
  hostname: string;
  protocol: string;
  isShortener: boolean;
  urlscan: UrlScanInfo;
}

export interface VoiceDetails {
  transcript: string;
  detectedSpokenLanguage?: string;
  confidence: 'High' | 'Medium' | 'Low';
  uncertaintyReason: string;
  audioSource: 'uploaded_file' | 'microphone_recording' | 'transcript_recheck';
  mimeType: string;
  identityDisclaimer: string;
  transcriptOmittedForPrivacy?: boolean;
}

export type LanguageCode =
  | 'en'
  | 'kn'
  | 'hi'
  | 'ta'
  | 'te'
  | 'ml'
  | 'mr'
  | 'bn'
  | 'gu'
  | 'pa'
  | 'or'
  | 'ur';

export interface AnalysisReport {
  id: string;
  mode: ScanMode;
  language?: LanguageCode;
  translationFallback?: boolean;
  timestamp: string;
  score: number;
  riskLevel: RiskLevel;
  category: string;
  explanation: string;
  manipulationSummary: string;
  evidence: EvidenceItem[];
  tactics: PsychologicalTactics;
  detectedPatterns: PatternMatchSummary[];
  recommendations: string[];
  shouldTriggerPaymentPause: boolean;
  aiStatus: 'verified' | 'error';
  aiError?: string;
  extractedUrls?: string[];
  urlDetails?: UrlDetails;
  voiceDetails?: VoiceDetails;
  privacyPreview: string;
}

export interface ScanHistoryItem {
  id: string;
  timestamp: string;
  mode: ScanMode;
  score: number;
  riskLevel: RiskLevel;
  category: string;
  privacyPreview: string;
  savedExcerpt?: string;
  report: AnalysisReport;
  syncedToSupabase?: boolean;
}

export interface HealthResponse {
  status: 'ok';
  service: string;
  timestamp: string;
  capabilities: {
    gemini: boolean;
    urlscan: boolean;
    supabase: boolean;
  };
}
