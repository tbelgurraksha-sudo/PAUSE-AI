import type { IncomingMessage, ServerResponse } from 'http';
import { handleAnalyzeMessage } from '../server-lib/handlers';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await handleAnalyzeMessage(req, res);
}
