import type {
  EvidenceItem,
  PatternMatchSummary,
  PsychologicalTactics,
  RiskLevel,
  ScanMode,
  TacticKey,
} from '../src/types/scam';

interface RuleDefinition {
  key: TacticKey;
  label: string;
  weight: number;
  severity: 'low' | 'medium' | 'high';
  reason: string;
  patterns: RegExp[];
}

const RULES: RuleDefinition[] = [
  {
    key: 'otp_pin_requests',
    label: 'OTP, UPI PIN & Remote Access Requests',
    weight: 42,
    severity: 'high',
    reason:
      'Legitimate banks and support teams never ask you to share OTP codes, UPI PINs, passwords, or install remote screen-sharing apps.',
    patterns: [
      /\b(otp|one[-\s]?time\s+password|verification\s+code|security\s+code|passcode|6[-\s]?digit\s+code|4[-\s]?digit\s+pin|upi\s*pin|m[-\s]?pin|mpin)\b/gi,
      /\b(share|send|read|tell|provide|enter|confirm)\s+(me\s+|us\s+)?(the\s+|your\s+)?(otp|pin|upi\s*pin|mpin|cvv|password|passcode|code|seed\s+phrase|recovery\s+phrase)\b/gi,
      /\b(cvv|atm\s+pin|card\s+pin|secret\s+phrase|12[-\s]?word\s+phrase|24[-\s]?word\s+phrase)\b/gi,
      /\b(anydesk|teamviewer|quick\s*support|ultraviewer|rustdesk|airmirror|screen\s*share|remote\s+access|install\s+(?:this\s+)?apk)\b/gi,
    ],
  },
  {
    key: 'banking_kyc_fraud',
    label: 'Banking, SIM & KYC Impersonation',
    weight: 30,
    severity: 'high',
    reason:
      'Scammers invent urgent KYC, SIM-block, electricity-cut, or card-block alerts to rush victims into paying or sharing secrets.',
    patterns: [
      /\b(kyc\s+(update|verification|expired|pending|suspended|blocked)|update\s+your\s+kyc|complete\s+(?:your\s+)?kyc)\b/gi,
      /\b(pan\s+card|aadhaar|ssn|social\s+security\s+number|tax\s+id|sim\s+card|mobile\s+number)\s+(update|verify|verification|blocked|suspended|deactivated)\b/gi,
      /\b(bank\s+account|debit\s+card|credit\s+card|checking\s+account|net\s*banking|upi\s+account|electricity)\s+(is\s+|has\s+been\s+|will\s+be\s+)?(blocked|suspended|frozen|locked|deactivated|restricted|disconnected)\b/gi,
      /\b(unusual\s+(login|activity|transaction)|unauthorized\s+(charge|transfer|login)|verify\s+your\s+(identity|account)\s+to\s+(avoid|prevent|restore))\b/gi,
      /\b(click\s+(here|below|the\s+link)\s+to\s+(verify|unlock|reactivate|claim\s+refund))\b/gi,
    ],
  },
  {
    key: 'threats',
    label: 'Digital Arrest & Legal Threats',
    weight: 34,
    severity: 'high',
    reason:
      'Claims of "digital arrest", police warrants, drugs in parcels, or instant lawsuits are used to scare you into obeying.',
    patterns: [
      /\b(digital\s+arrest|under\s+digital\s+arrest|stay\s+on\s+(?:video\s+call|skype|whatsapp\s+video)|stay\s+in\s+your\s+room)\b/gi,
      /\b(arrest\s+warrant|warrant\s+for\s+your\s+arrest|face\s+arrest|will\s+be\s+arrested|police\s+case|fir\s+(?:has\s+been\s+)?registered|criminal\s+charges|federal\s+investigation|legal\s+action)\b/gi,
      /\b(lawsuit|court\s+summons|subpoena|prosecution|jail|imprisonment|deportation|seize\s+your\s+assets|money\s+laundering|illegal\s+parcel)\b/gi,
      /\b(penalty|heavy\s+fine|account\s+terminated\s+permanently|blacklisted|credit\s+score\s+destroyed)\b/gi,
    ],
  },
  {
    key: 'fear',
    label: 'Fear & Loss Framing',
    weight: 22,
    severity: 'medium',
    reason:
      'Fear-driven wording creates alarm about stolen money, hacked devices, or permanent loss so you react before verifying.',
    patterns: [
      /\b(account\s+(compromised|hacked|breached|at\s+risk)|device\s+(infected|hacked|compromised)|data\s+breach)\b/gi,
      /\b(lose\s+all\s+(your\s+)?(funds|money|access|savings)|permanent\s+suspension|funds\s+at\s+risk)\b/gi,
      /\b(someone\s+(tried|attempted)\s+to\s+(withdraw|access|transfer)|fraudulent\s+activity\s+detected)\b/gi,
    ],
  },
  {
    key: 'urgency',
    label: 'Artificial Time Pressure',
    weight: 22,
    severity: 'medium',
    reason:
      'Artificial countdowns ("within 2 hours", "right now") try to rush you past independent verification.',
    patterns: [
      /\b(urgent(?:ly)?|act\s+now|respond\s+immediately|urgent\s+action\s+required|immediate\s+attention|right\s+away|without\s+delay)\b/gi,
      /\b(within\s+\d+\s+(minutes?|hours?|hrs?)|expires?\s+(today|tonight|soon|in\s+\d+)|last\s+chance|final\s+(notice|warning|reminder))\b/gi,
      /\b(before\s+midnight|deadline\s+today|failure\s+to\s+comply\s+within)\b/gi,
    ],
  },
  {
    key: 'authority_impersonation',
    label: 'Bank, Police & Government Impersonation',
    weight: 26,
    severity: 'high',
    reason:
      'Claiming to represent police, RBI, CBI, TRAI, customs, government agencies, or bank managers is a classic compliance trigger.',
    patterns: [
      /\b(irs|fbi|ftc|sec|homeland\s+security|customs\s+and\s+border|social\s+security\s+administration|reserve\s+bank|rbi|cbi|sebi|trai|enforcement\s+directorate|income\s+tax\s+department|cyber\s+cell|cyber\s+crime\s+police|narcotics)\b/gi,
      /\b(fraud\s+department|security\s+department|compliance\s+officer|enforcement\s+officer|federal\s+agent|police\s+inspector|bank\s+manager|customs\s+officer)\b/gi,
      /\b(usps|fedex|dhl|ups\s+delivery|postal\s+service|microsoft\s+support|apple\s+support|paypal\s+security|amazon\s+security)\b/gi,
      /\b(this\s+is\s+(the\s+)?ceo|managing\s+director|hr\s+director|senior\s+manager)\b/gi,
    ],
  },
  {
    key: 'secrecy',
    label: 'Secrecy & Isolation Tactics',
    weight: 34,
    severity: 'high',
    reason:
      'Asking you not to tell family, friends, or your bank—or not to hang up—is one of the strongest indicators of an active scam.',
    patterns: [
      /\b(do\s+not\s+(tell|inform|discuss|share\s+with)\s+(anyone|anybody|family|friends|your\s+bank|bank\s+staff|teller))\b/gi,
      /\b(keep\s+(this|it)\s+(strictly\s+)?(confidential|secret|private|between\s+us)|strictly\s+confidential\s+investigation)\b/gi,
      /\b(do\s+not\s+(hang\s+up|disconnect)|don'?t\s+(cut|disconnect)\s+(?:the\s+)?call|stay\s+on\s+the\s+line|don'?t\s+mention\s+this\s+to)\b/gi,
    ],
  },
  {
    key: 'financial_pressure',
    label: 'Urgent Payment, UPI & Lottery Traps',
    weight: 36,
    severity: 'high',
    reason:
      'Requests for immediate transfers, scanning QR codes to "receive" money, gift cards, crypto, or prize fees are classic payment fraud.',
    patterns: [
      /\b(gift\s+card|apple\s+card|steam\s+card|google\s+play\s+card|razor\s+gold|target\s+gift\s+card)\b/gi,
      /\b(bitcoin\s+atm|crypto\s+atm|(?:send|pay|deposit|transfer)\s+(?:[\w$.,]+\s+)?(?:via\s+|in\s+)?(usdt|btc|eth|crypto|bitcoin)|wallet\s+address|wire\s+transfer|western\s+union|moneygram)\b/gi,
      /\b(processing\s+fee|customs\s+fee|clearance\s+fee|release\s+fee|tax\s+fee|delivery\s+redelivery\s+fee|small\s+fee\s+to\s+claim|verification\s+transfer|bail\s+amount)\b/gi,
      /\b(pay\s+now|transfer\s+immediately|send\s+money\s+now|zelle\s+immediately|upi\s+pin\s+to\s+receive|scan\s+(?:the\s+)?qr\s+code\s+to\s+(?:receive|claim)|approve\s+(?:the\s+)?payment\s+request)\b/gi,
      /\b(won\s+(?:a\s+)?(?:lottery|prize|jackpot|lucky\s+draw)|prize\s+money|kbc\s+lottery)\b/gi,
    ],
  },
  {
    key: 'fake_investments',
    label: 'Guaranteed Profit & Investment Traps',
    weight: 30,
    severity: 'high',
    reason:
      'No legitimate investment can guarantee risk-free returns, doubled money, or secret trading signals.',
    patterns: [
      /\b(guaranteed\s+(returns?|profits?|income)|risk[-\s]?free\s+(investment|profit|trading)|double\s+your\s+money|10x\s+returns?)\b/gi,
      /\b(vip\s+(crypto|trading|forex|signal)\s+group|insider\s+trading\s+tip|passive\s+daily\s+profit|high[-\s]?yield\s+mining)\b/gi,
      /\b(pay\s+.*?\s+to\s+withdraw\s+(your\s+)?profits?|unlock\s+your\s+trading\s+withdrawal)\b/gi,
    ],
  },
  {
    key: 'fake_jobs',
    label: 'Fake Job & Task Scams',
    weight: 32,
    severity: 'high',
    reason:
      'Real employers never charge upfront registration/equipment fees or pay daily cash for liking videos on Telegram/WhatsApp.',
    patterns: [
      /\b(lik(?:e|ing)\s+(youtube|tiktok|instagram)\s+videos|rate\s+products\s+daily|simple\s+online\s+tasks)\b/gi,
      /\b((work\s+from\s+home|earn)\s+\$?\d{2,}\s*(?:daily|per\s+day|\/\s*day))\b/gi,
      /\b(upfront\s+(training|registration|equipment|deposit)\s+fee|pay\s+(?:a\s+)?(?:small\s+)?(?:\$?\d+\s+)?(?:registration\s+)?deposit\b.*?\b(?:unlock|activate)\s+(?:your\s+)?(?:daily\s+)?(?:tasks?|salary|orders|pay))\b/gi,
      /\b((?:contact\s+(?:our\s+)?hr|hr\s+manager|telegram\s+hr|whatsapp\s+hr)\b|no\s+interview\s+required)/gi,
    ],
  },
];

