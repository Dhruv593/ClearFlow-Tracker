import type { Server as HttpServer, IncomingMessage } from 'http';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { WebSocket, WebSocketServer } from 'ws';
import {
  checkRateLimit,
  cleanEnv,
  getClientIpHash,
  getGeminiLiveModel,
  ipAuthBuckets,
  IP_AUTH_MAX_PER_MIN,
  IP_AUTH_WINDOW_MS,
  verifyFirebaseIdToken,
} from './financeChatHandler.js';

const ALLOWED_LANGUAGES = new Set(['auto', 'gu-IN', 'hi-IN', 'en-IN', 'en-US']);
const AUTH_TIMEOUT_MS = 6_000;
const MAX_SESSION_MS = 60_000;
const MAX_WS_PAYLOAD_BYTES = 64 * 1024;
const MAX_AUDIO_BASE64_LEN = 48 * 1024;
const MAX_CONCURRENT_PER_USER = 2;
const BASE64_PATTERN = /^[A-Za-z0-9+/=]+$/;

let cachedLiveClient: { apiKey: string; client: GoogleGenAI } | null = null;
const activeSessionsByUser = new Map<string, number>();

function getLiveAiClient(apiKey: string): GoogleGenAI {
  if (cachedLiveClient && cachedLiveClient.apiKey === apiKey) {
    return cachedLiveClient.client;
  }
  // Live API (BidiGenerateContent) requires apiVersion: 'v1beta'
  const client = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  cachedLiveClient = { apiKey, client };
  return client;
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore send error on closing socket
    }
  }
}

function isSameOriginUpgrade(req: IncomingMessage): boolean {
  const originHeader = req.headers.origin;
  if (!originHeader || typeof originHeader !== 'string') return false;
  const hostHeader = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (!hostHeader) return false;
  try {
    const originHost = new URL(originHeader).host.toLowerCase();
    const expectedHost = hostHeader.split(',')[0].trim().toLowerCase();
    return originHost === expectedHost;
  } catch {
    return false;
  }
}

function incrementUserSession(uid: string): boolean {
  const current = activeSessionsByUser.get(uid) ?? 0;
  if (current >= MAX_CONCURRENT_PER_USER) return false;
  activeSessionsByUser.set(uid, current + 1);
  return true;
}

function decrementUserSession(uid: string): void {
  const current = activeSessionsByUser.get(uid) ?? 0;
  if (current <= 1) {
    activeSessionsByUser.delete(uid);
  } else {
    activeSessionsByUser.set(uid, current - 1);
  }
}

