import React, { useEffect, useState } from 'react';
import { Pause, Volume2, VolumeX } from 'lucide-react';
import { simsAudio, type AudioEngineState } from '../lib/simsAudio';

export const SoundController: React.FC = () => {
  const [audioState, setAudioState] = useState<AudioEngineState>(() => simsAudio.getState());

  useEffect(() => {
    const unsubscribe = simsAudio.subscribe(setAudioState);

    // Attempt immediate autoplay as soon as the page opens (and retry on focus/pageshow)
    simsAudio.tryAutoStart();

    const handleAutoRetry = () => {
      if (simsAudio.getState() === 'awaiting-gesture') {
        simsAudio.tryAutoStart();
      }
    };

    // Unlock audio immediately on the very first touch, pointerdown, mousedown, or keypress
    // anywhere on the page — no need to click a Play button.
    const handleEarlyGesture = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-audio-control="true"]')) {
        return;
      }
      if (simsAudio.getState() === 'awaiting-gesture') {
        simsAudio.unlockOnGesture();
      }
    };

    // Play a different Sims-inspired game sound effect on every click across the site
    const handleGlobalClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-audio-control="true"]')) {
        return;
      }
      if (simsAudio.getState() === 'paused') {
        return;
      }
      simsAudio.unlockOnGesture();
      simsAudio.playNextClickSound();
    };

    const handleVisibility = () => {
      simsAudio.handleVisibilityChange(document.visibilityState === 'hidden');
    };

    window.addEventListener('pageshow', handleAutoRetry);
    window.addEventListener('focus', handleAutoRetry);
    document.addEventListener('pointerdown', handleEarlyGesture, { passive: true, capture: true });
    document.addEventListener('mousedown', handleEarlyGesture, { passive: true, capture: true });
    document.addEventListener('touchstart', handleEarlyGesture, { passive: true, capture: true });
    document.addEventListener('keydown', handleEarlyGesture, true);
    document.addEventListener('click', handleGlobalClick, true);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      unsubscribe();
      window.removeEventListener('pageshow', handleAutoRetry);
      window.removeEventListener('focus', handleAutoRetry);
      document.removeEventListener('pointerdown', handleEarlyGesture, true);
      document.removeEventListener('mousedown', handleEarlyGesture, true);
      document.removeEventListener('touchstart', handleEarlyGesture, true);
      document.removeEventListener('keydown', handleEarlyGesture, true);
      document.removeEventListener('click', handleGlobalClick, true);
      document.removeEventListener('visibilitychange', handleVisibility);
      simsAudio.dispose();
    };
  }, []);

  const isPlaying = audioState === 'playing';
  const isPaused = audioState === 'paused';

  const handleToggle = () => {
    void simsAudio.togglePause();
  };

  return (
    <div className="fixed bottom-4 right-4 z-40">
      <button
        type="button"
        data-audio-control="true"
        onClick={handleToggle}
        aria-pressed={isPlaying}
        title={isPlaying ? 'Pausar som' : 'Ativar som'}
        aria-label={isPlaying ? 'Pausar som' : 'Ativar som'}
        className={`relative w-10 h-10 rounded-full border shadow-md flex items-center justify-center transition-all duration-150 cursor-pointer hover:scale-105 active:scale-95 ${
          isPaused
            ? 'bg-[#FFFDF8] text-[#171923]/65 border-[#171923]/20 hover:border-[#276C79] hover:text-[#276C79]'
            : 'bg-[#171923] text-[#FFBF27] border-[#FFBF27]/50 hover:bg-[#232635]'
        }`}
      >
        {isPlaying ? (
          <Pause className="w-4 h-4 fill-current" />
        ) : isPaused ? (
          <VolumeX className="w-4 h-4" />
        ) : (
          <Volume2 className="w-4 h-4" />
        )}
      </button>
    </div>
  );
};
