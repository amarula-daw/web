export type PreviewNote = {
  track: number
  pitch: number
  velocity: number
  duration: number
  delay: number
  volume: number
  pan: number
}

const samples = ["kick", "snare", "hat", "bass", "keys"] as const

// A tiny file sampler for the website example, separate from the native engine.
// The context is created/resumed directly by the navbar's unmute gesture.
export class PreviewAudio {
  private context?: AudioContext
  private output?: GainNode
  private buffers = new Map<string, AudioBuffer>()
  private loading?: Promise<void>
  private voices = new Map<
    AudioBufferSourceNode,
    { owner: object; gain: GainNode }
  >()
  private muted = true

  async enable() {
    this.context ??= new AudioContext()
    const context = this.context
    if (!this.output) {
      this.output = context.createGain()
      this.output.gain.value = 0
      const limiter = context.createDynamicsCompressor()
      limiter.threshold.value = -12
      limiter.ratio.value = 8
      this.output.connect(limiter).connect(context.destination)
    }
    const resumed = context.resume()
    this.loading ??= Promise.all(
      samples.map(async (name) => {
        const response = await fetch(`/demo-audio/${name}.wav`, {
          signal: AbortSignal.timeout(8000),
        })
        if (!response.ok) throw new Error("Preview samples could not load")
        const buffer = await context.decodeAudioData(
          await response.arrayBuffer()
        )
        this.buffers.set(name, buffer)
      })
    ).then(() => {})
    try {
      await Promise.all([resumed, this.loading])
      this.muted = false
      this.output.gain.setTargetAtTime(0.65, context.currentTime, 0.015)
    } catch (error) {
      this.loading = undefined
      throw error
    }
  }

  mute() {
    this.muted = true
    if (this.context && this.output)
      this.output.gain.setTargetAtTime(0, this.context.currentTime, 0.015)
    this.stop()
  }

  play(notes: PreviewNote[], owner: object) {
    const context = this.context
    if (this.muted || !context || context.state !== "running" || !this.output)
      return
    for (const note of notes.slice(0, 64)) {
      if (this.voices.size >= 256) break
      if (!note || typeof note !== "object") continue
      if (
        ![
          note.track,
          note.pitch,
          note.velocity,
          note.duration,
          note.delay,
          note.volume,
          note.pan,
        ].every(Number.isFinite)
      )
        continue
      const drum = note.track < 2
      const sample = drum
        ? note.pitch === 36
          ? "kick"
          : [38, 39].includes(note.pitch)
            ? "snare"
            : "hat"
        : note.track === 2
          ? "bass"
          : "keys"
      const buffer = this.buffers.get(sample)
      if (!buffer) continue
      const source = context.createBufferSource()
      source.buffer = buffer
      source.playbackRate.value = drum
        ? 1
        : 2 **
          ((Math.max(24, Math.min(96, note.pitch)) -
            (sample === "bass" ? 36 : 60)) /
            12)
      const gain = context.createGain()
      const pan = context.createStereoPanner()
      const start =
        context.currentTime + Math.max(0, Math.min(0.25, note.delay))
      const duration = Math.max(0.04, Math.min(2, note.duration))
      const volume =
        (Math.max(0, Math.min(127, note.velocity)) / 127) *
        10 ** (Math.max(-60, Math.min(0, note.volume)) / 20) *
        (note.track === 4 ? 0.25 : 0.55)
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(volume, start + 0.004)
      gain.gain.setTargetAtTime(0, start + duration, 0.035)
      pan.pan.value = Math.max(-1, Math.min(1, note.pan))
      source.connect(gain).connect(pan).connect(this.output)
      this.voices.set(source, { owner, gain })
      source.onended = () => {
        this.voices.delete(source)
        source.disconnect()
        gain.disconnect()
        pan.disconnect()
      }
      source.start(start)
      source.stop(start + duration + 0.25)
    }
  }

  stop(owner?: object) {
    for (const [voice, item] of this.voices) {
      if (owner && item.owner !== owner) continue
      const now = voice.context.currentTime
      item.gain.gain.cancelScheduledValues(now)
      item.gain.gain.setTargetAtTime(0, now, 0.005)
      voice.stop(now + 0.02)
      this.voices.delete(voice)
    }
  }

  dispose() {
    this.mute()
    void this.context?.close()
  }
}