export function attachLiveTranscribeWebSocket(server: HttpServer): WebSocketServer {
  const wss = new WebSocketServer({
    server,
    path: '/api/live-transcribe',
    maxPayload: MAX_WS_PAYLOAD_BYTES,
  });

  wss.on('connection', (clientWs: WebSocket, req: IncomingMessage) => {
    if (!isSameOriginUpgrade(req)) {
      sendJson(clientWs, { type: 'error', error: 'Connection origin is not allowed.' });
      clientWs.close(1008, 'Forbidden origin');
      return;
    }

    const apiKey = cleanEnv(process.env.GEMINI_API_KEY);
    if (!apiKey) {
      sendJson(clientWs, {
        type: 'error',
        error: 'Live voice is not configured yet. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      clientWs.close(1011, 'Missing API key');
      return;
    }

    const ipHash = getClientIpHash(req.headers);
    if (!checkRateLimit(ipAuthBuckets, ipHash, IP_AUTH_WINDOW_MS, IP_AUTH_MAX_PER_MIN)) {
      sendJson(clientWs, { type: 'error', error: 'Too many voice sessions. Please wait a moment.' });
      clientWs.close(1008, 'Rate limited');
      return;
    }

    let authedUid: string | null = null;
    let sessionReady = false;
    let cleanedUp = false;
    let liveSession: { sendRealtimeInput: (input: { audio: { data: string; mimeType: string } }) => void; close: () => void } | null = null;

    const authTimer = setTimeout(() => {
      if (!authedUid && !cleanedUp) {
        sendJson(clientWs, { type: 'error', error: 'Voice authentication timed out.' });
        clientWs.close(1008, 'Auth timeout');
      }
    }, AUTH_TIMEOUT_MS);

    let maxSessionTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      clearTimeout(authTimer);
      if (maxSessionTimer) clearTimeout(maxSessionTimer);
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // Ignore close error
        }
        liveSession = null;
      }
      if (authedUid) {
        decrementUserSession(authedUid);
        authedUid = null;
      }
    };

    clientWs.on('close', cleanup);
    clientWs.on('error', cleanup);

    clientWs.on('message', (rawData) => {
      void (async () => {
        if (cleanedUp) return;
        let msg: Record<string, unknown>;
        try {
          const text = typeof rawData === 'string' ? rawData : rawData.toString('utf8');
          const parsed = JSON.parse(text) as unknown;
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
          msg = parsed as Record<string, unknown>;
        } catch {
          return;
        }

        const msgType = typeof msg.type === 'string' ? msg.type : '';

        if (msgType === 'stop') {
          sendJson(clientWs, { type: 'stopped' });
          cleanup();
          clientWs.close(1000, 'Stopped');
          return;
        }

        if (!authedUid) {
          if (msgType !== 'auth' || typeof msg.token !== 'string') {
            sendJson(clientWs, { type: 'error', error: 'Authentication required.' });
            clientWs.close(1008, 'Auth required');
            return;
          }

          clearTimeout(authTimer);
          const authResult = await verifyFirebaseIdToken(`Bearer ${msg.token}`);
          if (cleanedUp) return;
          if (!authResult.ok) {
            sendJson(clientWs, { type: 'error', error: authResult.error });
            clientWs.close(1008, 'Unauthorized');
            return;
          }

          if (!incrementUserSession(authResult.uid)) {
            sendJson(clientWs, {
              type: 'error',
              error: 'Another live voice session is already active.',
            });
            clientWs.close(1008, 'Too many sessions');
            return;
          }
          authedUid = authResult.uid;

          const requestedLang = typeof msg.language === 'string' ? msg.language.trim() : 'auto';
          const safeLang = ALLOWED_LANGUAGES.has(requestedLang) ? requestedLang : 'auto';
          const languageCodes = safeLang === 'auto' ? [] : [safeLang];

          try {
            const liveModel = getGeminiLiveModel();
            const liveAi = getLiveAiClient(apiKey);
            const session = await liveAi.live.connect({
              model: liveModel,
              config: {
                responseModalities: [Modality.TEXT],
                inputAudioTranscription: {
                  languageCodes,
                },
              },
              callbacks: {
                onmessage: (message: LiveServerMessage) => {
                  if (cleanedUp) return;
                  const content = message.serverContent;
                  if (content?.interimInputTranscription?.text) {
                    sendJson(clientWs, {
                      type: 'interim',
                      text: content.interimInputTranscription.text,
                    });
                  }
                  if (content?.inputTranscription?.text) {
                    sendJson(clientWs, {
                      type: 'final',
                      text: content.inputTranscription.text,
                    });
                  }
                },
                onerror: () => {
                  if (cleanedUp) return;
                  sendJson(clientWs, {
                    type: 'error',
                    error: 'Live transcription connection interrupted.',
                  });
                  cleanup();
                  clientWs.close(1011, 'Upstream error');
                },
                onclose: () => {
                  if (cleanedUp) return;
                  cleanup();
                  if (clientWs.readyState === WebSocket.OPEN) {
                    clientWs.close(1000, 'Session ended');
                  }
                },
              },
            });

            if (cleanedUp) {
              try {
                session.close();
              } catch {
                // Ignore
              }
              return;
            }

            liveSession = session;
            sessionReady = true;

            maxSessionTimer = setTimeout(() => {
              if (!cleanedUp) {
                sendJson(clientWs, { type: 'timeout', error: 'Maximum live session length reached.' });
                cleanup();
                clientWs.close(1000, 'Session limit');
              }
            }, MAX_SESSION_MS);

            sendJson(clientWs, { type: 'ready', model: liveModel });
          } catch {
            sendJson(clientWs, {
              type: 'error',
              error: 'Unable to start live voice right now. Please try again.',
            });
            cleanup();
            clientWs.close(1011, 'Connect failed');
          }
          return;
        }

        if (msgType === 'audio' && sessionReady && liveSession) {
          const data = msg.data;
          if (
            typeof data !== 'string' ||
            data.length === 0 ||
            data.length > MAX_AUDIO_BASE64_LEN ||
            !BASE64_PATTERN.test(data)
          ) {
            return;
          }
          try {
            liveSession.sendRealtimeInput({
              audio: { data, mimeType: 'audio/pcm;rate=16000' },
            });
          } catch {
            // Upstream closed or rejected chunk
          }
        }
      })();
    });
  });

  return wss;
}
