import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  X,
  Play,
  Pause,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Download,
  Film,
  Loader2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'react-hot-toast';
import { cn } from '../lib/utils';
import {
  VIDEO_SCENES,
  VIDEO_WIDTH,
  VIDEO_HEIGHT,
  TOTAL_VIDEO_DURATION_MS,
  renderVideoFrame,
} from '../lib/featureVideoScenes';

interface FeatureVideoModalProps {
  onClose: () => void;
}

function formatTime(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function getSceneAtTime(timeMs: number): { index: number; startMs: number } {
  let acc = 0;
  for (let i = 0; i < VIDEO_SCENES.length; i++) {
    const dur = VIDEO_SCENES[i].durationMs;
    if (timeMs < acc + dur || i === VIDEO_SCENES.length - 1) {
      return { index: i, startMs: acc };
    }
    acc += dur;
  }
  return { index: 0, startMs: 0 };
}

function getSceneStartMs(sceneIndex: number): number {
  let acc = 0;
  for (let i = 0; i < sceneIndex; i++) {
    acc += VIDEO_SCENES[i].durationMs;
  }
  return acc;
}

export default function FeatureVideoModal({ onClose }: FeatureVideoModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);
  const timeRef = useRef<number>(0);
  const spokenSceneRef = useRef<number>(-1);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const isExportingRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [speed, setSpeed] = useState<1 | 1.25 | 1.5>(1);
  const [voiceOn, setVoiceOn] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);

  const speechSupported = useMemo(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window,
    []
  );

  const currentSceneInfo = useMemo(
    () => getSceneAtTime(currentTimeMs),
    [currentTimeMs]
  );
  const activeScene = VIDEO_SCENES[currentSceneInfo.index];

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const speakScene = useCallback(
    (sceneIdx: number) => {
      if (!voiceOn || !speechSupported) return;
      const scene = VIDEO_SCENES[sceneIdx];
      if (!scene) return;
      stopSpeech();
      const utter = new SpeechSynthesisUtterance(scene.narration);
      utter.rate = Math.min(1.4, speed * 0.98);
      utter.lang = 'en-IN';
      window.speechSynthesis.speak(utter);
    },
    [voiceOn, speechSupported, speed, stopSpeech]
  );

  const drawAt = useCallback((ms: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderVideoFrame(ctx, ms);
  }, []);

  // Draw initial frame immediately and ensure fonts refresh cleanly once loaded
  useEffect(() => {
    drawAt(timeRef.current);
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(() => drawAt(timeRef.current));
    }
  }, [drawAt]);

  // Main smooth playback loop
  useEffect(() => {
    if (!isPlaying || isExporting) {
      lastFrameRef.current = null;
      return;
    }

    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const delta = (now - lastFrameRef.current) * speed;
      lastFrameRef.current = now;

      let next = timeRef.current + delta;
      if (next >= TOTAL_VIDEO_DURATION_MS) {
        next = TOTAL_VIDEO_DURATION_MS;
        timeRef.current = next;
        drawAt(next);
        setCurrentTimeMs(next);
        setIsPlaying(false);
        return;
      }

      timeRef.current = next;
      drawAt(next);
      setCurrentTimeMs(next);

      const { index } = getSceneAtTime(next);
      if (voiceOn && spokenSceneRef.current !== index) {
        spokenSceneRef.current = index;
        speakScene(index);
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, isExporting, speed, voiceOn, drawAt, speakScene]);

  // Cleanup speech and active recording on unmount
  useEffect(() => {
    return () => {
      stopSpeech();
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== 'inactive'
      ) {
        isExportingRef.current = false;
        mediaRecorderRef.current.stop();
      }
    };
  }, [stopSpeech]);

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isExportingRef.current) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const jumpToTime = (ms: number, autoPlay?: boolean) => {
    const clamped = Math.max(0, Math.min(TOTAL_VIDEO_DURATION_MS, ms));
    timeRef.current = clamped;
    setCurrentTimeMs(clamped);
    drawAt(clamped);
    const { index } = getSceneAtTime(clamped);
    spokenSceneRef.current = index;
    if (autoPlay !== undefined) setIsPlaying(autoPlay);
    if (voiceOn && (autoPlay ?? isPlaying)) {
      speakScene(index);
    } else {
      stopSpeech();
    }
  };

  const handleTogglePlay = () => {
    if (isExporting) return;
    if (!isPlaying && timeRef.current >= TOTAL_VIDEO_DURATION_MS - 50) {
      jumpToTime(0, true);
      return;
    }
    const nextPlaying = !isPlaying;
    setIsPlaying(nextPlaying);
    if (nextPlaying && voiceOn) {
      const { index } = getSceneAtTime(timeRef.current);
      spokenSceneRef.current = index;
      speakScene(index);
    } else if (!nextPlaying) {
      stopSpeech();
    }
  };

  const handleToggleVoice = () => {
    const next = !voiceOn;
    setVoiceOn(next);
    if (!next) {
      stopSpeech();
    } else if (isPlaying) {
      const { index } = getSceneAtTime(timeRef.current);
      spokenSceneRef.current = index;
      speakScene(index);
    }
  };

  const handlePrevScene = () => {
    const prevIdx = Math.max(0, currentSceneInfo.index - 1);
    jumpToTime(getSceneStartMs(prevIdx));
  };

  const handleNextScene = () => {
    const nextIdx = Math.min(
      VIDEO_SCENES.length - 1,
      currentSceneInfo.index + 1
    );
    jumpToTime(getSceneStartMs(nextIdx));
  };

  const handleCycleSpeed = () => {
    setSpeed((prev) => (prev === 1 ? 1.25 : prev === 1.25 ? 1.5 : 1));
  };

  const handleExportVideo = async () => {
    if (isExporting) return;

    if (
      typeof MediaRecorder === 'undefined' ||
      !HTMLCanvasElement.prototype.captureStream
    ) {
      toast.error('Video download is not supported in this browser.');
      return;
    }

    stopSpeech();
    setIsPlaying(false);
    setIsExporting(true);
    isExportingRef.current = true;
    setExportProgress(0);

    try {
      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = VIDEO_WIDTH;
      exportCanvas.height = VIDEO_HEIGHT;
      const exportCtx = exportCanvas.getContext('2d');
      if (!exportCtx) throw new Error('Canvas unavailable');

      const preferredTypes = [
        'video/mp4;codecs=avc1',
        'video/mp4',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
      ];
      const mimeType =
        preferredTypes.find((type) => MediaRecorder.isTypeSupported(type)) ||
        '';
      const isMp4 = mimeType.includes('mp4');
      const ext = isMp4 ? 'mp4' : 'webm';

      const stream = exportCanvas.captureStream(30);
      const recorder = new MediaRecorder(
        stream,
        mimeType
          ? { mimeType, videoBitsPerSecond: 2_400_000 }
          : { videoBitsPerSecond: 2_400_000 }
      );
      mediaRecorderRef.current = recorder;

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
        };
      });

      recorder.start();

      // Render at natural 1x real-time speed so MediaRecorder timestamps match smoothly
      const exportStart = performance.now();
      let simTime = 0;

      while (simTime <= TOTAL_VIDEO_DURATION_MS && isExportingRef.current) {
        simTime = Math.min(TOTAL_VIDEO_DURATION_MS, performance.now() - exportStart);
        renderVideoFrame(exportCtx, simTime);
        const pct = Math.min(
          99,
          Math.round((simTime / TOTAL_VIDEO_DURATION_MS) * 100)
        );
        setExportProgress(pct);
        drawAt(simTime);
        setCurrentTimeMs(simTime);

        if (simTime >= TOTAL_VIDEO_DURATION_MS) break;
        await new Promise((r) => setTimeout(r, 33));
      }

      if (recorder.state !== 'inactive') {
        recorder.stop();
      }

      const blob = await donePromise;
      stream.getTracks().forEach((tr) => tr.stop());

      if (isExportingRef.current && blob.size > 0) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `CHPL_Bottle_Feature_Video.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        setExportProgress(100);
        toast.success(`Video saved (.${ext})! Ready to share.`);
      }
    } catch (err) {
      console.warn('Video export failed:', err);
      toast.error('Could not save video file.');
    } finally {
      isExportingRef.current = false;
      setIsExporting(false);
      mediaRecorderRef.current = null;
    }
  };

  const progressPct = (currentTimeMs / TOTAL_VIDEO_DURATION_MS) * 100;
  const isFinished = currentTimeMs >= TOTAL_VIDEO_DURATION_MS - 50 && !isPlaying;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
      aria-label="CHPL Bottle feature explainer video"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 12 }}
        transition={{ duration: 0.18 }}
        className="w-full max-w-md bg-natural-screen border border-natural-border rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[94dvh]"
      >
        {/* Header */}
        <div className="bg-white border-b border-natural-border px-4 py-3 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-natural-accent text-white flex items-center justify-center shrink-0">
              <Film className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-natural-text truncate">
                Feature Guide Video
              </h2>
              <p className="text-xs text-natural-muted truncate">
                {currentSceneInfo.index + 1}/{VIDEO_SCENES.length} ·{' '}
                {activeScene.chapter}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (isExportingRef.current) {
                isExportingRef.current = false;
                if (
                  mediaRecorderRef.current &&
                  mediaRecorderRef.current.state !== 'inactive'
                ) {
                  mediaRecorderRef.current.stop();
                }
              }
              stopSpeech();
              onClose();
            }}
            aria-label="Close video"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-natural-bg text-natural-text flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Video Canvas Viewport */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 pt-3 pb-2 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? 'Pause video' : 'Play video'}
            className="relative w-full max-w-[300px] aspect-[720/1080] rounded-2xl overflow-hidden border border-natural-border shadow-md bg-natural-bg cursor-pointer shrink-0"
          >
            <canvas
              ref={canvasRef}
              width={VIDEO_WIDTH}
              height={VIDEO_HEIGHT}
              className="w-full h-full block"
            />

            {!isPlaying && !isExporting && (
              <span className="absolute inset-0 bg-black/20 flex items-center justify-center">
                <span className="w-16 h-16 rounded-full bg-natural-accent/95 text-white flex items-center justify-center shadow-lg">
                  {isFinished ? (
                    <RotateCcw className="w-7 h-7" />
                  ) : (
                    <Play className="w-7 h-7 ml-0.5" />
                  )}
                </span>
              </span>
            )}

            {isExporting && (
              <span className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center gap-2 text-white px-4 text-center">
                <Loader2 className="w-8 h-8 animate-spin" />
                <span className="text-sm font-extrabold">
                  Creating video... {exportProgress}%
                </span>
                <span className="text-xs text-white/80">
                  Keep this screen open until finished
                </span>
              </span>
            )}
          </button>

          {/* Chapter Quick-Jump Strip */}
          <div className="w-full flex gap-1.5 overflow-x-auto pb-1">
            {VIDEO_SCENES.map((scene, idx) => {
              const active = idx === currentSceneInfo.index;
              return (
                <button
                  key={scene.id}
                  type="button"
                  disabled={isExporting}
                  onClick={() => jumpToTime(getSceneStartMs(idx), true)}
                  className={cn(
                    'min-h-[36px] px-3 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition-colors disabled:opacity-50',
                    active
                      ? 'bg-natural-accent text-white border-natural-accent'
                      : 'bg-white text-natural-text border-natural-border'
                  )}
                >
                  {idx + 1}. {scene.chapter}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Controls */}
        <div className="bg-white border-t border-natural-border px-4 pt-3 pb-4 space-y-3 shrink-0">
          {/* Timeline Scrubber */}
          <div className="space-y-1">
            <input
              type="range"
              min={0}
              max={TOTAL_VIDEO_DURATION_MS}
              step={100}
              disabled={isExporting}
              value={currentTimeMs}
              onChange={(e) => jumpToTime(Number(e.target.value))}
              aria-label="Video timeline"
              className="w-full accent-amber-600 h-2 cursor-pointer"
            />
            <div className="flex items-center justify-between text-[11px] font-mono text-natural-muted tabular-nums">
              <span>{formatTime(currentTimeMs)}</span>
              <span>{Math.round(progressPct)}%</span>
              <span>{formatTime(TOTAL_VIDEO_DURATION_MS)}</span>
            </div>
          </div>

          {/* Playback + Utility Buttons */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrevScene}
                disabled={isExporting}
                aria-label="Previous scene"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-natural-bg text-natural-text flex items-center justify-center disabled:opacity-40"
              >
                <SkipBack className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={handleTogglePlay}
                disabled={isExporting}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="min-w-[52px] min-h-[44px] rounded-xl bg-natural-accent text-white flex items-center justify-center disabled:opacity-40"
              >
                {isPlaying ? (
                  <Pause className="w-5 h-5" />
                ) : isFinished ? (
                  <RotateCcw className="w-5 h-5" />
                ) : (
                  <Play className="w-5 h-5 ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={handleNextScene}
                disabled={isExporting}
                aria-label="Next scene"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-natural-bg text-natural-text flex items-center justify-center disabled:opacity-40"
              >
                <SkipForward className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCycleSpeed}
                disabled={isExporting}
                aria-label="Playback speed"
                className="min-h-[44px] px-2.5 rounded-xl bg-natural-bg text-natural-text font-mono text-xs font-bold disabled:opacity-40"
              >
                {speed}x
              </button>
              {speechSupported && (
                <button
                  type="button"
                  onClick={handleToggleVoice}
                  disabled={isExporting}
                  aria-label={voiceOn ? 'Mute voice' : 'Play voice narration'}
                  className={cn(
                    'min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center disabled:opacity-40',
                    voiceOn
                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                      : 'bg-natural-bg text-natural-text'
                  )}
                >
                  {voiceOn ? (
                    <Volume2 className="w-5 h-5" />
                  ) : (
                    <VolumeX className="w-5 h-5" />
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Save Real Video File CTA (WhatsApp / Share Ready) */}
          <button
            type="button"
            onClick={handleExportVideo}
            disabled={isExporting}
            className="w-full min-h-[48px] rounded-2xl bg-emerald-700 active:bg-emerald-800 disabled:opacity-60 text-white text-sm font-extrabold flex items-center justify-center gap-2"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving Video... {exportProgress}%</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Download Video File</span>
              </>
            )}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
