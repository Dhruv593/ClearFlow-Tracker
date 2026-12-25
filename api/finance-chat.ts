import { handleFinanceChatStream, StreamResponseLike } from '../server/financeChatHandler.js';

interface VercelRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export default async function handler(req: VercelRequest, res: StreamResponseLike): Promise<void> {
  await handleFinanceChatStream(
    {
      method: req.method,
      headers: req.headers,
      body: req.body,
    },
    res
  );
}
