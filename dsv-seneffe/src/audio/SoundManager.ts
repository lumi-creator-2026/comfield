/**
 * Sound design architecture. Audio is OFF by default and only starts after
 * an explicit user action (the sound toggle).
 *
 * - An ambient bed is synthesised (filtered noise + low hum) so the toggle
 *   works without assets.
 * - Recorded cues can be registered later: sound.register('door', '/audio/door.mp3')
 *   then sound.play('door').
 */
class SoundManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private urls = new Map<string, string>();
  enabled = false;

  register(name: string, url: string) {
    this.urls.set(name, url);
  }

  private ensure() {
    if (this.ctx) return;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);
    this.buildAmbient();
  }

  private buildAmbient() {
    const ctx = this.ctx!;
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02; // brown noise
      d[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.value = 0.18;
    src.connect(lp).connect(g).connect(this.master!);
    src.start();
    const hum = ctx.createOscillator();
    hum.frequency.value = 50;
    const hg = ctx.createGain();
    hg.gain.value = 0.012;
    hum.connect(hg).connect(this.master!);
    hum.start();
  }

  async setEnabled(on: boolean) {
    this.enabled = on;
    if (on) this.ensure();
    if (!this.ctx || !this.master) return;
    if (on && this.ctx.state === 'suspended') await this.ctx.resume();
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(on ? 0.5 : 0, t, 0.6);
  }

  /** Soft transition cue between scenes. */
  transition() {
    if (!this.enabled || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(220, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(330, ctx.currentTime + 0.6);
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.025, ctx.currentTime + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.9);
    o.connect(g).connect(this.master);
    o.start();
    o.stop(ctx.currentTime + 1);
  }

  async play(name: string, volume = 0.6) {
    if (!this.enabled || !this.ctx || !this.master) return;
    let buf = this.buffers.get(name);
    const url = this.urls.get(name);
    if (!buf && url) {
      const res = await fetch(url);
      buf = await this.ctx.decodeAudioData(await res.arrayBuffer());
      this.buffers.set(name, buf);
    }
    if (!buf) return;
    const s = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    g.gain.value = volume;
    s.buffer = buf;
    s.connect(g).connect(this.master);
    s.start();
  }
}

export const sound = new SoundManager();
