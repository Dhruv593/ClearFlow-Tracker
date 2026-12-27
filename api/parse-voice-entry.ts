import { handleParseVoiceEntry } from '../server/parseVoiceEntryHandler.js';

interface VercelRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface VercelResponse {
  status(code: number): VercelResponse;
  json(payload: Record<string, unknown>): void;
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const result = await handleParseVoiceEntry({
    method: req.method,
    headers: req.headers,
    body: req.body,
  });
  res.status(result.status).json(result.body);
}
