import { useCallback, useEffect, useRef, useState } from 'react';
import { auth } from '../config/firebase';

export type VoiceLanguage = 'auto' | 'gu-IN' | 'hi-IN' | 'en-IN';
export type VoiceStatus = 'idle' | 'connecting' | 'listening' | 'error';
export type VoiceEngine = 'gemini-live' | 'browser' | null;

export const VOICE_LANGUAGE_OPTIONS: ReadonlyArray<{
  code: VoiceLanguage;
  label: string;
  shortLabel: string;
  hint: string;
}> = [
  { code: 'auto', label: 'Auto', shortLabel: 'Auto', hint: 'Try "Petrol 500 UPI" or "પેટ્રોલ 500 રૂપિયા"' },
  { code: 'gu-IN', label: 'ગુજરાતી', shortLabel: 'ગુ', hint: 'બોલો: "પેટ્રોલ માટે 500 રૂપિયા UPI થી"' },
  { code: 'hi-IN', label: 'हिन्दी', shortLabel: 'हि', hint: 'बोलें: "पेट्रोल के 500 रुपये UPI से"' },
  { code: 'en-IN', label: 'English', shortLabel: 'EN', hint: 'Say: "Petrol 500 rupees via UPI"' },
];

const LANG_STORAGE_KEY = 'clearflow_voice_lang';
const TARGET_SAMPLE_RATE = 16000;
const CHUNK_TARGET_SAMPLES = 2048; // ~128ms @ 16kHz for smooth low-latency streaming

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstanceLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function loadSavedLanguage(): VoiceLanguage {
  if (typeof window === 'undefined') return 'auto';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'auto' || saved === 'gu-IN' || saved === 'hi-IN' || saved === 'en-IN') {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'auto';
}

function resampleTo16kHz(input: Float32Array, inputRate: number): Float32Array {
  if (inputRate === TARGET_SAMPLE_RATE) return input;
  const ratio = inputRate / TARGET_SAMPLE_RATE;
  const outputLength = Math.max(1, Math.round(input.length / ratio));
  const output = new Float32Array(outputLength);
  for (let i = 0; i < outputLength; i += 1) {
    const idx = i * ratio;
    const low = Math.floor(idx);
    const high = Math.min(low + 1, input.length - 1);
    const weight = idx - low;
    output[i] = input[low] * (1 - weight) + input[high] * weight;
  }
  return output;
}

function floatToPcm16Base64(samples: Float32Array): string {
  const buffer = new ArrayBuffer(samples.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, i + step);
    binary += String.fromCharCode(...slice);
  }
  return window.btoa(binary);
}

function formatMicError(err: unknown): string {
  const name = err instanceof Error ? err.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Microphone permission was blocked. Allow microphone access and try again.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone was found on this device.';
  }
  if (name === 'NotReadableError') {
    return 'Your microphone is busy in another app. Close it and try again.';
  }
  return 'Could not access your microphone. Please check your device settings.';
}

function joinTranscriptParts(finalText: string, interimText: string): string {
  const f = finalText.trim();
  const i = interimText.trim();
  if (f && i) return `${f} ${i}`;
  return f || i;
}

export interface UseLiveVoiceOptions {
  silenceTimeoutMs?: number;
  onTranscriptChange?: (combined: string) => void;
  onSessionComplete?: (finalTranscript: string) => void;
  onSilenceTimeout?: () => void;
}

const DEFAULT_SILENCE_MS = 5000;
const SPEECH_LEVEL_THRESHOLD = 0.09;

