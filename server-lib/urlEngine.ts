import type { EvidenceItem, RiskLevel, UrlScanInfo } from '../src/types/scam';
import { defangUrl } from './riskEngine';

const SHORTENER_HOSTS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'rb.gy',
  'cutt.ly',
  'is.gd',
  'ow.ly',
  'goo.gl',
  'tiny.cc',
  'shorturl.at',
  'rebrand.ly',
  'buff.ly',
  's.id',
  'v.gd',
  'clck.ru',
  'short.io',
]);

const RISKY_TLDS = new Set([
  'xyz',
  'top',
  'click',
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',
  'work',
  'zip',
  'mov',
  'icu',
  'vip',
  'support',
  'rest',
  'loan',
  'buzz',
  'cam',
  'surf',
  'shop',
]);

interface BrandEntry {
  keyword: string;
  isBanking: boolean;
  officialDomains: string[];
}

const IMPERSONATED_BRANDS: BrandEntry[] = [
  { keyword: 'paypal', isBanking: true, officialDomains: ['paypal.com'] },
  { keyword: 'chase', isBanking: true, officialDomains: ['chase.com'] },
  { keyword: 'bankofamerica', isBanking: true, officialDomains: ['bankofamerica.com'] },
  { keyword: 'wellsfargo', isBanking: true, officialDomains: ['wellsfargo.com'] },
  { keyword: 'citibank', isBanking: true, officialDomains: ['citibank.com', 'citi.com'] },
  { keyword: 'capitalone', isBanking: true, officialDomains: ['capitalone.com'] },
  { keyword: 'hsbc', isBanking: true, officialDomains: ['hsbc.com', 'hsbc.co.uk'] },
  { keyword: 'barclays', isBanking: true, officialDomains: ['barclays.co.uk', 'barclays.com'] },
  { keyword: 'hdfcbank', isBanking: true, officialDomains: ['hdfcbank.com'] },
  { keyword: 'icicibank', isBanking: true, officialDomains: ['icicibank.com'] },
  { keyword: 'sbi', isBanking: true, officialDomains: ['onlinesbi.sbi', 'sbi.co.in'] },
  { keyword: 'venmo', isBanking: true, officialDomains: ['venmo.com'] },
  { keyword: 'zelle', isBanking: true, officialDomains: ['zellepay.com'] },
  { keyword: 'cashapp', isBanking: true, officialDomains: ['cash.app'] },
  { keyword: 'coinbase', isBanking: true, officialDomains: ['coinbase.com'] },
  { keyword: 'binance', isBanking: true, officialDomains: ['binance.com', 'binance.us'] },
  { keyword: 'metamask', isBanking: true, officialDomains: ['metamask.io'] },
  { keyword: 'apple', isBanking: false, officialDomains: ['apple.com', 'icloud.com'] },
  { keyword: 'microsoft', isBanking: false, officialDomains: ['microsoft.com', 'live.com', 'outlook.com', 'office.com'] },
  { keyword: 'google', isBanking: false, officialDomains: ['google.com', 'accounts.google.com', 'gmail.com'] },
  { keyword: 'amazon', isBanking: false, officialDomains: ['amazon.com', 'amazon.in', 'amazon.co.uk'] },
  { keyword: 'netflix', isBanking: false, officialDomains: ['netflix.com'] },
  { keyword: 'facebook', isBanking: false, officialDomains: ['facebook.com', 'fb.com'] },
  { keyword: 'instagram', isBanking: false, officialDomains: ['instagram.com'] },
  { keyword: 'usps', isBanking: false, officialDomains: ['usps.com'] },
  { keyword: 'fedex', isBanking: false, officialDomains: ['fedex.com'] },
  { keyword: 'dhl', isBanking: false, officialDomains: ['dhl.com'] },
  { keyword: 'irs', isBanking: false, officialDomains: ['irs.gov'] },
  { keyword: 'whatsapp', isBanking: false, officialDomains: ['whatsapp.com'] },
  { keyword: 'telegram', isBanking: false, officialDomains: ['telegram.org', 't.me'] },
];

const BANKING_LURE_KEYWORDS = [
  'bank',
  'banking',
  'netbanking',
  'ibanking',
  'kyc',
  'creditunion',
  'wallet',
  'wiretransfer',
  'cardverify',
  'debitcard',
  'accountverify',
];

