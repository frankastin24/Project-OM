import { computed, reactive, watch } from 'vue'

const STEPS_PER_BAR = 16
const BEATS_PER_BAR = 4
const MAX_BARS = 16
const STORAGE_KEY = 'om-daw-studio-v2'
const NOTE_ORDER = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const PREVIEW_KEY_MAP = {
  a: 'C',
  w: 'C#',
  s: 'D',
  e: 'D#',
  d: 'E',
  f: 'F',
  t: 'F#',
  g: 'G',
  y: 'G#',
  h: 'A',
  u: 'A#',
  j: 'B'
}

function clamp(value, min, max) {
  const numeric = Number(value)
  if (Number.isNaN(numeric)) {
    return min
  }

  return Math.min(max, Math.max(min, numeric))
}

function makeId(prefix = 'id') {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36)}`
}

function repeatPattern(pattern, bars) {
  return Array.from({ length: bars * pattern.length }, (_, index) => (pattern[index % pattern.length] ? 1 : 0))
}

function repeatNotes(pattern, bars, fallback = 'C4') {
  return Array.from({ length: bars * pattern.length }, (_, index) => pattern[index % pattern.length] || fallback)
}

function noteToMidi(note = 'C4') {
  const match = /^([A-Ga-g])([#b]?)(-?\d+)$/.exec(String(note).trim())

  if (!match) {
    return 60
  }

  const pitchClass = `${match[1].toUpperCase()}${match[2] || ''}`
  const octave = Number(match[3])
  const semitoneMap = {
    C: 0,
    'C#': 1,
    Db: 1,
    D: 2,
    'D#': 3,
    Eb: 3,
    E: 4,
    F: 5,
    'F#': 6,
    Gb: 6,
    G: 7,
    'G#': 8,
    Ab: 8,
    A: 9,
    'A#': 10,
    Bb: 10,
    B: 11
  }

  return (octave + 1) * 12 + (semitoneMap[pitchClass] ?? 0)
}

function midiToNoteName(midi) {
  const safeMidi = Math.max(0, Math.round(midi))
  const noteName = NOTE_ORDER[safeMidi % 12]
  const octave = Math.floor(safeMidi / 12) - 1
  return `${noteName}${octave}`
}

function midiToFrequency(midi) {
  return 440 * 2 ** ((midi - 69) / 12)
}

function noteToFrequency(note) {
  return midiToFrequency(noteToMidi(note))
}

function noteToPlaybackRate(note, rootNote = 'C4') {
  return 2 ** ((noteToMidi(note) - noteToMidi(rootNote)) / 12)
}

function normalizeTrack(track, totalLength) {
  return {
    ...track,
    steps: Array.from({ length: totalLength }, (_, index) => (track.steps?.[index] ? 1 : 0)),
    notes: Array.from({ length: totalLength }, (_, index) => track.notes?.[index] || track.rootNote || 'C4')
  }
}

function buildTrack(definition, bars) {
  const totalLength = bars * STEPS_PER_BAR

  return normalizeTrack({
    volume: 0.7,
    pan: 0,
    mute: false,
    solo: false,
    tone: 0.6,
    waveform: 'sawtooth',
    cutoff: 2400,
    resonance: 1.2,
    attack: 0.01,
    decay: 0.18,
    sustain: 0.35,
    release: 0.18,
    rootNote: 'C4',
    sampleName: 'Built-in synth',
    ...definition
  }, totalLength)
}

function createDefaultTracks(bars = 8) {
  return [
    buildTrack({
      id: 'kick',
      name: 'Kick',
      kind: 'drum',
      color: '#60a5fa',
      volume: 0.94,
      tone: 0.62,
      decay: 0.18,
      rootNote: 'C2',
      sampleName: 'Synth kick',
      steps: repeatPattern([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0], bars),
      notes: repeatNotes(Array(16).fill('C2'), bars, 'C2')
    }, bars),
    buildTrack({
      id: 'snare',
      name: 'Snare',
      kind: 'drum',
      color: '#f59e0b',
      volume: 0.72,
      tone: 0.45,
      decay: 0.16,
      rootNote: 'D3',
      sampleName: 'Noise snare',
      steps: repeatPattern([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], bars),
      notes: repeatNotes(Array(16).fill('D3'), bars, 'D3')
    }, bars),
    buildTrack({
      id: 'hat',
      name: 'Hi-Hat',
      kind: 'drum',
      color: '#f97316',
      volume: 0.48,
      pan: 0.2,
      tone: 0.82,
      decay: 0.08,
      rootNote: 'F#4',
      sampleName: 'Noise hat',
      steps: repeatPattern([1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1], bars),
      notes: repeatNotes(Array(16).fill('F#4'), bars, 'F#4')
    }, bars),
    buildTrack({
      id: 'bass',
      name: 'Bass',
      kind: 'synth',
      color: '#22c55e',
      waveform: 'sawtooth',
      volume: 0.74,
      pan: -0.06,
      cutoff: 980,
      resonance: 2.1,
      rootNote: 'C2',
      sampleName: 'Analog bass',
      steps: repeatPattern([1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0], bars),
      notes: repeatNotes(['C2', 'C2', 'C2', 'G1', 'A#1', 'A#1', 'G1', 'G1', 'F2', 'F2', 'G1', 'G1', 'A#1', 'A#1', 'G1', 'C2'], bars, 'C2')
    }, bars),
    buildTrack({
      id: 'chord',
      name: 'Chord',
      kind: 'poly',
      color: '#a855f7',
      waveform: 'triangle',
      volume: 0.58,
      pan: -0.12,
      cutoff: 2600,
      resonance: 1.1,
      attack: 0.03,
      decay: 0.22,
      sustain: 0.55,
      release: 0.42,
      rootNote: 'C4',
      sampleName: 'Poly pad',
      steps: repeatPattern([1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0], bars),
      notes: repeatNotes(['C4', 'C4', 'C4', 'C4', 'A#3', 'A#3', 'A#3', 'A#3', 'F4', 'F4', 'F4', 'F4', 'G4', 'G4', 'G4', 'G4'], bars, 'C4')
    }, bars),
    buildTrack({
      id: 'lead',
      name: 'Lead',
      kind: 'synth',
      color: '#ec4899',
      waveform: 'square',
      volume: 0.5,
      pan: 0.1,
      cutoff: 3600,
      resonance: 2.3,
      rootNote: 'E5',
      sampleName: 'Bright lead',
      steps: repeatPattern([0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0], bars),
      notes: repeatNotes(['E5', 'G5', 'A5', 'G5', 'E5', 'D5', 'C5', 'D5', 'G5', 'A5', 'G5', 'E5', 'D5', 'C5', 'D5', 'G5'], bars, 'E5')
    }, bars),
    buildTrack({
      id: 'sampler',
      name: 'Sampler',
      kind: 'sample',
      color: '#06b6d4',
      waveform: 'triangle',
      volume: 0.56,
      cutoff: 4800,
      resonance: 1.4,
      rootNote: 'C5',
      sampleName: 'No custom sample loaded',
      steps: repeatPattern([1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0], bars),
      notes: repeatNotes(['C5', 'C5', 'G4', 'C5', 'D5', 'C5', 'G4', 'A4', 'C5', 'D5', 'E5', 'G5', 'A4', 'G4', 'E5', 'D5'], bars, 'C5')
    }, bars),
    buildTrack({
      id: 'audio',
      name: 'Audio Lane',
      kind: 'audio',
      color: '#38bdf8',
      waveform: 'sine',
      volume: 0.82,
      pan: 0,
      cutoff: 12000,
      resonance: 0.1,
      rootNote: 'C4',
      sampleName: 'Mic recordings land here',
      steps: Array.from({ length: bars * STEPS_PER_BAR }, () => 0),
      notes: Array.from({ length: bars * STEPS_PER_BAR }, () => 'C4')
    }, bars)
  ]
}

function createClip(trackId, label, color, startBar = 1, lengthBars = 1, kind = 'pattern', recordingId = null) {
  return {
    id: makeId('clip'),
    trackId,
    label,
    color,
    startBar,
    lengthBars,
    kind,
    recordingId
  }
}

function createDefaultClips(tracks, bars) {
  return tracks
    .filter((track) => track.kind !== 'audio')
    .map((track) => createClip(track.id, `${track.name} Loop`, track.color, 1, Math.max(1, Math.min(4, bars)), 'pattern'))
}

function mergeStoredTracks(savedTracks, bars) {
  const defaults = createDefaultTracks(bars)
  const totalLength = bars * STEPS_PER_BAR

  return defaults.map((defaultTrack) => {
    const savedTrack = savedTracks?.find((track) => track.id === defaultTrack.id)
    return normalizeTrack(savedTrack ? { ...defaultTrack, ...savedTrack } : defaultTrack, totalLength)
  })
}

function loadStoredSession() {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return null
    }

    const parsed = JSON.parse(raw)
    const bars = clamp(parsed?.bars ?? 8, 1, MAX_BARS)
    const tracks = mergeStoredTracks(parsed?.tracks, bars)

    return {
      bars,
      bpm: clamp(parsed?.bpm ?? 124, 60, 180),
      swing: clamp(parsed?.swing ?? 0.08, 0, 0.35),
      loopEnabled: Boolean(parsed?.loopEnabled ?? true),
      masterVolume: clamp(parsed?.masterVolume ?? 0.86, 0, 1.2),
      selectedTrackId: parsed?.selectedTrackId ?? 'bass',
      selectedClipId: parsed?.selectedClipId ?? null,
      tracks,
      clips: Array.isArray(parsed?.clips) && parsed.clips.length
        ? parsed.clips.map((clip) => ({
            ...clip,
            startBar: clamp(clip.startBar ?? 1, 1, bars),
            lengthBars: clamp(clip.lengthBars ?? 1, 1, bars)
          }))
        : createDefaultClips(tracks, bars)
    }
  } catch (error) {
    console.warn('Unable to restore OM-DAW Studio session.', error)
    return null
  }
}

const restored = loadStoredSession()
const initialTracks = restored?.tracks ?? createDefaultTracks(8)
const initialClips = restored?.clips ?? createDefaultClips(initialTracks, restored?.bars ?? 8)

const state = reactive({
  ready: false,
  isPlaying: false,
  exporting: false,
  isRecording: false,
  bpm: restored?.bpm ?? 124,
  swing: restored?.swing ?? 0.08,
  bars: restored?.bars ?? 8,
  loopEnabled: restored?.loopEnabled ?? true,
  currentStep: 0,
  currentTimeSec: 0,
  masterVolume: restored?.masterVolume ?? 0.86,
  masterMeter: 0,
  selectedTrackId: restored?.selectedTrackId ?? 'bass',
  selectedClipId: restored?.selectedClipId ?? initialClips[0]?.id ?? null,
  statusMessage: 'Enable audio, wire up MIDI, or start a mic take.',
  midiSupported: typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function',
  midiEnabled: false,
  midiDeviceCount: 0,
  lastMidiNote: '—',
  tracks: initialTracks,
  clips: initialClips,
  recordings: []
})

const totalSteps = computed(() => state.bars * STEPS_PER_BAR)
const barsArray = computed(() => Array.from({ length: state.bars }, (_, index) => index + 1))
const selectedTrack = computed(() => state.tracks.find((track) => track.id === state.selectedTrackId) || state.tracks[0])
const selectedClip = computed(() => state.clips.find((clip) => clip.id === state.selectedClipId) || null)

const engine = {
  context: null,
  masterGain: null,
  analyser: null,
  compressor: null,
  noiseBuffer: null,
  trackNodes: new Map(),
  sampleBuffers: new Map(),
  schedulerId: null,
  meterFrame: 0,
  nextNoteTime: 0,
  shortcutsBound: false,
  midiAccess: null,
  mediaRecorder: null,
  recordingChunks: [],
  micStream: null,
  recordingStartStep: 0
}

function getStepDuration() {
  return 60 / clamp(state.bpm, 60, 180) / 4
}

function getTrack(trackId) {
  return state.tracks.find((track) => track.id === trackId) || null
}

function getTrackClips(trackId) {
  return state.clips.filter((clip) => clip.trackId === trackId)
}

function replaceTracks(nextTracks) {
  state.tracks.splice(0, state.tracks.length, ...nextTracks)
}

function replaceClips(nextClips) {
  state.clips.splice(0, state.clips.length, ...nextClips)
}

function persistSession() {
  if (typeof window === 'undefined') {
    return
  }

  const payload = {
    bpm: state.bpm,
    swing: state.swing,
    bars: state.bars,
    loopEnabled: state.loopEnabled,
    masterVolume: state.masterVolume,
    selectedTrackId: state.selectedTrackId,
    selectedClipId: state.selectedClipId,
    tracks: state.tracks.map((track) => ({
      id: track.id,
      volume: track.volume,
      pan: track.pan,
      mute: track.mute,
      solo: track.solo,
      tone: track.tone,
      waveform: track.waveform,
      cutoff: track.cutoff,
      resonance: track.resonance,
      attack: track.attack,
      decay: track.decay,
      sustain: track.sustain,
      release: track.release,
      rootNote: track.rootNote,
      sampleName: track.sampleName,
      steps: [...track.steps],
      notes: [...track.notes]
    })),
    clips: state.clips
      .filter((clip) => clip.kind !== 'recording')
      .map((clip) => ({
        id: clip.id,
        trackId: clip.trackId,
        label: clip.label,
        color: clip.color,
        startBar: clip.startBar,
        lengthBars: clip.lengthBars,
        kind: clip.kind,
        recordingId: clip.recordingId ?? null
      }))
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
}

function createNoiseBuffer(context) {
  const bufferSize = context.sampleRate
  const buffer = context.createBuffer(1, bufferSize, context.sampleRate)
  const data = buffer.getChannelData(0)

  for (let index = 0; index < bufferSize; index += 1) {
    data[index] = Math.random() * 2 - 1
  }

  return buffer
}

function ensureTrackBus(track, engineRef = engine) {
  if (!engineRef.context || engineRef.trackNodes.has(track.id)) {
    return
  }

  const input = engineRef.context.createGain()
  const panner = typeof engineRef.context.createStereoPanner === 'function'
    ? engineRef.context.createStereoPanner()
    : null

  if (panner) {
    input.connect(panner)
    panner.connect(engineRef.masterGain)
  } else {
    input.connect(engineRef.masterGain)
  }

  engineRef.trackNodes.set(track.id, { input, panner })
}

function syncMixer(engineRef = engine) {
  if (!engineRef.masterGain) {
    return
  }

  engineRef.masterGain.gain.value = clamp(state.masterVolume, 0, 1.2)
  const hasSolo = state.tracks.some((track) => track.solo)
  const currentTime = engineRef.context?.currentTime ?? 0

  state.tracks.forEach((track) => {
    ensureTrackBus(track, engineRef)
    const nodes = engineRef.trackNodes.get(track.id)

    if (!nodes) {
      return
    }

    const audible = !track.mute && (!hasSolo || track.solo)
    nodes.input.gain.cancelScheduledValues(currentTime)
    nodes.input.gain.setValueAtTime(audible ? clamp(track.volume, 0, 1.2) : 0, currentTime)

    if (nodes.panner) {
      nodes.panner.pan.value = clamp(track.pan, -1, 1)
    }
  })
}

function startMeterLoop() {
  if (!engine.analyser || typeof window === 'undefined') {
    return
  }

  const sample = new Uint8Array(engine.analyser.fftSize)

  const tick = () => {
    if (engine.analyser) {
      engine.analyser.getByteTimeDomainData(sample)
      let sum = 0

      for (let index = 0; index < sample.length; index += 1) {
        const normalized = (sample[index] - 128) / 128
        sum += normalized * normalized
      }

      state.masterMeter = Math.min(1, Math.sqrt(sum / sample.length) * 3.1)
    }

    engine.meterFrame = window.requestAnimationFrame(tick)
  }

  if (!engine.meterFrame) {
    tick()
  }
}

function getTrackInput(trackId, engineRef = engine) {
  return engineRef.trackNodes.get(trackId)?.input || engineRef.masterGain
}

function buildChord(rootNote) {
  const rootMidi = noteToMidi(rootNote)
  return [0, 4, 7, 11].map((interval) => midiToNoteName(rootMidi + interval))
}

function applyEnvelope(gainNode, time, envelope) {
  const attack = Math.max(envelope.attack ?? 0.01, 0.001)
  const decay = Math.max(envelope.decay ?? 0.12, 0.01)
  const sustain = clamp(envelope.sustain ?? 0.4, 0.05, 1)
  const duration = Math.max(envelope.duration ?? 0.16, 0.06)
  const release = Math.max(envelope.release ?? 0.12, 0.05)
  const peak = Math.max(envelope.peak ?? 0.28, 0.05)

  gainNode.gain.cancelScheduledValues(time)
  gainNode.gain.setValueAtTime(0.0001, time)
  gainNode.gain.linearRampToValueAtTime(peak, time + attack)
  gainNode.gain.linearRampToValueAtTime(Math.max(peak * sustain, 0.0001), time + attack + decay)
  gainNode.gain.exponentialRampToValueAtTime(0.0001, time + duration + release)
}

function playKick(track, time, engineRef = engine) {
  const oscillator = engineRef.context.createOscillator()
  const filter = engineRef.context.createBiquadFilter()
  const gain = engineRef.context.createGain()

  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(160 + track.tone * 60, time)
  oscillator.frequency.exponentialRampToValueAtTime(45, time + 0.16 + track.decay * 0.08)

  filter.type = 'lowpass'
  filter.frequency.value = 1000 + track.tone * 1800

  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.exponentialRampToValueAtTime(1, time + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.26 + track.decay * 0.08)

  oscillator.connect(filter)
  filter.connect(gain)
  gain.connect(getTrackInput(track.id, engineRef))

  oscillator.start(time)
  oscillator.stop(time + 0.4)
}

function playSnare(track, time, engineRef = engine) {
  const noise = engineRef.context.createBufferSource()
  const noiseFilter = engineRef.context.createBiquadFilter()
  const noiseGain = engineRef.context.createGain()
  const snapOscillator = engineRef.context.createOscillator()
  const snapGain = engineRef.context.createGain()

  noise.buffer = engineRef.noiseBuffer
  noiseFilter.type = 'highpass'
  noiseFilter.frequency.value = 1400 + track.tone * 3200

  noiseGain.gain.setValueAtTime(0.0001, time)
  noiseGain.gain.exponentialRampToValueAtTime(0.45, time + 0.002)
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.18 + track.decay * 0.06)

  snapOscillator.type = 'triangle'
  snapOscillator.frequency.setValueAtTime(200 + track.tone * 120, time)
  snapGain.gain.setValueAtTime(0.16, time)
  snapGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.1)

  noise.connect(noiseFilter)
  noiseFilter.connect(noiseGain)
  noiseGain.connect(getTrackInput(track.id, engineRef))

  snapOscillator.connect(snapGain)
  snapGain.connect(getTrackInput(track.id, engineRef))

  noise.start(time)
  noise.stop(time + 0.22)
  snapOscillator.start(time)
  snapOscillator.stop(time + 0.12)
}

function playHat(track, time, engineRef = engine) {
  const noise = engineRef.context.createBufferSource()
  const filter = engineRef.context.createBiquadFilter()
  const gain = engineRef.context.createGain()

  noise.buffer = engineRef.noiseBuffer
  filter.type = 'highpass'
  filter.frequency.value = 5800 + track.tone * 5000

  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.exponentialRampToValueAtTime(0.2, time + 0.001)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.06 + track.decay * 0.04)

  noise.connect(filter)
  filter.connect(gain)
  gain.connect(getTrackInput(track.id, engineRef))

  noise.start(time)
  noise.stop(time + 0.08)
}

function playSynthVoices(track, noteList, time, duration = 0.18, peak = 0.24, engineRef = engine) {
  const notes = Array.isArray(noteList) ? noteList : [noteList]

  notes.forEach((note, voiceIndex) => {
    const filter = engineRef.context.createBiquadFilter()
    const amp = engineRef.context.createGain()
    const oscillatorA = engineRef.context.createOscillator()
    const oscillatorB = engineRef.context.createOscillator()
    const frequency = noteToFrequency(note)

    oscillatorA.type = track.waveform || 'sawtooth'
    oscillatorB.type = track.id === 'bass' ? 'sine' : track.waveform || 'triangle'

    oscillatorA.frequency.setValueAtTime(frequency, time)

    if (track.id === 'bass') {
      oscillatorB.frequency.setValueAtTime(frequency / 2, time)
    } else {
      oscillatorB.frequency.setValueAtTime(frequency * (1 + voiceIndex * 0.004 + 0.006), time)
      oscillatorB.detune.value = 5 + voiceIndex * 4
    }

    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(clamp(track.cutoff ?? 2400, 150, 12000), time)
    filter.Q.value = clamp(track.resonance ?? 1.2, 0.1, 14)

    applyEnvelope(amp, time, {
      peak,
      attack: track.attack,
      decay: track.decay,
      sustain: track.sustain,
      duration,
      release: track.release
    })

    oscillatorA.connect(filter)
    oscillatorB.connect(filter)
    filter.connect(amp)
    amp.connect(getTrackInput(track.id, engineRef))

    oscillatorA.start(time)
    oscillatorB.start(time)
    oscillatorA.stop(time + duration + Math.max(track.release ?? 0.18, 0.1) + 0.12)
    oscillatorB.stop(time + duration + Math.max(track.release ?? 0.18, 0.1) + 0.12)
  })
}

function playSampler(track, note, time, engineRef = engine) {
  const buffer = engineRef.sampleBuffers.get(track.id)

  if (buffer) {
    const source = engineRef.context.createBufferSource()
    const filter = engineRef.context.createBiquadFilter()
    const gain = engineRef.context.createGain()

    source.buffer = buffer
    source.playbackRate.value = noteToPlaybackRate(note, track.rootNote || 'C5')

    filter.type = 'lowpass'
    filter.frequency.value = clamp(track.cutoff ?? 4200, 150, 12000)
    filter.Q.value = clamp(track.resonance ?? 1.2, 0.1, 14)

    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.linearRampToValueAtTime(0.82, time + Math.max(track.attack ?? 0.005, 0.001))
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.35 + Math.max(track.release ?? 0.2, 0.05))

    source.connect(filter)
    filter.connect(gain)
    gain.connect(getTrackInput(track.id, engineRef))

    source.start(time)
    return
  }

  playSynthVoices(track, note, time, 0.22, 0.22, engineRef)
}

function playAudioBuffer(buffer, trackId, time, engineRef = engine) {
  if (!buffer) {
    return
  }

  const source = engineRef.context.createBufferSource()
  const gain = engineRef.context.createGain()

  source.buffer = buffer
  gain.gain.value = 0.92

  source.connect(gain)
  gain.connect(getTrackInput(trackId, engineRef))
  source.start(time)
}

function isTrackAudible(track) {
  const hasSolo = state.tracks.some((item) => item.solo)
  return !track.mute && (!hasSolo || track.solo)
}

function triggerTrack(track, stepIndex, time, previewNote = null, engineRef = engine) {
  if (!engineRef.context) {
    return
  }

  const note = previewNote || track.notes?.[stepIndex] || track.rootNote || 'C4'

  switch (track.id) {
    case 'kick':
      playKick(track, time, engineRef)
      break
    case 'snare':
      playSnare(track, time, engineRef)
      break
    case 'hat':
      playHat(track, time, engineRef)
      break
    case 'bass':
      playSynthVoices(track, note, time, 0.18, 0.22, engineRef)
      break
    case 'chord':
      playSynthVoices(track, buildChord(note), time, 0.5, 0.14, engineRef)
      break
    case 'lead':
      playSynthVoices(track, note, time, 0.14, 0.18, engineRef)
      break
    case 'sampler':
      playSampler(track, note, time, engineRef)
      break
    default:
      playSynthVoices(track, note, time, 0.2, 0.2, engineRef)
  }
}

function isPatternStepActive(trackId, stepIndex) {
  const track = getTrack(trackId)

  if (!track || track.kind === 'audio') {
    return false
  }

  const clips = state.clips.filter((clip) => clip.trackId === trackId && clip.kind !== 'recording')

  if (!clips.length) {
    return false
  }

  const barNumber = Math.floor(stepIndex / STEPS_PER_BAR) + 1
  return clips.some((clip) => barNumber >= clip.startBar && barNumber < clip.startBar + clip.lengthBars)
}

function scheduleRecordingClips(stepIndex, time, engineRef = engine) {
  const audioTrack = getTrack('audio')

  if (!audioTrack || !isTrackAudible(audioTrack)) {
    return
  }

  state.recordings.forEach((recording) => {
    if (recording.startStep === stepIndex && recording.buffer) {
      playAudioBuffer(recording.buffer, audioTrack.id, time, engineRef)
    }
  })
}

function schedule() {
  if (!engine.context || !state.isPlaying) {
    return
  }

  const stepDuration = getStepDuration()

  while (engine.nextNoteTime < engine.context.currentTime + 0.12) {
    const stepIndex = state.currentStep
    const swingOffset = stepIndex % 2 === 1 ? stepDuration * clamp(state.swing, 0, 0.35) * 0.5 : 0
    const scheduledTime = engine.nextNoteTime + swingOffset

    state.tracks.forEach((track) => {
      if (track.kind === 'audio') {
        return
      }

      if (track.steps?.[stepIndex] && isTrackAudible(track) && isPatternStepActive(track.id, stepIndex)) {
        triggerTrack(track, stepIndex, scheduledTime)
      }
    })

    scheduleRecordingClips(stepIndex, scheduledTime)

    engine.nextNoteTime += stepDuration
    state.currentTimeSec = stepIndex * stepDuration

    if (stepIndex >= totalSteps.value - 1) {
      if (state.loopEnabled) {
        state.currentStep = 0
      } else {
        stop()
        return
      }
    } else {
      state.currentStep += 1
    }
  }
}

function clearScheduler() {
  if (engine.schedulerId && typeof window !== 'undefined') {
    window.clearInterval(engine.schedulerId)
    engine.schedulerId = null
  }
}

function setStepNote(trackId, stepIndex, note) {
  const track = getTrack(trackId)

  if (!track || track.kind === 'drum' || track.kind === 'audio') {
    return
  }

  if (stepIndex < 0 || stepIndex >= track.notes.length) {
    return
  }

  track.notes[stepIndex] = note
  track.steps[stepIndex] = 1
}

function togglePianoCell(stepIndex, note) {
  const track = selectedTrack.value

  if (!track || track.kind === 'drum' || track.kind === 'audio') {
    return
  }

  if (track.steps[stepIndex] && track.notes[stepIndex] === note) {
    track.steps[stepIndex] = 0
    return
  }

  setStepNote(track.id, stepIndex, note)
}

function transposeSelectedTrack(semitones) {
  const track = selectedTrack.value

  if (!track || track.kind === 'drum' || track.kind === 'audio') {
    return
  }

  track.notes = track.notes.map((note, index) => {
    if (!track.steps[index]) {
      return note
    }

    return midiToNoteName(noteToMidi(note) + semitones)
  })

  state.statusMessage = `${track.name} transposed ${semitones > 0 ? '+' : ''}${semitones} semitone${Math.abs(semitones) > 1 ? 's' : ''}.`
}

function clearSelectedNotes() {
  const track = selectedTrack.value

  if (!track || track.kind === 'audio') {
    return
  }

  track.steps = track.steps.map(() => 0)
  state.statusMessage = `${track.name} notes cleared.`
}

function setSelectedTrack(trackId) {
  state.selectedTrackId = trackId
}

function toggleStep(trackId, stepIndex) {
  const track = getTrack(trackId)

  if (!track || track.kind === 'audio' || stepIndex < 0 || stepIndex >= track.steps.length) {
    return
  }

  track.steps[stepIndex] = track.steps[stepIndex] ? 0 : 1

  if (!track.notes[stepIndex]) {
    track.notes[stepIndex] = track.rootNote || 'C4'
  }
}

function clearPattern() {
  state.tracks.forEach((track) => {
    if (track.kind !== 'audio') {
      track.steps = track.steps.map(() => 0)
    }
  })

  stop()
  state.statusMessage = 'All MIDI patterns cleared.'
}

function loadDemoSong() {
  const samplerTrack = getTrack('sampler')
  const audioTrack = getTrack('audio')
  const nextTracks = createDefaultTracks(state.bars).map((track) => {
    if (track.id === 'sampler' && samplerTrack?.sampleName) {
      return { ...track, sampleName: samplerTrack.sampleName }
    }

    if (track.id === 'audio' && audioTrack) {
      return { ...track, volume: audioTrack.volume, pan: audioTrack.pan }
    }

    return track
  })

  replaceTracks(nextTracks)
  const recordingClips = state.clips.filter((clip) => clip.kind === 'recording')
  replaceClips([...createDefaultClips(nextTracks, state.bars), ...recordingClips])
  state.selectedClipId = state.clips[0]?.id ?? null
  stop()
  state.statusMessage = 'Demo arrangement restored.'
}

function randomizeSelectedTrack() {
  const track = selectedTrack.value

  if (!track || track.kind === 'audio') {
    return
  }

  const density = track.kind === 'drum' ? 0.42 : 0.28
  const notePool = track.id === 'bass'
    ? ['C2', 'D#2', 'F2', 'G1', 'A#1']
    : track.id === 'chord'
      ? ['C4', 'A#3', 'F4', 'G4']
      : ['C5', 'D5', 'E5', 'G5', 'A5']

  track.steps = track.steps.map((_, index) => {
    if (track.id === 'kick' && index % 8 === 0) {
      return 1
    }

    return Math.random() < density ? 1 : 0
  })

  if (track.kind !== 'drum') {
    track.notes = track.notes.map((_, index) => notePool[index % notePool.length])

    if (track.kind !== 'sample') {
      const waveforms = ['sine', 'triangle', 'sawtooth', 'square']
      track.waveform = waveforms[Math.floor(Math.random() * waveforms.length)]
    }
  }

  state.statusMessage = `${track.name} mutated into a new phrase.`
}

function setBars(value) {
  const nextBars = clamp(value, 1, MAX_BARS)

  if (nextBars === state.bars) {
    return
  }

  state.bars = nextBars
  const nextLength = nextBars * STEPS_PER_BAR
  const nextTracks = state.tracks.map((track) => normalizeTrack(track, nextLength))
  replaceTracks(nextTracks)

  state.clips = state.clips.map((clip) => ({
    ...clip,
    startBar: clamp(clip.startBar, 1, nextBars),
    lengthBars: clamp(clip.lengthBars, 1, nextBars)
  }))

  if (!state.clips.some((clip) => clip.kind !== 'recording')) {
    replaceClips([...state.clips, ...createDefaultClips(nextTracks, nextBars)])
  }

  if (state.currentStep >= nextLength) {
    state.currentStep = 0
  }

  state.statusMessage = `Timeline resized to ${nextBars} bar${nextBars > 1 ? 's' : ''}.`
}

async function previewTrackNote(note = selectedTrack.value?.rootNote || 'C4') {
  await ensureAudio()

  const track = selectedTrack.value
  if (!track || !engine.context) {
    return
  }

  if (track.kind === 'audio') {
    const recording = state.recordings[0]
    if (recording?.buffer) {
      playAudioBuffer(recording.buffer, track.id, engine.context.currentTime + 0.01)
    }
    return
  }

  triggerTrack(track, 0, engine.context.currentTime + 0.01, note)
}

async function loadSampleFromFile(file) {
  if (!file) {
    return
  }

  await ensureAudio()

  if (!engine.context) {
    return
  }

  const samplerTrack = getTrack('sampler')
  if (!samplerTrack) {
    return
  }

  try {
    const arrayBuffer = await file.arrayBuffer()
    const audioBuffer = await engine.context.decodeAudioData(arrayBuffer.slice(0))

    engine.sampleBuffers.set('sampler', audioBuffer)
    samplerTrack.sampleName = file.name
    state.selectedTrackId = 'sampler'
    state.statusMessage = `Loaded sample: ${file.name}`
  } catch (error) {
    console.error(error)
    state.statusMessage = 'Sample load failed. Try a WAV, MP3, or AIFF file.'
  }
}

function loadRecordingToSampler(recordingId) {
  const recording = state.recordings.find((item) => item.id === recordingId)
  const samplerTrack = getTrack('sampler')

  if (!recording?.buffer || !samplerTrack) {
    return
  }

  engine.sampleBuffers.set('sampler', recording.buffer)
  samplerTrack.sampleName = `${recording.name} (from audio lane)`
  state.selectedTrackId = 'sampler'
  state.statusMessage = `${recording.name} moved into the sampler.`
}

function addClip(trackId = state.selectedTrackId) {
  const track = getTrack(trackId)

  if (!track) {
    return
  }

  const sameTrackClips = state.clips.filter((clip) => clip.trackId === trackId)
  const lastOccupiedBar = sameTrackClips.reduce((max, clip) => Math.max(max, clip.startBar + clip.lengthBars - 1), 0)
  const startBar = clamp(lastOccupiedBar + 1, 1, state.bars)
  const clip = createClip(trackId, `${track.name} Clip ${sameTrackClips.length + 1}`, track.color, startBar, Math.min(2, state.bars), track.kind === 'audio' ? 'recording' : 'pattern')

  state.clips.push(clip)
  state.selectedClipId = clip.id
  state.selectedTrackId = trackId
  state.statusMessage = `${clip.label} added to the arrangement.`
}

function selectClip(clipId) {
  const clip = state.clips.find((item) => item.id === clipId)

  if (!clip) {
    return
  }

  state.selectedClipId = clip.id
  state.selectedTrackId = clip.trackId
}

function moveClip(clipId, nextTrackId, nextStartBar) {
  const clip = state.clips.find((item) => item.id === clipId)
  const track = getTrack(nextTrackId)

  if (!clip || !track) {
    return
  }

  clip.trackId = nextTrackId
  clip.color = track.color
  clip.startBar = clamp(nextStartBar, 1, state.bars)
  clip.lengthBars = clamp(clip.lengthBars, 1, state.bars - clip.startBar + 1)

  if (clip.kind === 'recording' && clip.recordingId) {
    const recording = state.recordings.find((item) => item.id === clip.recordingId)
    if (recording) {
      recording.trackId = nextTrackId
      recording.startStep = (clip.startBar - 1) * STEPS_PER_BAR
    }
  }

  state.selectedClipId = clip.id
  state.selectedTrackId = nextTrackId
  state.statusMessage = `${clip.label} moved to bar ${clip.startBar}.`
}

function resizeClip(clipId, lengthBars) {
  const clip = state.clips.find((item) => item.id === clipId)

  if (!clip) {
    return
  }

  clip.lengthBars = clamp(lengthBars, 1, state.bars - clip.startBar + 1)
}

function duplicateClip(clipId) {
  const clip = state.clips.find((item) => item.id === clipId)

  if (!clip) {
    return
  }

  const duplicate = {
    ...clip,
    id: makeId('clip'),
    label: `${clip.label} Copy`,
    startBar: clamp(clip.startBar + clip.lengthBars, 1, state.bars)
  }

  state.clips.push(duplicate)
  state.selectedClipId = duplicate.id
  state.selectedTrackId = duplicate.trackId
  state.statusMessage = `${clip.label} duplicated.`
}

function removeClip(clipId) {
  const clipIndex = state.clips.findIndex((clip) => clip.id === clipId)

  if (clipIndex === -1) {
    return
  }

  const [removedClip] = state.clips.splice(clipIndex, 1)

  if (removedClip.kind === 'recording' && removedClip.recordingId) {
    const recordingIndex = state.recordings.findIndex((recording) => recording.id === removedClip.recordingId)
    if (recordingIndex !== -1) {
      const [recording] = state.recordings.splice(recordingIndex, 1)
      if (recording?.url && typeof URL !== 'undefined') {
        URL.revokeObjectURL(recording.url)
      }
    }
  }

  state.selectedClipId = state.clips[0]?.id ?? null
  state.statusMessage = `${removedClip.label} removed from the arrangement.`
}

function bindKeyboardShortcuts() {
  if (engine.shortcutsBound || typeof window === 'undefined') {
    return
  }

  window.addEventListener('keydown', (event) => {
    const tagName = event.target?.tagName?.toLowerCase()

    if (tagName && ['input', 'textarea', 'select'].includes(tagName)) {
      return
    }

    if (event.code === 'Space') {
      event.preventDefault()
      if (state.isPlaying) {
        pause()
      } else {
        play()
      }
      return
    }

    const noteName = PREVIEW_KEY_MAP[event.key?.toLowerCase?.()]
    if (!noteName) {
      return
    }

    const octaveMatch = String(selectedTrack.value?.rootNote || 'C4').match(/-?\d+/)
    const octave = octaveMatch ? octaveMatch[0] : '4'
    previewTrackNote(`${noteName}${octave}`)
  })

  engine.shortcutsBound = true
}

function handleMidiMessage(event) {
  const [status, note, velocity] = event.data || []
  const command = status & 0xf0

  if (command === 0x90 && velocity > 0) {
    const noteName = midiToNoteName(note)
    state.lastMidiNote = noteName

    if (selectedTrack.value && selectedTrack.value.kind !== 'drum' && selectedTrack.value.kind !== 'audio') {
      selectedTrack.value.rootNote = noteName

      if (state.isPlaying) {
        const writeStep = state.currentStep % totalSteps.value
        setStepNote(selectedTrack.value.id, writeStep, noteName)
      }
    }

    previewTrackNote(noteName)
  }
}

async function enableMidi() {
  if (typeof navigator === 'undefined' || typeof navigator.requestMIDIAccess !== 'function') {
    state.statusMessage = 'Web MIDI is not supported in this browser.'
    return
  }

  try {
    const midiAccess = await navigator.requestMIDIAccess()
    engine.midiAccess = midiAccess

    const bindInputs = () => {
      let count = 0
      midiAccess.inputs.forEach((input) => {
        input.onmidimessage = handleMidiMessage
        count += 1
      })

      state.midiEnabled = true
      state.midiDeviceCount = count
      state.statusMessage = count
        ? `MIDI armed on ${count} device${count > 1 ? 's' : ''}.`
        : 'MIDI access granted, but no input device is connected.'
    }

    bindInputs()
    midiAccess.onstatechange = bindInputs
  } catch (error) {
    console.error(error)
    state.statusMessage = 'MIDI connection failed.'
  }
}

async function ensureAudio() {
  if (typeof window === 'undefined') {
    return null
  }

  if (!engine.context) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext

    if (!AudioContextClass) {
      state.statusMessage = 'Web Audio API is not available in this browser.'
      return null
    }

    engine.context = new AudioContextClass()
    engine.masterGain = engine.context.createGain()
    engine.analyser = engine.context.createAnalyser()
    engine.compressor = engine.context.createDynamicsCompressor()
    engine.noiseBuffer = createNoiseBuffer(engine.context)

    engine.analyser.fftSize = 256
    engine.compressor.threshold.value = -18
    engine.compressor.knee.value = 12
    engine.compressor.ratio.value = 4

    engine.masterGain.connect(engine.analyser)
    engine.analyser.connect(engine.compressor)
    engine.compressor.connect(engine.context.destination)

    state.tracks.forEach((track) => ensureTrackBus(track))
    startMeterLoop()
  }

  if (engine.context.state === 'suspended') {
    await engine.context.resume()
  }

  syncMixer()
  bindKeyboardShortcuts()
  state.ready = true

  if (!state.midiEnabled && state.midiSupported) {
    state.statusMessage = 'Audio engine armed. MIDI and mic capture are ready when needed.'
  }

  return engine.context
}

async function play() {
  await ensureAudio()

  if (!engine.context || state.isPlaying) {
    return
  }

  state.isPlaying = true
  engine.nextNoteTime = engine.context.currentTime + 0.05
  clearScheduler()
  engine.schedulerId = window.setInterval(schedule, 25)
  state.statusMessage = 'Transport rolling across the arrangement.'
}

function pause() {
  if (!state.isPlaying) {
    return
  }

  state.isPlaying = false
  clearScheduler()
  state.statusMessage = 'Transport paused.'
}

function stop() {
  state.isPlaying = false
  clearScheduler()
  state.currentStep = 0
  state.currentTimeSec = 0
  state.statusMessage = 'Transport stopped and rewound.'
}

async function startRecording() {
  if (state.isRecording) {
    return
  }

  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    state.statusMessage = 'Mic recording is not supported in this browser.'
    return
  }

  try {
    await ensureAudio()
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const recorder = new MediaRecorder(stream)

    engine.micStream = stream
    engine.mediaRecorder = recorder
    engine.recordingChunks = []
    engine.recordingStartStep = state.currentStep

    recorder.ondataavailable = (event) => {
      if (event.data?.size) {
        engine.recordingChunks.push(event.data)
      }
    }

    recorder.onstop = async () => {
      try {
        const blob = new Blob(engine.recordingChunks, { type: recorder.mimeType || 'audio/webm' })
        const url = URL.createObjectURL(blob)
        const arrayBuffer = await blob.arrayBuffer()
        const audioBuffer = await engine.context.decodeAudioData(arrayBuffer.slice(0))
        const takeNumber = state.recordings.length + 1
        const recordingId = makeId('take')
        const startBar = Math.floor(engine.recordingStartStep / STEPS_PER_BAR) + 1
        const recording = {
          id: recordingId,
          name: `Take ${takeNumber}`,
          url,
          blob,
          buffer: audioBuffer,
          duration: audioBuffer.duration,
          startStep: engine.recordingStartStep,
          trackId: 'audio'
        }

        state.recordings.unshift(recording)

        const clip = createClip('audio', recording.name, getTrack('audio')?.color || '#38bdf8', startBar, Math.max(1, Math.ceil(audioBuffer.duration / ((60 / state.bpm) * BEATS_PER_BAR))), 'recording', recordingId)
        state.clips.push(clip)
        state.selectedClipId = clip.id
        state.selectedTrackId = 'audio'
        state.statusMessage = `${recording.name} captured in the audio lane.`
      } catch (error) {
        console.error(error)
        state.statusMessage = 'Recording completed, but the take could not be decoded.'
      } finally {
        state.isRecording = false
        engine.recordingChunks = []
        engine.mediaRecorder = null
        engine.micStream?.getTracks().forEach((track) => track.stop())
        engine.micStream = null
      }
    }

    recorder.start()
    state.isRecording = true
    state.statusMessage = 'Mic recording live. Press stop to print a take into the audio lane.'
  } catch (error) {
    console.error(error)
    state.statusMessage = 'Microphone access was denied or recording failed.'
    state.isRecording = false
    engine.micStream?.getTracks().forEach((track) => track.stop())
    engine.micStream = null
  }
}

function stopRecording() {
  if (!engine.mediaRecorder || !state.isRecording) {
    return
  }

  engine.mediaRecorder.stop()
  state.statusMessage = 'Finishing the take…'
}

function createOfflineEngine(context) {
  const offlineEngine = {
    context,
    masterGain: context.createGain(),
    compressor: context.createDynamicsCompressor(),
    noiseBuffer: createNoiseBuffer(context),
    trackNodes: new Map(),
    sampleBuffers: engine.sampleBuffers
  }

  offlineEngine.masterGain.connect(offlineEngine.compressor)
  offlineEngine.compressor.connect(context.destination)

  state.tracks.forEach((track) => ensureTrackBus(track, offlineEngine))
  syncMixer(offlineEngine)

  return offlineEngine
}

function getSongDurationSeconds() {
  const baseDuration = totalSteps.value * getStepDuration()
  const recordingTail = state.recordings.reduce((max, recording) => {
    const startTime = (recording.startStep || 0) * getStepDuration()
    return Math.max(max, startTime + (recording.duration || 0))
  }, 0)

  return Math.max(baseDuration, recordingTail) + 2
}

function scheduleOfflineSong(offlineEngine) {
  const stepDuration = getStepDuration()

  for (let stepIndex = 0; stepIndex < totalSteps.value; stepIndex += 1) {
    const swingOffset = stepIndex % 2 === 1 ? stepDuration * clamp(state.swing, 0, 0.35) * 0.5 : 0
    const time = stepIndex * stepDuration + swingOffset

    state.tracks.forEach((track) => {
      if (track.kind === 'audio') {
        return
      }

      if (track.steps?.[stepIndex] && isTrackAudible(track) && isPatternStepActive(track.id, stepIndex)) {
        triggerTrack(track, stepIndex, time, null, offlineEngine)
      }
    })

    scheduleRecordingClips(stepIndex, time, offlineEngine)
  }
}

function audioBufferToWaveBlob(buffer) {
  const numberOfChannels = buffer.numberOfChannels
  const sampleRate = buffer.sampleRate
  const length = buffer.length * numberOfChannels * 2 + 44
  const arrayBuffer = new ArrayBuffer(length)
  const view = new DataView(arrayBuffer)
  const channels = []
  let offset = 0
  let position = 0

  function writeString(text) {
    for (let index = 0; index < text.length; index += 1) {
      view.setUint8(position + index, text.charCodeAt(index))
    }
    position += text.length
  }

  writeString('RIFF')
  view.setUint32(position, length - 8, true)
  position += 4
  writeString('WAVE')
  writeString('fmt ')
  view.setUint32(position, 16, true)
  position += 4
  view.setUint16(position, 1, true)
  position += 2
  view.setUint16(position, numberOfChannels, true)
  position += 2
  view.setUint32(position, sampleRate, true)
  position += 4
  view.setUint32(position, sampleRate * numberOfChannels * 2, true)
  position += 4
  view.setUint16(position, numberOfChannels * 2, true)
  position += 2
  view.setUint16(position, 16, true)
  position += 2
  writeString('data')
  view.setUint32(position, length - position - 4, true)
  position += 4

  for (let channel = 0; channel < numberOfChannels; channel += 1) {
    channels.push(buffer.getChannelData(channel))
  }

  while (position < length) {
    for (let channel = 0; channel < numberOfChannels; channel += 1) {
      const sample = Math.max(-1, Math.min(1, channels[channel][offset]))
      view.setInt16(position, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
      position += 2
    }

    offset += 1
  }

  return new Blob([view], { type: 'audio/wav' })
}

async function exportWav() {
  if (typeof window === 'undefined') {
    return
  }

  try {
    state.exporting = true
    await ensureAudio()

    const OfflineContext = window.OfflineAudioContext || window.webkitOfflineAudioContext
    if (!OfflineContext) {
      state.statusMessage = 'Offline rendering is not supported in this browser.'
      return
    }

    const duration = getSongDurationSeconds()
    const sampleRate = engine.context?.sampleRate || 44100
    const offlineContext = new OfflineContext(2, Math.ceil(duration * sampleRate), sampleRate)
    const offlineEngine = createOfflineEngine(offlineContext)

    scheduleOfflineSong(offlineEngine)

    const renderedBuffer = await offlineContext.startRendering()
    const blob = audioBufferToWaveBlob(renderedBuffer)
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `om-daw-export-${new Date().toISOString().replace(/[:.]/g, '-')}.wav`
    anchor.click()

    window.setTimeout(() => URL.revokeObjectURL(url), 2000)
    state.statusMessage = 'WAV export rendered and downloaded.'
  } catch (error) {
    console.error(error)
    state.statusMessage = 'WAV export failed.'
  } finally {
    state.exporting = false
  }
}

watch(
  () => ({
    bpm: state.bpm,
    swing: state.swing,
    bars: state.bars,
    loopEnabled: state.loopEnabled,
    masterVolume: state.masterVolume,
    selectedTrackId: state.selectedTrackId,
    selectedClipId: state.selectedClipId,
    tracks: state.tracks.map((track) => ({
      id: track.id,
      volume: track.volume,
      pan: track.pan,
      mute: track.mute,
      solo: track.solo,
      tone: track.tone,
      waveform: track.waveform,
      cutoff: track.cutoff,
      resonance: track.resonance,
      attack: track.attack,
      decay: track.decay,
      sustain: track.sustain,
      release: track.release,
      rootNote: track.rootNote,
      sampleName: track.sampleName,
      steps: track.steps,
      notes: track.notes
    })),
    clips: state.clips.filter((clip) => clip.kind !== 'recording').map((clip) => ({
      id: clip.id,
      trackId: clip.trackId,
      label: clip.label,
      color: clip.color,
      startBar: clip.startBar,
      lengthBars: clip.lengthBars,
      kind: clip.kind
    }))
  }),
  () => {
    persistSession()
    syncMixer()
  },
  { deep: true }
)

export function useDaw() {
  return {
    state,
    totalSteps,
    barsArray,
    selectedTrack,
    selectedClip,
    ensureAudio,
    play,
    pause,
    stop,
    setSelectedTrack,
    toggleStep,
    setStepNote,
    togglePianoCell,
    transposeSelectedTrack,
    clearSelectedNotes,
    clearPattern,
    loadDemoSong,
    randomizeSelectedTrack,
    setBars,
    previewTrackNote,
    loadSampleFromFile,
    loadRecordingToSampler,
    addClip,
    selectClip,
    moveClip,
    resizeClip,
    duplicateClip,
    removeClip,
    startRecording,
    stopRecording,
    enableMidi,
    exportWav,
    isTrackAudible,
    getTrackClips,
    midiToNoteName
  }
}
