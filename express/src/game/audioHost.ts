// The one audio manager of the app, created with an event hook so `__chuh.audioLog()` can show what played.
import { createAudioManager, type AudioEvent } from '../audio/audioManager';

export const audioLog: AudioEvent[] = [];

export const gameAudio = createAudioManager({
  watchVisibility: true,
  onEvent: (e) => {
    audioLog.push(e);
    if (audioLog.length > 500) audioLog.shift();
  },
});