const RISKY_PATH_KEYWORDS = [
  'login',
  'signin',
  'sign-in',
  'verify',
  'kyc',
  'update-account',
  'security-check',
  'wallet-connect',
  'seed-phrase',
  'claim-reward',
  'refund',
  'password-reset',
  'unlock',
  'billing',
  'auth',
  'otp',
];

export interface ValidatedUrlResult {
  valid: boolean;
  error?: string;
  normalizedUrl?: string;
  defangedUrl?: string;
  hostname?: string;
  protocol?: string;
  rawInput?: string;
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower === '::' ||
    lower === '0:0:0:0:0:0:0:1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }

  if (lower.startsWith('::ffff:')) {
    const mapped = lower.slice(7);
    if (
      mapped.startsWith('7f') ||
      mapped.startsWith('a9fe:') ||
      /^0?a[0-9a-f]{2}:/.test(mapped) ||
      mapped.startsWith('c0a8:') ||
      mapped === '0:0' ||
      isPrivateOrLoopbackHost(mapped)
    ) {
      return true;
    }
  }

  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }

  if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80:')) {
    return true;
  }

  return false;
}

function normalizeHomoglyphs(input: string): string {
  return input
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'l')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/rn/g, 'm')
    .replace(/vv/g, 'w');
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1).fill(0);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) {
      prev[j] = curr[j];
    }
  }

  return prev[b.length];
}

function detectMisspelledBrand(
  hostname: string
): { brand: BrandEntry; matchedToken: string; isExactVariant: boolean } | null {
  const tokens = hostname
    .toLowerCase()
    .split(/[.-]+/)
    .filter((t) => t.length >= 3);

  for (const brand of IMPERSONATED_BRANDS) {
    const isOfficial = brand.officialDomains.some(
      (official) => hostname === official || hostname.endsWith(`.${official}`)
    );
    if (isOfficial) continue;

    for (const token of tokens) {
      if (token.includes(brand.keyword)) {
        return { brand, matchedToken: token, isExactVariant: false };
      }
      const deLeet = normalizeHomoglyphs(token);
      if (deLeet.includes(brand.keyword)) {
        return { brand, matchedToken: token, isExactVariant: true };
      }

      if (brand.keyword.length >= 5) {
        const maxDist = brand.keyword.length >= 8 ? 2 : 1;
        if (Math.abs(token.length - brand.keyword.length) <= maxDist) {
          const distRaw = levenshteinDistance(token, brand.keyword);
          const distNorm = levenshteinDistance(deLeet, brand.keyword);
          if (distRaw <= maxDist || distNorm <= maxDist) {
            return { brand, matchedToken: token, isExactVariant: true };
          }
        }
      }
    }
  }

  return null;
}

export function validateAndNormalizeUrl(rawInput: string): ValidatedUrlResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter a web link or domain to inspect.' };
  }
  if (trimmed.length > 2048) {
    return { valid: false, error: 'The link is too long to inspect safely (maximum 2,048 characters).' };
  }
  if (/^(javascript|data|vbscript|file|ftp):/i.test(trimmed)) {
    return { valid: false, error: 'Only standard web links (http:// or https://) can be inspected.' };
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { valid: false, error: 'That does not look like a valid web address. Check for typos and try again.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only http:// and https:// links are supported.' };
  }

  const cleanHost = parsed.hostname.replace(/^\[|\]$/g, '');
  const isIpv6 = parsed.hostname.startsWith('[') && parsed.hostname.endsWith(']');
  if (!cleanHost || (!isIpv6 && !cleanHost.includes('.'))) {
    return { valid: false, error: 'Please include a complete domain name (for example, example.com).' };
  }

  if (isPrivateOrLoopbackHost(parsed.hostname)) {
    return {
      valid: false,
      error: 'Private, local network, and internal addresses cannot be scanned.',
    };
  }

  const normalizedUrl = parsed.toString();
  return {
    valid: true,
    normalizedUrl,
    defangedUrl: defangUrl(normalizedUrl),
    hostname: parsed.hostname.toLowerCase(),
    protocol: parsed.protocol,
    rawInput: trimmed,
  };
}

