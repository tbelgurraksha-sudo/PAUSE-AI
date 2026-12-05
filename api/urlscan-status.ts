import type { IncomingMessage, ServerResponse } from 'http';
import { handleUrlScanStatus } from '../server-lib/handlers';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await handleUrlScanStatus(req, res);
}