export function useLiveVoice(options?: UseLiveVoiceOptions) {
  const silenceTimeoutMs = options?.silenceTimeoutMs ?? DEFAULT_SILENCE_MS;

  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [engine, setEngine] = useState<VoiceEngine>(null);
  const [language, setLanguageState] = useState<VoiceLanguage>(loadSavedLanguage);
  const [finalTranscript, setFinalTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);
  const [silenceRemainingSec, setSilenceRemainingSec] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onTranscriptChangeRef = useRef(options?.onTranscriptChange);
  const onSessionCompleteRef = useRef(options?.onSessionComplete);
  const onSilenceTimeoutRef = useRef(options?.onSilenceTimeout);
  onTranscriptChangeRef.current = options?.onTranscriptChange;
  onSessionCompleteRef.current = options?.onSessionComplete;
  onSilenceTimeoutRef.current = options?.onSilenceTimeout;

  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const pcmQueueRef = useRef<Float32Array[]>([]);
  const pcmQueueLenRef = useRef(0);
  const finalRef = useRef('');
  const interimRef = useRef('');
  const stoppingRef = useRef(false);
  const serverReadyRef = useRef(false);
  const explicitServerErrorRef = useRef(false);
  const lastLevelUpdateRef = useRef(0);
  const lastActivityAtRef = useRef(0);
  const silenceIntervalRef = useRef<number | null>(null);
  const meterAnimRef = useRef<number | null>(null);
  const activeEngineRef = useRef<VoiceEngine>(null);

  const clearSilenceWatchdog = useCallback(() => {
    if (silenceIntervalRef.current !== null) {
      window.clearInterval(silenceIntervalRef.current);
      silenceIntervalRef.current = null;
    }
    setSilenceRemainingSec(null);
  }, []);

  const markVoiceActivity = useCallback(() => {
    lastActivityAtRef.current = Date.now();
    setSilenceRemainingSec(null);
  }, []);

  const setLanguage = useCallback((next: VoiceLanguage) => {
    setLanguageState(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage failures
    }
  }, []);

  const notifyTranscript = useCallback(
    (nextFinal: string, nextInterim: string) => {
      const hadText = Boolean(nextFinal.trim() || nextInterim.trim());
      finalRef.current = nextFinal;
      interimRef.current = nextInterim;
      setFinalTranscript(nextFinal);
      setInterimTranscript(nextInterim);
      if (hadText) {
        markVoiceActivity();
      }
      const combined = joinTranscriptParts(nextFinal, nextInterim);
      onTranscriptChangeRef.current?.(combined);
    },
    [markVoiceActivity]
  );

  const cleanupMedia = useCallback(() => {
    clearSilenceWatchdog();
    if (meterAnimRef.current !== null) {
      window.cancelAnimationFrame(meterAnimRef.current);
      meterAnimRef.current = null;
    }
    if (processorRef.current) {
      try {
        processorRef.current.onaudioprocess = null;
        processorRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore
      }
      sourceNodeRef.current = null;
    }
    if (audioCtxRef.current) {
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      void ctx.close().catch(() => {});
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    pcmQueueRef.current = [];
    pcmQueueLenRef.current = 0;
    setAudioLevel(0);
  }, [clearSilenceWatchdog]);

  const cleanupAll = useCallback(() => {
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // Ignore
      }
    }
    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'stop' }));
        }
        ws.close();
      } catch {
        // Ignore
      }
    }
    serverReadyRef.current = false;
    activeEngineRef.current = null;
    cleanupMedia();
  }, [cleanupMedia]);

  const flushPcmBuffer = useCallback(() => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !serverReadyRef.current) return;
    while (pcmQueueLenRef.current >= CHUNK_TARGET_SAMPLES) {
      const combined = new Float32Array(pcmQueueLenRef.current);
      let offset = 0;
      for (const chunk of pcmQueueRef.current) {
        combined.set(chunk, offset);
        offset += chunk.length;
      }
      const sendChunk = combined.subarray(0, CHUNK_TARGET_SAMPLES);
      const remainder = combined.subarray(CHUNK_TARGET_SAMPLES);
      pcmQueueRef.current = remainder.length > 0 ? [remainder] : [];
      pcmQueueLenRef.current = remainder.length;

      try {
        ws.send(
          JSON.stringify({
            type: 'audio',
            data: floatToPcm16Base64(sendChunk),
          })
        );
      } catch {
        break;
      }
    }
  }, []);

  const finishSession = useCallback(
    (finalText: string) => {
      cleanupAll();
      setEngine(null);
      setStatus('idle');
      const trimmed = finalText.trim();
      if (trimmed) {
        onSessionCompleteRef.current?.(trimmed);
      }
    },
    [cleanupAll]
  );

  const startSilenceWatchdog = useCallback(() => {
    clearSilenceWatchdog();
    lastActivityAtRef.current = Date.now();
    silenceIntervalRef.current = window.setInterval(() => {
      if (stoppingRef.current) return;
      const elapsed = Date.now() - lastActivityAtRef.current;
      const remainingMs = Math.max(0, silenceTimeoutMs - elapsed);
      // Only show countdown during the final 3.5 seconds of quiet so it feels calm, not frantic
      if (remainingMs <= 3500 && remainingMs > 0) {
        setSilenceRemainingSec(Math.ceil(remainingMs / 1000));
      } else {
        setSilenceRemainingSec(null);
      }
      if (remainingMs <= 0) {
        const combined = joinTranscriptParts(finalRef.current, interimRef.current);
        stoppingRef.current = true;
        clearSilenceWatchdog();
        if (combined.trim()) {
          notifyTranscript(combined, '');
          finishSession(combined);
        } else {
          cleanupAll();
          setEngine(null);
          setStatus('idle');
          onSilenceTimeoutRef.current?.();
        }
      }
    }, 250);
  }, [clearSilenceWatchdog, cleanupAll, finishSession, notifyTranscript, silenceTimeoutMs]);

  const startBrowserFallback = useCallback(
    (lang: VoiceLanguage): boolean => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) return false;

      cleanupAll();
      stoppingRef.current = false;
      activeEngineRef.current = 'browser';
      setEngine('browser');
      setStatus('listening');
      setError(null);
      startSilenceWatchdog();

      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = lang === 'auto' ? 'en-IN' : lang;
      recognitionRef.current = rec;

      const baseFinal = finalRef.current;
      let sessionFinal = '';

      rec.onresult = (event) => {
        if (stoppingRef.current) return;
        let nextInterim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const res = event.results[i];
          const text = res[0]?.transcript ?? '';
          if (res.isFinal) {
            sessionFinal += `${text} `;
          } else {
            nextInterim += text;
          }
        }
        const mergedFinal = [baseFinal.trim(), sessionFinal.trim()].filter(Boolean).join(' ');
        notifyTranscript(mergedFinal, nextInterim.trim());
        setAudioLevel(nextInterim.trim() ? 0.55 : 0.15);
      };

      rec.onerror = (event) => {
        if (event.error === 'no-speech' || event.error === 'aborted') return;
        const msg =
          event.error === 'not-allowed' || event.error === 'service-not-allowed'
            ? 'Microphone permission was blocked. Allow microphone access and try again.'
            : 'Live browser speech recognition stopped unexpectedly. Please try again.';
        setError(msg);
        cleanupAll();
        setEngine(null);
        setStatus('error');
      };

      rec.onend = () => {
        if (!stoppingRef.current && recognitionRef.current === rec) {
          const combined = joinTranscriptParts(finalRef.current, interimRef.current);
          notifyTranscript(combined, '');
          finishSession(combined);
        }
      };

      try {
        rec.start();
        return true;
      } catch {
        cleanupAll();
        setEngine(null);
        return false;
      }
    },
    [cleanupAll, finishSession, notifyTranscript, startSilenceWatchdog]
  );

  const start = useCallback(async () => {
    if (status === 'connecting' || status === 'listening') return;

    cleanupAll();
    stoppingRef.current = false;
    explicitServerErrorRef.current = false;
    serverReadyRef.current = false;
    setError(null);
    notifyTranscript('', '');
    setStatus('connecting');

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      const ok = startBrowserFallback(language);
      if (!ok) {
        setError('Live voice input is not supported in this browser.');
        setStatus('error');
      }
      return;
    }

    let idToken = '';
    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('Please sign in to use live voice.');
      }
      idToken = await user.getIdToken();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please sign in to use live voice.');
      setStatus('error');
      return;
    }

    let mediaStream: MediaStream;
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err) {
      setError(formatMicError(err));
      setStatus('error');
      return;
    }

    if (stoppingRef.current) {
      for (const track of mediaStream.getTracks()) track.stop();
      return;
    }

    streamRef.current = mediaStream;

    try {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtxCtor();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(mediaStream);
      sourceNodeRef.current = source;

      const processor = audioCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      const inputRate = audioCtx.sampleRate;
      processor.onaudioprocess = (event) => {
        if (stoppingRef.current || activeEngineRef.current !== 'gemini-live') return;
        const raw = event.inputBuffer.getChannelData(0);

        let sumSq = 0;
        for (let i = 0; i < raw.length; i += 1) {
          sumSq += raw[i] * raw[i];
        }
        const rms = Math.sqrt(sumSq / raw.length);
        const now = performance.now();
        const normalized = Math.min(1, rms * 5.2);
        if (normalized >= SPEECH_LEVEL_THRESHOLD && serverReadyRef.current) {
          lastActivityAtRef.current = Date.now();
        }
        if (now - lastLevelUpdateRef.current > 65) {
          lastLevelUpdateRef.current = now;
          setAudioLevel(normalized);
        }

        const resampled = resampleTo16kHz(raw, inputRate);
        pcmQueueRef.current.push(resampled);
        pcmQueueLenRef.current += resampled.length;
        // Cap pre-ready buffer to ~1.5s so memory stays tiny
        while (pcmQueueLenRef.current > TARGET_SAMPLE_RATE * 1.5 && pcmQueueRef.current.length > 1) {
          const dropped = pcmQueueRef.current.shift();
          if (dropped) pcmQueueLenRef.current -= dropped.length;
        }
        if (serverReadyRef.current) {
          flushPcmBuffer();
        }
      };

      // Mute monitor output so the user doesn't hear microphone feedback
      const silentGain = audioCtx.createGain();
      silentGain.gain.value = 0;
      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(audioCtx.destination);
    } catch {
      cleanupMedia();
      const ok = startBrowserFallback(language);
      if (!ok) {
        setError('Could not initialize live audio capture in this browser.');
        setStatus('error');
      }
      return;
    }

    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.host}/api/live-transcribe`;
    activeEngineRef.current = 'gemini-live';

    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl);
    } catch {
      cleanupAll();
      const ok = startBrowserFallback(language);
      if (!ok) {
        setError('Live voice connection is unavailable in this browser.');
        setStatus('error');
      }
      return;
    }

    wsRef.current = ws;

    ws.onopen = () => {
      if (stoppingRef.current || wsRef.current !== ws) return;
      ws.send(JSON.stringify({ type: 'auth', token: idToken, language }));
    };

    ws.onmessage = (event) => {
      if (stoppingRef.current || wsRef.current !== ws) return;
      let msg: { type?: string; text?: string; error?: string };
      try {
        msg = JSON.parse(String(event.data)) as { type?: string; text?: string; error?: string };
      } catch {
        return;
      }

      if (msg.type === 'ready') {
        serverReadyRef.current = true;
        setEngine('gemini-live');
        setStatus('listening');
        startSilenceWatchdog();
        flushPcmBuffer();
        return;
      }

      if (msg.type === 'interim' && typeof msg.text === 'string') {
        notifyTranscript(finalRef.current, msg.text);
        return;
      }

      if (msg.type === 'final' && typeof msg.text === 'string') {
        const nextFinal = [finalRef.current.trim(), msg.text.trim()].filter(Boolean).join(' ');
        notifyTranscript(nextFinal, '');
        return;
      }

      if (msg.type === 'timeout') {
        const combined = joinTranscriptParts(finalRef.current, interimRef.current);
        notifyTranscript(combined, '');
        finishSession(combined);
        return;
      }

      if (msg.type === 'error') {
        explicitServerErrorRef.current = true;
        setError(msg.error || 'Live voice session encountered an error.');
        cleanupAll();
        setEngine(null);
        setStatus('error');
      }
    };

    ws.onerror = () => {
      if (stoppingRef.current || wsRef.current !== ws) return;
      if (!serverReadyRef.current && !explicitServerErrorRef.current) {
        // Likely running on stateless serverless hosting without WebSocket support
        cleanupAll();
        const ok = startBrowserFallback(language);
        if (!ok) {
          setError('Live voice is unavailable right now. Please try again.');
          setStatus('error');
        }
      }
    };

    ws.onclose = () => {
      if (stoppingRef.current || wsRef.current !== ws) return;
      if (!serverReadyRef.current && !explicitServerErrorRef.current) {
        cleanupAll();
        const ok = startBrowserFallback(language);
        if (!ok) {
          setError('Live voice connection closed. Please try again.');
          setStatus('error');
        }
        return;
      }
      if (!explicitServerErrorRef.current) {
        const combined = joinTranscriptParts(finalRef.current, interimRef.current);
        notifyTranscript(combined, '');
        finishSession(combined);
      }
    };
  }, [
    cleanupAll,
    cleanupMedia,
    finishSession,
    flushPcmBuffer,
    language,
    notifyTranscript,
    startBrowserFallback,
    startSilenceWatchdog,
    status,
  ]);

  const stop = useCallback(() => {
    if (status !== 'listening' && status !== 'connecting') return;
    stoppingRef.current = true;
    const combined = joinTranscriptParts(finalRef.current, interimRef.current);
    notifyTranscript(combined, '');
    finishSession(combined);
  }, [finishSession, notifyTranscript, status]);

  const reset = useCallback(() => {
    stoppingRef.current = true;
    cleanupAll();
    setEngine(null);
    setStatus('idle');
    setError(null);
    notifyTranscript('', '');
  }, [cleanupAll, notifyTranscript]);

  useEffect(() => {
    return () => {
      stoppingRef.current = true;
      cleanupAll();
    };
  }, [cleanupAll]);

  const combinedTranscript = joinTranscriptParts(finalTranscript, interimTranscript);

  return {
    status,
    engine,
    language,
    setLanguage,
    transcript: finalTranscript,
    interimTranscript,
    combinedTranscript,
    audioLevel,
    silenceRemainingSec,
    error,
    start,
    stop,
    reset,
    isListening: status === 'listening',
    isConnecting: status === 'connecting',
  };
}
