import { useSyncExternalStore } from "react"

import deskLoopUrl from "~/assets/audios/CzGwtbw4.mp3"

/**
 * Sound of the page: one on/off switch (the speaker on the desk and the
 * button in the header both flip it) that controls
 *  - background music,
 *  - small UI click sounds,
 *  - the desk loop (mail → typing → mouse) the character acts out.
 *
 * Music: drop a file named `music.mp3` (or .ogg / .wav) into
 * app/assets/audios/ and it is used automatically. Without one, a soft
 * lo-fi loop is synthesised with the Web Audio API.
 */
const customMusic = Object.values(
  import.meta.glob("../../assets/audios/music.*", {
    eager: true,
    query: "?url",
    import: "default",
  }) as Record<string, string>
)[0]

/** Length of the desk loop recording, in seconds. */
export const DESK_LOOP = 9.2

const BPM = 76
const BEAT = 60 / BPM

let on = false
const listeners = new Set<() => void>()

let context: AudioContext | null = null
let master: GainNode | null = null
let musicBus: GainNode | null = null
let noise: AudioBuffer | null = null
let scheduler: ReturnType<typeof setInterval> | null = null
let nextBeat = 0
let beatIndex = 0
let musicElement: HTMLAudioElement | null = null
let deskElement: HTMLAudioElement | null = null

const midi = (note: number) => 440 * Math.pow(2, (note - 69) / 12)

// Dm9 – G13 – Cmaj9 – Am9, one bar each
const CHORDS = [
  { bass: 38, notes: [57, 60, 64, 65] },
  { bass: 43, notes: [55, 59, 64, 65] },
  { bass: 36, notes: [55, 59, 62, 64] },
  { bass: 45, notes: [55, 59, 60, 64] },
]
const MELODY = [72, 74, 76, 79, 81, 76, 74, 72]

function ensureContext() {
  if (context) return context
  const AudioContextClass =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext
  context = new AudioContextClass()
  master = context.createGain()
  master.gain.value = 0.9
  master.connect(context.destination)
  musicBus = context.createGain()
  musicBus.gain.value = 0
  musicBus.connect(master)

  noise = context.createBuffer(1, context.sampleRate, context.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return context
}

function tone(
  frequency: number,
  start: number,
  duration: number,
  gain: number,
  type: OscillatorType,
  destination: AudioNode,
  attack = 0.02
) {
  if (!context) return
  const oscillator = context.createOscillator()
  const envelope = context.createGain()
  oscillator.type = type
  oscillator.frequency.value = frequency
  envelope.gain.setValueAtTime(0, start)
  envelope.gain.linearRampToValueAtTime(gain, start + attack)
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  oscillator.connect(envelope).connect(destination)
  oscillator.start(start)
  oscillator.stop(start + duration + 0.05)
}

function hit(
  start: number,
  duration: number,
  gain: number,
  filterType: BiquadFilterType,
  frequency: number
) {
  if (!context || !noise || !musicBus) return
  const source = context.createBufferSource()
  source.buffer = noise
  const filter = context.createBiquadFilter()
  filter.type = filterType
  filter.frequency.value = frequency
  const envelope = context.createGain()
  envelope.gain.setValueAtTime(gain, start)
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  source.connect(filter).connect(envelope).connect(musicBus)
  source.start(start)
  source.stop(start + duration + 0.02)
}

function scheduleBeat(index: number, time: number) {
  if (!context || !musicBus) return
  const beatInBar = index % 4
  const chord = CHORDS[Math.floor(index / 4) % CHORDS.length]

  if (beatInBar === 0) {
    // electric-piano-ish chord through a low-pass
    const filter = context.createBiquadFilter()
    filter.type = "lowpass"
    filter.frequency.value = 1100
    filter.connect(musicBus)
    chord.notes.forEach((note, i) => {
      tone(midi(note), time + i * 0.025, BEAT * 3.8, 0.075, "triangle", filter)
      tone(
        midi(note) * 1.004,
        time + i * 0.025,
        BEAT * 3.8,
        0.04,
        "sine",
        filter
      )
    })
  }
  // bass
  if (beatInBar === 0 || beatInBar === 2)
    tone(midi(chord.bass), time, BEAT * 1.6, 0.22, "sine", musicBus, 0.01)
  if (beatInBar === 3)
    tone(
      midi(chord.bass + 7),
      time + BEAT / 2,
      BEAT * 0.5,
      0.12,
      "sine",
      musicBus,
      0.01
    )

  // drums: soft kick on 1 & 3, rim on 2 & 4, hats on the off-beats
  if (beatInBar === 0 || beatInBar === 2) {
    const kick = context.createOscillator()
    const envelope = context.createGain()
    kick.frequency.setValueAtTime(120, time)
    kick.frequency.exponentialRampToValueAtTime(42, time + 0.14)
    envelope.gain.setValueAtTime(0.4, time)
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + 0.22)
    kick.connect(envelope).connect(musicBus)
    kick.start(time)
    kick.stop(time + 0.25)
  } else {
    hit(time, 0.09, 0.11, "bandpass", 1700)
  }
  hit(time + BEAT / 2, 0.035, 0.05, "highpass", 7000)

  // a sparse melody
  if ((index * 7 + Math.floor(index / 8)) % 3 === 0) {
    const note = MELODY[(index * 5) % MELODY.length]
    tone(midi(note), time + BEAT / 2, BEAT * 1.4, 0.05, "sine", musicBus, 0.04)
  }
}