export interface HeuristicUrlInspection {
  score: number;
  isShortener: boolean;
  isBankingPhish: boolean;
  evidence: EvidenceItem[];
  category: string;
}

export function inspectUrlHeuristics(validated: ValidatedUrlResult): HeuristicUrlInspection {
  const normalizedUrl = validated.normalizedUrl!;
  const hostname = validated.hostname!;
  const parsed = new URL(normalizedUrl);

  const evidence: EvidenceItem[] = [];
  let score = 0;
  let isBankingPhish = false;

  const isIpv4Host = /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname);
  const isIpv6Host = hostname.startsWith('[') && hostname.endsWith(']');
  if (isIpv4Host || isIpv6Host) {
    score += 52;
    evidence.push({
      quote: hostname,
      tactic: 'IP-Address URL',
      reason:
        'This link points directly to a numeric IP address instead of a real company domain. Legitimate banks and services never ask you to sign in on a raw IP address.',
      severity: 'high',
      source: 'url_engine',
    });
  }

  if (parsed.username || parsed.password || normalizedUrl.includes('@')) {
    score += 48;
    evidence.push({
      quote: parsed.username ? `${parsed.username}@${hostname}` : normalizedUrl,
      tactic: 'Suspicious Characters (@ Redirect Trick)',
      reason:
        'Links containing "@" can fool your eyes by showing a trusted name before the "@" while sending you to the site after it.',
      severity: 'high',
      source: 'url_engine',
    });
  }

  if (hostname.includes('xn--') || /[^\x20-\x7E]/.test(validated.rawInput || '')) {
    score += 40;
    evidence.push({
      quote: hostname,
      tactic: 'Suspicious Lookalike Characters (IDN / Punycode)',
      reason:
        'This domain uses non-standard or Punycode (xn--) characters that look like ordinary letters to mimic trusted brands.',
      severity: 'high',
      source: 'url_engine',
    });
  }

  const percentMatches = normalizedUrl.match(/%[0-9a-f]{2}/gi) ?? [];
  if (percentMatches.length >= 4 || /%40|%2f|%5c/i.test(normalizedUrl)) {
    score += 20;
    evidence.push({
      quote: percentMatches.slice(0, 4).join(' '),
      tactic: 'Suspicious Encoded Characters',
      reason:
        'Heavy URL percent-encoding is sometimes used to hide symbols, redirects, or deceptive paths.',
      severity: 'medium',
      source: 'url_engine',
    });
  }

  const isShortener = SHORTENER_HOSTS.has(hostname);
  if (isShortener) {
    score += 30;
    evidence.push({
      quote: hostname,
      tactic: 'URL Shortener Hiding Destination',
      reason:
        'Shortened links hide the real website address until opened. Treat unknown shortened links with high caution.',
      severity: 'medium',
      source: 'url_engine',
    });
  }

  if (parsed.protocol === 'http:') {
    score += 18;
    evidence.push({
      quote: 'http://',
      tactic: 'Unencrypted HTTP Connection',
      reason:
        'This link uses unencrypted HTTP instead of HTTPS. Never enter passwords, banking details, or card numbers on an HTTP page.',
      severity: 'medium',
      source: 'url_engine',
    });
  }

  const labels = hostname.split('.');
  const tld = labels[labels.length - 1] ?? '';
  if (!isIpv4Host && !isIpv6Host && RISKY_TLDS.has(tld)) {
    score += 22;
    evidence.push({
      quote: `.${tld}`,
      tactic: 'High-Risk Domain Ending',
      reason: `The ".${tld}" ending is frequently used in disposable phishing and scam websites.`,
      severity: 'medium',
      source: 'url_engine',
    });
  }

  if (!isIpv4Host && !isIpv6Host && labels.length >= 4) {
    score += 22;
    evidence.push({
      quote: hostname,
      tactic: 'Unusual Subdomain Structure',
      reason:
        'Multiple stacked subdomains are often used to put a familiar brand name on the left while the real owner sits at the far right.',
      severity: 'medium',
      source: 'url_engine',
    });
  }

  const brandHit = detectMisspelledBrand(hostname);
  if (brandHit) {
    score += brandHit.isExactVariant ? 52 : 46;
    if (brandHit.brand.isBanking) {
      isBankingPhish = true;
    }
    evidence.push({
      quote: brandHit.matchedToken,
      tactic: brandHit.isExactVariant
        ? `Misspelled / Lookalike Domain (${brandHit.brand.keyword.toUpperCase()})`
        : `${brandHit.brand.isBanking ? 'Fake Banking / ' : ''}Brand Impersonation (${brandHit.brand.keyword.toUpperCase()})`,
      reason: brandHit.isExactVariant
        ? `"${brandHit.matchedToken}" looks like a deliberate misspelling or number-swap of "${brandHit.brand.keyword}", and is not on official ${brandHit.brand.officialDomains[0]}.`
        : `The address uses "${brandHit.brand.keyword}" but is NOT hosted on the official ${brandHit.brand.officialDomains[0]} domain.`,
      severity: 'high',
      source: 'url_engine',
    });
  } else {
    const pathLower = parsed.pathname.toLowerCase();
    for (const brand of IMPERSONATED_BRANDS) {
      const isOfficial = brand.officialDomains.some(
        (official) => hostname === official || hostname.endsWith(`.${official}`)
      );
      if (!isOfficial && pathLower.includes(brand.keyword)) {
        score += 36;
        if (brand.isBanking) isBankingPhish = true;
        evidence.push({
          quote: parsed.pathname,
          tactic: `Possible ${brand.keyword.toUpperCase()} Phishing Path`,
          reason: `The link path mentions "${brand.keyword}" on an unrelated domain (${hostname}).`,
          severity: 'high',
          source: 'url_engine',
        });
        break;
      }
    }
  }

  const combinedLower = `${hostname}${parsed.pathname}`.toLowerCase();
  const bankingWords = BANKING_LURE_KEYWORDS.filter((kw) => combinedLower.includes(kw));
  if (bankingWords.length > 0 && !brandHit?.brand.officialDomains.some((d) => hostname.endsWith(d))) {
    isBankingPhish = true;
    score += 24;
    evidence.push({
      quote: bankingWords.join(', '),
      tactic: 'Fake Banking / KYC Phishing Indicator',
      reason:
        'Unverified web addresses combining banking or KYC terms are a common sign of fake bank login portals.',
      severity: 'high',
      source: 'url_engine',
    });
  }

  const pathAndQuery = `${parsed.pathname}${parsed.search}`.toLowerCase();
  const matchedPathKeywords = RISKY_PATH_KEYWORDS.filter((kw) => pathAndQuery.includes(kw));
  if (matchedPathKeywords.length > 0 && (score > 0 || hostname.includes('-'))) {
    score += 14;
    evidence.push({
      quote: matchedPathKeywords.join(', '),
      tactic: 'Phishing Login / Credential Lure Path',
      reason: 'The web path leads to a sign-in, KYC, verification, refund, or wallet prompt on an unverified site.',
      severity: 'medium',
      source: 'url_engine',
    });
  }

  if (/\.(apk|exe|scr|bat|vbs|zip|iso)(\?|$)/i.test(parsed.pathname)) {
    score += 35;
    evidence.push({
      quote: parsed.pathname.split('/').pop() || parsed.pathname,
      tactic: 'Suspicious Download File Link',
      reason: 'This link points directly to an installer or archive file that could contain malware.',
      severity: 'high',
      source: 'url_engine',
    });
  }

  if (hostname.split('-').length >= 3) {
    score += 14;
    evidence.push({
      quote: hostname,
      tactic: 'Hyphenated Lookalike Domain',
      reason: 'Domains packed with multiple hyphens are heavily used in fake login and support portals.',
      severity: 'low',
      source: 'url_engine',
    });
  }

  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));
  const category = isBankingPhish
    ? 'Possible Phishing / Fake Banking Website'
    : evidence.length > 0
      ? evidence[0].tactic
      : isShortener
        ? 'Shortened Link'
        : 'Unverified External Link';

  return {
    score: clampedScore,
    isShortener,
    isBankingPhish,
    evidence,
    category,
  };
}

