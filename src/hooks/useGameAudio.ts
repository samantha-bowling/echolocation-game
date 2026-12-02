import { useEffect } from 'react';
import { audioEngine } from '@/lib/audio/engine';

/** Apply the theme and volume saved in Settings. */
export function applySavedAudioPreferences() {
  const savedTheme = localStorage.getItem('echo_audio_theme');
  const savedVolume = localStorage.getItem('echo_volume');
  if (savedTheme) audioEngine.setTheme(savedTheme);
  if (savedVolume) {
    const volume = parseInt(savedVolume, 10);
    if (!Number.isNaN(volume)) audioEngine.setVolume(volume / 100);
  }
}

/**
 * Shared audio lifecycle for game screens: start (or resume) the engine with
 * the arena size, apply saved preferences, and suspend (not close) on exit.
 */
export function useGameAudio(arenaSize: { width: number; height: number }) {
  const { width, height } = arenaSize;

  useEffect(() => {
    applySavedAudioPreferences();
    return () => audioEngine.suspend();
  }, []);

  useEffect(() => {
    audioEngine.initialize(width, height);
  }, [width, height]);
}
