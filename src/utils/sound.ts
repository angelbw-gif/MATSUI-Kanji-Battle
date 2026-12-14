class SoundEffects {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playTone(freq: number, duration: number, type: OscillatorType = 'square', gainVal = 0.05) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playCorrect() {
    this.playTone(587.33, 0.08, 'square', 0.045);
    setTimeout(() => this.playTone(880, 0.14, 'square', 0.045), 70);
  }

  public playWrong() {
    this.playTone(220, 0.12, 'sawtooth', 0.04);
    setTimeout(() => this.playTone(164.81, 0.18, 'sawtooth', 0.04), 90);
  }

  public playFlip() {
    this.playTone(520, 0.05, 'triangle', 0.035);
  }

  public playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.16, 'square', 0.045), idx * 90);
    });
  }

  public speakJapanese(text: string): boolean {
    if (this.muted || typeof window === 'undefined') return false;
    try {
      const synth = window.speechSynthesis;
      if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
        this.playFlip();
        return false;
      }
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'ja-JP';
      utter.rate = 0.85;
      const voices = synth.getVoices();
      const jaVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ja'));
      if (jaVoice) utter.voice = jaVoice;
      synth.speak(utter);
      return true;
    } catch {
      this.playFlip();
      return false;
    }
  }
}

export const sfx = new SoundEffects();
