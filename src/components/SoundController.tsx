import React, { useEffect, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { simsAudio, type AudioEngineState } from '../lib/simsAudio';

export const SoundController: React.FC = () => {
  const [audioState, setAudioState] = useState<AudioEngineState>(() => simsAudio.getState());

  useEffect(() => {
    const unsubscribe = simsAudio.subscribe(setAudioState);

    // Attempt immediate playback when the site opens
    void simsAudio.tryAutoStart();

    // Global click listener: unlocks autoplay if the browser blocked initial playback
    // and plays a different playful game sound on every click.
    const handleGlobalClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-audio-control="true"]')) {
        return;
      }
      if (simsAudio.getState() === 'paused') {
        return;
      }
      void simsAudio.unlockOnGesture();
      simsAudio.playNextClickSound();
    };

    // Unlock audio on first keydown/touchstart as well for instant music playback
    const handleFirstGesture = () => {
      if (simsAudio.getState() === 'awaiting-gesture') {
        void simsAudio.unlockOnGesture();
      }
    };

    const handleVisibility = () => {
      simsAudio.handleVisibilityChange(document.visibilityState === 'hidden');
    };

    document.addEventListener('click', handleGlobalClick, true);
    document.addEventListener('touchstart', handleFirstGesture, { passive: true, capture: true });
    document.addEventListener('keydown', handleFirstGesture, true);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      unsubscribe();
      document.removeEventListener('click', handleGlobalClick, true);
      document.removeEventListener('touchstart', handleFirstGesture, true);
      document.removeEventListener('keydown', handleFirstGesture, true);
      document.removeEventListener('visibilitychange', handleVisibility);
      simsAudio.dispose();
    };
  }, []);

  const isPlaying = audioState === 'playing';
  const isPaused = audioState === 'paused';
  const isAwaitingGesture = audioState === 'awaiting-gesture';

  const handleToggle = () => {
    void simsAudio.togglePause();
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      <button
        type="button"
        data-audio-control="true"
        onClick={handleToggle}
        aria-pressed={isPlaying}
        aria-label={
          isPlaying
            ? 'Pausar música e sons de clique'
            : isAwaitingGesture
              ? 'Tocar música de fundo e sons de clique'
              : 'Ativar música e sons de clique'
        }
        className={`group inline-flex items-center gap-2.5 px-4 py-2.5 rounded-2xl border text-xs sm:text-sm font-bold shadow-lg transition-all duration-150 cursor-pointer hover:-translate-y-0.5 active:translate-y-0 ${
          isPlaying
            ? 'bg-[#171923] text-[#FFFDF8] border-[#FFBF27]/50 hover:bg-[#232635]'
            : isAwaitingGesture
              ? 'bg-[#F46B35] text-[#FFFDF8] border-[#171923]/20 hover:bg-[#dc5723]'
              : 'bg-[#FFFDF8] text-[#171923] border-[#171923]/20 hover:border-[#276C79] hover:text-[#276C79]'
        }`}
      >
        {/* Icon + subtle live equalizer indicator */}
        <span
          className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
            isPlaying
              ? 'bg-[#FFBF27] text-[#171923]'
              : isAwaitingGesture
                ? 'bg-[#FFFDF8]/20 text-[#FFFDF8]'
                : 'bg-[#F5E9D5] text-[#171923]/75'
          }`}
        >
          {isPlaying ? (
            <Pause className="w-3.5 h-3.5 fill-current" />
          ) : isAwaitingGesture ? (
            <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
          ) : (
            <VolumeX className="w-4 h-4" />
          )}
        </span>

        <span className="whitespace-nowrap">
          {isPlaying ? 'Pausar som' : isAwaitingGesture ? 'Tocar música' : 'Ativar som'}
        </span>

        {isPlaying ? (
          <span
            aria-hidden="true"
            className="inline-flex items-end gap-[2.5px] h-3.5 pl-0.5"
          >
            <span className="w-[3px] rounded-full bg-[#FFBF27] levi-eq-bar-1" />
            <span className="w-[3px] rounded-full bg-[#F46B35] levi-eq-bar-2" />
            <span className="w-[3px] rounded-full bg-[#FFBF27] levi-eq-bar-3" />
          </span>
        ) : isPaused ? (
          <Volume2 className="w-3.5 h-3.5 opacity-45 shrink-0 hidden sm:block" />
        ) : null}
      </button>
    </div>
  );
};
