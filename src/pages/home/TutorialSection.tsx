import { useMemo, useRef, useState } from 'react';
import { Download, Play, RotateCcw } from 'lucide-react';

interface TutorialChapter {
  id: string;
  label: string;
  timeLabel: string;
  startSec: number;
}

const TUTORIAL_CHAPTERS: ReadonlyArray<TutorialChapter> = [
  { id: 'login', label: 'Sign in', timeLabel: '0:09', startSec: 8.55 },
  { id: 'overview', label: 'Overview', timeLabel: '0:15', startSec: 15.27 },
  { id: 'quickadd', label: 'Quick add', timeLabel: '0:25', startSec: 24.68 },
  { id: 'voice', label: 'Voice', timeLabel: '0:35', startSec: 34.83 },
  { id: 'transactions', label: 'Transactions', timeLabel: '0:44', startSec: 43.98 },
  { id: 'budgets', label: 'Budgets & bills', timeLabel: '0:53', startSec: 52.97 },
  { id: 'statement', label: 'Statements', timeLabel: '1:00', startSec: 60.46 },
  { id: 'assistant', label: 'Ask AI & themes', timeLabel: '1:08', startSec: 68.19 },
];

const GLASS_ON_CANVAS =
  'bg-white/76 dark:bg-surface-container-lowest/68 backdrop-blur-lg border border-white/80 dark:border-white/12 shadow-[0_22px_58px_-18px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_24px_64px_-18px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(255,255,255,0.08)]';

export function TutorialSection() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hasStarted, setHasStarted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackError, setPlaybackError] = useState(false);

  const activeChapterId = useMemo(() => {
    let matched: string | null = null;
    for (const chapter of TUTORIAL_CHAPTERS) {
      if (currentTime >= chapter.startSec - 0.15) {
        matched = chapter.id;
      }
    }
    return matched;
  }, [currentTime]);

  const handlePlayStart = () => {
    const el = videoRef.current;
    if (!el) return;
    setPlaybackError(false);
    setHasStarted(true);
    void el.play().catch(() => {
      setPlaybackError(true);
    });
  };

  const handleJump = (startSec: number) => {
    const el = videoRef.current;
    if (!el) return;
    setPlaybackError(false);
    setHasStarted(true);
    el.currentTime = startSec;
    setCurrentTime(startSec);
    void el.play().catch(() => {
      // Browser may keep paused if autoplay policy blocks; user can press play.
    });
  };

  const handleRetry = () => {
    const el = videoRef.current;
    setPlaybackError(false);
    if (!el) return;
    el.load();
    void el.play().catch(() => {
      setPlaybackError(true);
    });
  };

  return (
    <section
      id="tutorial"
      aria-labelledby="tutorial-heading"
      className="relative px-4 sm:px-6 lg:px-8 pt-6 pb-16 sm:pt-10 sm:pb-24 overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[300px] rounded-full bg-primary/10 dark:bg-primary/15 blur-[110px]"
      />

      <div className="relative z-10 max-w-[1040px] mx-auto flex flex-col items-center gap-7 sm:gap-9">
        <div className="text-center flex flex-col items-center gap-2.5">
          <span className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-primary">
            Product tutorial
          </span>
          <h2
            id="tutorial-heading"
            className="font-headline font-semibold text-on-surface tracking-[-0.03em] text-balance"
            style={{ fontSize: 'clamp(1.85rem, 3.4vw, 2.75rem)', lineHeight: 1.08 }}
          >
            See Clearflow in 85 seconds.
          </h2>
          <p className="font-body text-[15px] text-on-surface-variant max-w-[560px] leading-relaxed">
            A full horizontal walkthrough from Google sign-in through overview, voice entry, budgets, statements, and Ask AI.
          </p>
        </div>

        <div className={`w-full rounded-lg p-2 sm:p-3 flex flex-col gap-3 ${GLASS_ON_CANVAS}`}>
          <div className="relative w-full aspect-video rounded-md overflow-hidden bg-slate-950">
            {playbackError ? (
              <div className="relative w-full h-full flex items-center justify-center">
                <img
                  src="/clearflow-tutorial-poster.jpg"
                  alt="Clearflow product tutorial preview"
                  className="absolute inset-0 w-full h-full object-cover opacity-55"
                />
                <div className="relative z-10 flex flex-col items-center gap-3 px-6 text-center">
                  <p className="font-body text-[14px] text-white">
                    Could not stream the video right now.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleRetry}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary font-body text-[13px] font-medium hover:bg-primary-container cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Retry</span>
                    </button>
                    <a
                      href="/clearflow-tutorial.mp4"
                      download="clearflow-tutorial-1080p.mp4"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-white/90 text-slate-900 font-body text-[13px] font-medium hover:bg-white cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download MP4</span>
                    </a>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  controls={hasStarted}
                  playsInline
                  preload="metadata"
                  poster="/clearflow-tutorial-poster.jpg"
                  onPlay={() => setHasStarted(true)}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  onError={() => setPlaybackError(true)}
                  className="w-full h-full object-cover"
                >
                  <source src="/clearflow-tutorial.mp4" type="video/mp4" />
                  <track
                    kind="captions"
                    src="/clearflow-tutorial.vtt"
                    srcLang="en"
                    label="English"
                    default
                  />
                  Your browser does not support video playback. You can download the tutorial MP4 below.
                </video>

                {!hasStarted && (
                  <button
                    type="button"
                    onClick={handlePlayStart}
                    aria-label="Play Clearflow tutorial video"
                    className="group absolute inset-0 w-full h-full flex items-center justify-center bg-slate-950/15 hover:bg-slate-950/25 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
                  >
                    <span className="inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-primary text-on-primary shadow-[0_18px_42px_-10px_rgba(0,55,176,0.75)] transition-transform duration-200 group-hover:scale-105">
                      <Play className="w-7 h-7 sm:w-8 sm:h-8 ml-0.5 fill-current" aria-hidden="true" />
                    </span>
                  </button>
                )}
              </>
            )}
          </div>

          <div className="px-1 sm:px-2 pb-1 flex flex-col gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {TUTORIAL_CHAPTERS.map((chapter) => {
                const isActive = activeChapterId === chapter.id;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => handleJump(chapter.startSec)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm font-body text-[12px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-primary text-on-primary border-primary font-medium'
                        : 'bg-white/60 dark:bg-white/[0.05] text-on-surface-variant border-outline-variant/65 hover:text-on-surface hover:border-primary/45'
                    }`}
                  >
                    <span className="font-mono text-[11px] opacity-80 tabular-nums">
                      {chapter.timeLabel}
                    </span>
                    <span>{chapter.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-outline-variant/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <p className="font-body text-[12px] text-on-surface-variant tabular-nums">
                1920×1080 · 1:24 · Voiceover, music &amp; captions included
              </p>
              <a
                href="/clearflow-tutorial.mp4"
                download="clearflow-tutorial-1080p.mp4"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary font-body text-[13px] font-medium hover:bg-primary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download MP4 (1080p)</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
