import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleVerifyUrlHttp } from '../server/lib/handlers.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await handleVerifyUrlHttp(req, res);
}
