// The maths behind volume levelling, ported from the owner's Obsidian soundboard.
// Loudness is measured over the whole song (gated, in LUFS), so quiet intros don't count against it.

/** Integrated loudness of K-weighted audio, or null when it is silent or too short. */
export function gatedLoudness(channels: Float32Array[], rate: number): number | null {
  const hop = Math.round(rate * 0.1);
  const hops = Math.floor((channels[0]?.length ?? 0) / hop);
  if (hops < 4) return null;
  const power = new Float64Array(hops);
  for (const data of channels)
    for (let h = 0; h < hops; h++) {
      let sum = 0;
      for (let i = h * hop, end = i + hop; i < end; i++) sum += data[i] * data[i];
      power[h] += sum / hop;
    }
  const lufs = (z: number) => -0.691 + 10 * Math.log10(z);
  const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
  const heard: number[] = [];
  for (let b = 0; b + 4 <= hops; b++) {
    const z = (power[b] + power[b + 1] + power[b + 2] + power[b + 3]) / 4;
    if (z > 0 && lufs(z) > -70) heard.push(z);
  }
  if (!heard.length) return null;
  const threshold = lufs(mean(heard)) - 10;
  const main = heard.filter((z) => lufs(z) > threshold);
  return lufs(mean(main.length ? main : heard));
}

export const dbToGain = (db: number) => Math.pow(10, db / 20);

/** How much to turn a song up or down to reach the target. Unmeasurable songs play as they are. */
export const levelGain = (lufs: number | null, target: number) =>
  lufs === null ? 0 : Math.max(-30, Math.min(18, target - lufs));

/** Used until a song has been measured. */
export const PROVISIONAL_DB = -6;

/** Evens out loud and quiet parts inside a song that is already levelled to `target`. `shift` is how much louder
 *  this song came out when it was measured (see leveller.svelte.ts), which is taken off again. */
export function evenOut(ctx: BaseAudioContext, target: number, shift = 0): { input: AudioNode; output: AudioNode } {
  const threshold = target - 12, ratio = 3;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = threshold;
  comp.knee.value = 6;
  comp.ratio.value = ratio;
  comp.attack.value = 0.05;
  comp.release.value = 0.6;
  // Browsers add make-up gain of their own. Take it off again, less what the compressor removes at the target.
  const makeUp = 0.6 * -threshold * (1 - 1 / ratio);
  const removed = (target - threshold) * (1 - 1 / ratio);
  const trim = ctx.createGain();
  trim.gain.value = dbToGain(removed - makeUp - shift);
  comp.connect(trim);
  return { input: comp, output: trim };
}

export const formatTime = (s: number) => {
  if (!s || !Number.isFinite(s)) return '0:00';
  const m = Math.floor(s / 60), sec = String(Math.floor(s % 60)).padStart(2, '0');
  return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};