const FREE_WEBMAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'hotmail.com',
  'outlook.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
  'icloud.com',
  'yandex.com',
  'mail.com',
]);

const BRAND_CLAIM_KEYWORDS = [
  'bank',
  'paypal',
  'irs',
  'fbi',
  'apple',
  'microsoft',
  'amazon',
  'netflix',
  'chase',
  'wellsfargo',
  'citibank',
  'usps',
  'fedex',
  'dhl',
  'coinbase',
  'binance',
  'support',
  'security',
  'payroll',
  'hr',
];

export interface DeterministicMessageResult {
  score: number;
  riskLevel: RiskLevel;
  primaryCategory: string;
  detectedPatterns: PatternMatchSummary[];
  evidence: EvidenceItem[];
  tactics: PsychologicalTactics;
  extractedUrls: string[];
  shouldTriggerPaymentPause: boolean;
  emailHeaderFindings: string[];
}

export function extractUrlsFromText(text: string): string[] {
  const regex = /\b((?:https?:\/\/|www\.)[^\s<>"')\]}]+)/gi;
  const matches = text.match(regex) ?? [];
  const unique = new Set<string>();
  for (const raw of matches) {
    unique.add(raw.replace(/[.,;!?]+$/, ''));
  }
  return Array.from(unique).slice(0, 10);
}

export function defangUrl(url: string): string {
  return url
    .replace(/^https:\/\//i, 'hxxps://')
    .replace(/^http:\/\//i, 'hxxp://')
    .replace(/\./g, '[.]');
}

function extractContainingSentence(text: string, matchIndex: number, matchLength: number): string {
  const delimiters = ['.', '!', '?', '\n', '।'];
  let start = 0;
  for (let i = matchIndex - 1; i >= 0; i -= 1) {
    if (delimiters.includes(text[i])) {
      start = i + 1;
      break;
    }
  }
  let end = text.length;
  for (let i = matchIndex + matchLength; i < text.length; i += 1) {
    if (delimiters.includes(text[i])) {
      end = i + 1;
      break;
    }
  }
  const sentence = text.slice(start, end).trim();
  if (sentence.length > 240) {
    return text.slice(matchIndex, Math.min(text.length, matchIndex + 160)).trim();
  }
  return sentence;
}

export function analyzeMessageDeterministic(params: {
  text: string;
  mode: ScanMode;
  sender?: string;
  subject?: string;
}): DeterministicMessageResult {
  const { text, mode, sender = '', subject = '' } = params;
  const combinedText = [subject, text].filter(Boolean).join('\n');

  const detectedPatterns: PatternMatchSummary[] = [];
  const evidence: EvidenceItem[] = [];
  const seenQuotes = new Set<string>();

  let rawScore = 0;

  const tacticScores: Record<TacticKey, number> = {
    fear: 0,
    threats: 0,
    urgency: 0,
    authority_impersonation: 0,
    secrecy: 0,
    otp_pin_requests: 0,
    banking_kyc_fraud: 0,
    fake_investments: 0,
    fake_jobs: 0,
    financial_pressure: 0,
  };

  for (const rule of RULES) {
    const matchedStrings: string[] = [];
    for (const pattern of rule.patterns) {
      pattern.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(combinedText)) !== null) {
        const rawMatch = match[0].trim();
        const quote =
          mode === 'voice'
            ? extractContainingSentence(combinedText, match.index, match[0].length) || rawMatch
            : rawMatch;
        if (rawMatch && !matchedStrings.includes(rawMatch)) {
          matchedStrings.push(rawMatch);
        }
        if (quote && !seenQuotes.has(quote.toLowerCase())) {
          seenQuotes.add(quote.toLowerCase());
          evidence.push({
            quote,
            tactic: rule.label,
            reason: rule.reason,
            severity: rule.severity,
            source: 'rule_engine',
          });
        }
        if (matchedStrings.length >= 4) break;
      }
    }

    if (matchedStrings.length > 0) {
      const ruleScore = Math.min(100, rule.weight + (matchedStrings.length - 1) * 10);
      tacticScores[rule.key] = ruleScore;
      rawScore += rule.weight + Math.min(14, (matchedStrings.length - 1) * 6);
      detectedPatterns.push({
        key: rule.key,
        label: rule.label,
        score: ruleScore,
        matches: matchedStrings,
      });
    }
  }

  // Email-specific spoofing & mismatch checks
  const emailHeaderFindings: string[] = [];
  if (mode === 'email' || sender.trim().length > 0) {
    const cleanSender = sender.trim();
    const emailMatch = cleanSender.match(/[a-zA-Z0-9._%+-]+@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
    const senderDomain = emailMatch?.[1]?.toLowerCase() ?? '';
    const senderLower = cleanSender.toLowerCase();

    if (senderDomain && FREE_WEBMAIL_DOMAINS.has(senderDomain)) {
      const claimedBrand = BRAND_CLAIM_KEYWORDS.find(
        (kw) => senderLower.includes(kw) || combinedText.toLowerCase().includes(kw)
      );
      if (claimedBrand) {
        rawScore += 28;
        const finding = `Sender uses a free webmail address (@${senderDomain}) while referencing "${claimedBrand}".`;
        emailHeaderFindings.push(finding);
        evidence.push({
          quote: cleanSender,
          tactic: 'Authority Impersonation',
          reason: finding,
          severity: 'high',
          source: 'rule_engine',
        });
      }
    }

    if (cleanSender.includes('<') && cleanSender.includes('@')) {
      const displayPart = cleanSender.split('<')[0].trim().toLowerCase();
      if (displayPart.includes('@') && senderDomain && !displayPart.includes(senderDomain)) {
        rawScore += 30;
        const finding = 'Display name contains a different email domain than the actual sending address.';
        emailHeaderFindings.push(finding);
        evidence.push({
          quote: cleanSender,
          tactic: 'Email Display Name Spoofing',
          reason: finding,
          severity: 'high',
          source: 'rule_engine',
        });
      }
    }
  }

  const extractedUrls = extractUrlsFromText(combinedText);
  if (extractedUrls.length > 0 && detectedPatterns.length > 0) {
    rawScore += 10;
  }

  // Compound risk escalation when urgency/fear combines with financial/OTP/secrecy
  const hasPressure = tacticScores.urgency > 0 || tacticScores.fear > 0 || tacticScores.threats > 0;
  const hasHighRiskAsk =
    tacticScores.otp_pin_requests > 0 ||
    tacticScores.financial_pressure > 0 ||
    tacticScores.secrecy > 0 ||
    tacticScores.banking_kyc_fraud > 0;

  if (hasPressure && hasHighRiskAsk) {
    rawScore += 15;
  }

  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  let riskLevel: RiskLevel = 'Low Risk';
  if (score >= 80) riskLevel = 'Critical Scam';
  else if (score >= 58) riskLevel = 'High Risk';
  else if (score >= 34) riskLevel = 'Suspicious';
  else if (score >= 16) riskLevel = 'Caution';

  // Pick dominant category
  let primaryCategory = 'General Communication';
  if (detectedPatterns.length > 0) {
    const sorted = [...detectedPatterns].sort((a, b) => b.score - a.score);
    const top = sorted[0].key;
    const categoryMap: Record<TacticKey, string> = {
      otp_pin_requests: 'OTP / Account Takeover Scam',
      banking_kyc_fraud: 'Banking & KYC Impersonation',
      threats: 'Extortion / Enforcement Threat Scam',
      fear: 'Account Compromise Panic Lure',
      urgency: 'Urgency-Driven Phishing',
      authority_impersonation: 'Government / Authority Impersonation',
      secrecy: 'Coercive Isolation / Secrecy Scam',
      financial_pressure: 'Advance-Fee / Payment Fraud',
      fake_investments: 'Fake Investment / Crypto Scam',
      fake_jobs: 'Fake Job & Task Scam',
    };
    primaryCategory = categoryMap[top];
  }

  const tactics: PsychologicalTactics = {
    fear: tacticScores.fear,
    threats: tacticScores.threats,
    urgency: tacticScores.urgency,
    authority: tacticScores.authority_impersonation,
    secrecy: tacticScores.secrecy,
    financialPressure: Math.max(
      tacticScores.financial_pressure,
      tacticScores.otp_pin_requests,
      tacticScores.fake_investments
    ),
  };

  const shouldTriggerPaymentPause =
    tacticScores.financial_pressure > 0 ||
    tacticScores.otp_pin_requests > 0 ||
    tacticScores.fake_investments > 0 ||
    tacticScores.banking_kyc_fraud > 0 ||
    score >= 58;

  return {
    score,
    riskLevel,
    primaryCategory,
    detectedPatterns,
    evidence: evidence.slice(0, 12),
    tactics,
    extractedUrls,
    shouldTriggerPaymentPause,
    emailHeaderFindings,
  };
}
