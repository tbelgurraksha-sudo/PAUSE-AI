import type { IncomingMessage, ServerResponse } from 'http';
import { handleAnalyzeUrl } from '../server-lib/handlers';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await handleAnalyzeUrl(req, res);
}
