import type { IncomingMessage, ServerResponse } from 'http';
import { handleAnalyzeVoice } from '../server-lib/handlers';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await handleAnalyzeVoice(req, res);
}
