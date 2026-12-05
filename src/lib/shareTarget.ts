export interface SharedPayload {
  title: string;
  text: string;
  url: string;
  detectedSingleUrl: string;
}

const SINGLE_URL_PATTERN = /^(https?:\/\/[^\s]+|www\.[^\s]+)$/i;
const EMBEDDED_URL_PATTERN = /https?:\/\/[^\s<>"{}|\\^`[\]]+/i;

export function extractSharedPayload(
  pathname: string,
  search: string
): SharedPayload | null {
  const params = new URLSearchParams(search);
  const hasShareParams =
    params.has('text') || params.has('url') || params.has('title');
  const isShareRoute = pathname === '/share-target' || pathname === '/share-target/';

  if (!isShareRoute && !hasShareParams) {
    return null;
  }

  const rawTitle = (params.get('title') || '').trim().slice(0, 300);
  const rawText = (params.get('text') || '').trim().slice(0, 15000);
  let rawUrl = (params.get('url') || '').trim().slice(0, 2048);

  // Android apps (like SMS, WhatsApp, Chrome) often share the URL inside `text`
  let detectedSingleUrl = rawUrl;
  if (!detectedSingleUrl && rawText) {
    if (SINGLE_URL_PATTERN.test(rawText)) {
      detectedSingleUrl = rawText;
    } else {
      const embedded = rawText.match(EMBEDDED_URL_PATTERN);
      if (embedded) {
        detectedSingleUrl = embedded[0];
      }
    }
  }

  if (!rawTitle && !rawText && !rawUrl && !isShareRoute) {
    return null;
  }

  return {
    title: rawTitle,
    text: rawText,
    url: rawUrl,
    detectedSingleUrl,
  };
}

export function clearShareTargetFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    if (
      window.location.pathname.startsWith('/share-target') ||
      window.location.search
    ) {
      window.history.replaceState({}, '', '/');
    }
  } catch {
    // Ignore history replace failures
  }
}