export async function checkUrlScanOptional(
  normalizedUrl: string,
  hostname: string,
  consentGranted: boolean = false
): Promise<UrlScanInfo> {
  if (!consentGranted) {
    return {
      status: 'unavailable',
      reason: 'consent_not_given',
      consentGranted: false,
      verdictSummary:
        'External URLScan lookup was not run because user consent was not selected. Local checks ran; unchecked links remain UNVERIFIED.',
    };
  }

  const apiKey = process.env.URLSCAN_API_KEY?.trim();
  if (!apiKey) {
    return {
      status: 'unavailable',
      reason: 'not_configured',
      consentGranted: true,
      verdictSummary:
        'External URLScan reputation lookup is not configured on this server (URLSCAN_API_KEY missing). Continuing with local analysis; result remains UNVERIFIED unless threats are found.',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const searchRes = await fetch(
      `https://urlscan.io/api/v1/search/?q=page.domain:${encodeURIComponent(hostname)}&size=1`,
      {
        headers: { 'API-Key': apiKey },
        signal: controller.signal,
      }
    );

    if (searchRes.ok) {
      const searchData = (await searchRes.json()) as {
        results?: Array<{
          _id?: string;
          task?: { time?: string; visibility?: 'private' | 'unlisted' | 'public' };
          verdicts?: { overall?: { malicious?: boolean; score?: number } };
          result?: string;
        }>;
      };
      const latest = searchData.results?.[0];
      if (latest?.verdicts?.overall) {
        const malicious = Boolean(latest.verdicts.overall.malicious);
        return {
          status: malicious ? 'malicious' : 'verified_clean',
          consentGranted: true,
          visibility: latest.task?.visibility ?? 'private',
          scanId: latest._id,
          reportUrl: latest._id ? `https://urlscan.io/result/${latest._id}/` : undefined,
          verdictSummary: malicious
            ? 'URLScan flagged this domain as malicious in an external scan.'
            : 'External URLScan intelligence found no malicious verdict for this domain.',
          checkedAt: latest.task?.time ?? new Date().toISOString(),
        };
      }
    }

    const submitRes = await fetch('https://urlscan.io/api/v1/scan/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'API-Key': apiKey,
      },
      body: JSON.stringify({
        url: normalizedUrl,
        visibility: 'private',
      }),
      signal: controller.signal,
    });

    if (submitRes.status === 400 || submitRes.status === 403) {
      return {
        status: 'unavailable',
        reason: 'private_unsupported',
        visibility: 'private',
        consentGranted: true,
        verdictSummary:
          'Private URLScan submission was declined by the configured API plan. PAUSE AI did not expose this link publicly; continuing local analysis as UNVERIFIED.',
      };
    }

    if (!submitRes.ok) {
      return {
        status: 'unavailable',
        reason: 'service_error',
        visibility: 'private',
        consentGranted: true,
        verdictSummary: `URLScan service returned HTTP ${submitRes.status}. Continuing local structural checks; unchecked links remain UNVERIFIED.`,
      };
    }

    const submitData = (await submitRes.json()) as { uuid?: string; result?: string; visibility?: 'private' | 'unlisted' | 'public' };
    return {
      status: 'pending',
      consentGranted: true,
      visibility: submitData.visibility ?? 'private',
      scanId: submitData.uuid,
      reportUrl: submitData.result,
      verdictSummary:
        'A private external URLScan sandbox check was queued and is still processing. Treat this link as UNVERIFIED until finished.',
      checkedAt: new Date().toISOString(),
    };
  } catch {
    return {
      status: 'unavailable',
      reason: 'service_error',
      consentGranted: true,
      verdictSummary:
        'External URLScan lookup timed out or could not be reached. Continuing local analysis; unchecked links remain UNVERIFIED.',
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function deriveUrlRiskLevel(
  heuristicScore: number,
  combinedScore: number,
  urlscan: UrlScanInfo
): RiskLevel {
  if (urlscan.status === 'malicious' || combinedScore >= 80) return 'Critical Scam';
  if (combinedScore >= 58) return 'High Risk';
  if (combinedScore >= 32) return 'Suspicious';
  if (heuristicScore >= 14) return 'Caution';
  // CRITICAL SAFETY RULE: Never declare a URL safe based only on appearance when external verification is missing/pending!
  if (urlscan.status === 'pending' || urlscan.status === 'unavailable') {
    return 'Unverified';
  }
  return combinedScore >= 14 ? 'Caution' : 'Low Risk';
}