function startMusic() {
  const audio = ensureContext()
  if (customMusic) {
    if (!musicElement) {
      musicElement = new Audio(customMusic)
      musicElement.loop = true
      musicElement.volume = 0.55
    }
    void musicElement.play().catch(() => {})
    return
  }
  if (!musicBus) return
  musicBus.gain.cancelScheduledValues(audio.currentTime)
  musicBus.gain.setValueAtTime(musicBus.gain.value, audio.currentTime)
  musicBus.gain.linearRampToValueAtTime(0.55, audio.currentTime + 0.8)
  nextBeat = audio.currentTime + 0.1
  if (scheduler) return
  scheduler = setInterval(() => {
    if (!context) return
    while (nextBeat < context.currentTime + 0.35) {
      scheduleBeat(beatIndex++, nextBeat)
      nextBeat += BEAT
    }
  }, 90)
}

function stopMusic() {
  musicElement?.pause()
  if (scheduler) {
    clearInterval(scheduler)
    scheduler = null
  }
  if (context && musicBus) {
    musicBus.gain.cancelScheduledValues(context.currentTime)
    musicBus.gain.setValueAtTime(musicBus.gain.value, context.currentTime)
    musicBus.gain.linearRampToValueAtTime(0, context.currentTime + 0.25)
  }
}

const emit = () => listeners.forEach((listener) => listener())

export const sound = {
  isOn: () => on,

  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },

  /** Must be called from a user gesture (browsers block audio otherwise). */
  toggle() {
    on = !on
    if (on) {
      const audio = ensureContext()
      void audio.resume()
      startMusic()
    } else {
      stopMusic()
      deskElement?.pause()
    }
    emit()
  },

  /** Short UI tick. Silent while the sound is off. */
  click() {
    if (!on || !context || !master) return
    const now = context.currentTime
    const oscillator = context.createOscillator()
    const envelope = context.createGain()
    oscillator.type = "triangle"
    oscillator.frequency.setValueAtTime(1500, now)
    oscillator.frequency.exponentialRampToValueAtTime(620, now + 0.06)
    envelope.gain.setValueAtTime(0.16, now)
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.08)
    oscillator.connect(envelope).connect(master)
    oscillator.start(now)
    oscillator.stop(now + 0.1)
  },

  /**
   * Called every frame by the desk actor.
   * `active` — the character is working at the desk;
   * `time` — the actor's own loop clock.
   * Returns the playback position when the recording is audible, so the
   * animation can lock onto it; otherwise -1.
   */
  desk(active: boolean, time: number, volume = 1) {
    const play = on && active
    if (play && !deskElement) {
      deskElement = new Audio(deskLoopUrl)
      deskElement.loop = true
    }
    if (!deskElement) return -1
    if (play) {
      deskElement.volume = Math.min(1, Math.max(0, volume)) * 0.9
      if (deskElement.paused) {
        deskElement.currentTime = time % DESK_LOOP
        void deskElement.play().catch(() => {})
      }
      return deskElement.readyState >= 2 ? deskElement.currentTime : -1
    }
    if (!deskElement.paused) deskElement.pause()
    return -1
  },

  /** 0..1 pulse on every beat while the music plays — for the speaker cone. */
  pulse() {
    if (!on) return 0
    const time = context ? context.currentTime : performance.now() / 1000
    return Math.exp(-((time % BEAT) / BEAT) * 4)
  },

  dispose() {
    stopMusic()
    deskElement?.pause()
    if (on) {
      on = false
      emit()
    }
  },
}

/** React hook: is the sound switched on? */
export function useSoundOn() {
  return useSyncExternalStore(sound.subscribe, sound.isOn, () => false)
}
