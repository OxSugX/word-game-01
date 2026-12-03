// Synthesised sound only: every blip is an oscillator through a gain envelope, made
// in code. No audio files, no network. M toggles mute; audio starts on the first
// user gesture, as browsers require.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  /** One note: a sine or triangle tone that fades out over `seconds`. */
  function tone(frequency, seconds, type, volume, when = 0) {
    if (muted) return;
    const audio = ensure();
    if (!audio) return;
    try {
      if (audio.state === 'suspended') void audio.resume();
      const start = audio.currentTime + when;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + seconds + 0.02);
    } catch {
      // Sound is garnish: a failure here must never stop the game.
    }
  }

  return {
    /** Warm the context up on a user gesture (also unlocks later tones). */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    move() {
      tone(520, 0.05, 'sine', 0.05);
    },
    swap() {
      tone(660, 0.06, 'triangle', 0.06);
      tone(880, 0.07, 'triangle', 0.05, 0.05);
    },
    lock() {
      tone(180, 0.09, 'triangle', 0.1);
    },
    /** A rising arpeggio, one note per letter of the cleared word. */
    clear(letters) {
      const base = 440;
      for (let i = 0; i < letters; i += 1) tone(base * Math.pow(1.122, i), 0.14, 'triangle', 0.09, i * 0.05);
    },
    /** A brighter, longer fanfare for a combo (two or more words at once). */
    combo() {
      [523, 659, 784, 1047].forEach((frequency, i) => tone(frequency, 0.18, 'triangle', 0.09, i * 0.06));
    },
    levelUp() {
      [392, 523, 659, 784].forEach((frequency, i) => tone(frequency, 0.16, 'sine', 0.08, i * 0.07));
    },
    rescue() {
      tone(220, 0.2, 'sawtooth', 0.06);
      tone(165, 0.25, 'sawtooth', 0.06, 0.12);
    },
    gameOver() {
      [392, 330, 262, 196].forEach((frequency, i) => tone(frequency, 0.3, 'triangle', 0.09, i * 0.14));
    },
  };
}
