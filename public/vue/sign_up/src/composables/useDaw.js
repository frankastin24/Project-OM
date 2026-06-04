import { computed, reactive, watch } from 'vue'

const STEPS_PER_BAR = 16
const BEATS_PER_BAR = 4
const STORAGE_KEY = 'om-daw-session-v1'
const NOTE_ORDER = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const KEYBOARD_PREVIEW_MAP = {
  a: 'C',
  s: 'D',
  d: 'E',
  f: 'F',
  g: 'G',
  h: 'A',
  j: 'B'
}

function clamp(value, min, max) {
  const numeric = Number(value)
  if (Number.isNaN(numeric)) {
    return min
  }

  return Math.min(max, Math.max(min, numeric))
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

function midiToFrequency(midi) {
  return 440 * 2 ** ((midi - 69) / 12)
}

function noteToFrequency(note) {
  return midiToFrequency(noteToMidi(note))
}

function midiToNoteName(midi) {
  const safeMidi = Math.max(0, Math.round(midi))
  const noteName = NOTE_ORDER[safeMidi % 12]
  const octave = Math.floor(safeMidi / 12) - 1
  return `${noteName}${octave}`
}

function noteToPlaybackRate(note, rootNote = 'C4') {
  return 2 ** ((noteToMidi(note) - noteToMidi(rootNote)) / 12)
}

function createDefaultTracks(bars = 4) {
  return [
    {
      id: 'kick',
      name: 'Kick',
      kind: 'drum',
      color: '#60a5fa',
      volume: 0.96,
      pan: 0,
      mute: false,
      solo: false,
      tone: 0.62,
      waveform: 'sine',
      cutoff: 2200,
      resonance: 0.3,
      attack: 0.005,
      decay: 0.18,
      sustain: 0.1,
      release: 0.08,
      rootNote: 'C2',
      sampleName: 'Synth drum',
      steps: repeatPattern([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0], bars),
      notes: repeatNotes(['C2', 'C2', 'C2', 'C2', 'C2', 'C2', 'C2', 'C2', 'C2', 'C2', 'C2', 'C2', 'C2', 'C2', 'C2', 'C2'], bars, 'C2')
    }
   
  ]
}

function normalizeTrack(track, totalLength) {
  return {
    ...track,
    steps: Array.from({ length: totalLength }, (_, index) => (track.steps?.[index] ? 1 : 0)),
    notes: Array.from({ length: totalLength }, (_, index) => track.notes?.[index] || track.rootNote || 'C4')
  }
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
    const bars = clamp(parsed?.bars ?? 4, 1, 8)
    const defaults = createDefaultTracks(bars)
    const totalLength = bars * STEPS_PER_BAR

    return {
      bpm: clamp(parsed?.bpm ?? 124, 60, 180),
      swing: clamp(parsed?.swing ?? 0.08, 0, 0.35),
      bars,
      loopEnabled: Boolean(parsed?.loopEnabled ?? true),
      masterVolume: clamp(parsed?.masterVolume ?? 0.86, 0, 1.2),
      selectedTrackId: parsed?.selectedTrackId ?? 'sampler',
      tracks: defaults.map((defaultTrack) => {
        const savedTrack = parsed?.tracks?.find((item) => item.id === defaultTrack.id)
        return normalizeTrack(savedTrack ? { ...defaultTrack, ...savedTrack } : defaultTrack, totalLength)
      })
    }
  } catch (error) {
    console.warn('Unable to restore OM-DAW session.', error)
    return null
  }
}

const restoredSession = loadStoredSession()

const state = reactive({
  ready: false,
  isPlaying: false,
  bpm: restoredSession?.bpm ?? 124,
  swing: restoredSession?.swing ?? 0.08,
  bars: restoredSession?.bars ?? 4,
  loopEnabled: restoredSession?.loopEnabled ?? true,
  currentStep: 0,
  currentTimeSec: 0,
  masterVolume: restoredSession?.masterVolume ?? 0.86,
  masterMeter: 0,
  selectedTrackId: restoredSession?.selectedTrackId ?? 'sampler',
  statusMessage: 'Enable audio, tap Space to play, and use A–J to audition notes.',
  tracks: restoredSession?.tracks ?? createDefaultTracks(4)
})

const totalSteps = computed(() => state.bars * STEPS_PER_BAR)
const barsArray = computed(() => Array.from({ length: state.bars }, (_, index) => index + 1))
const selectedTrack = computed(() => state.tracks.find((track) => track.id === state.selectedTrackId) || state.tracks[0])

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
  shortcutsBound: false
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
    }))
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
}

function replaceTracks(nextTracks) {
  state.tracks.splice(0, state.tracks.length, ...nextTracks)
}

function createNoiseBuffer(context) {
  const bufferSize = context.sampleRate
  const buffer = context.createBuffer(1, bufferSize, context.sampleRate)
  const channelData = buffer.getChannelData(0)

  for (let index = 0; index < bufferSize; index += 1) {
    channelData[index] = Math.random() * 2 - 1
  }

  return buffer
}

function createTrackBus(track) {
  if (!engine.context || engine.trackNodes.has(track.id)) {
    return
  }

  const input = engine.context.createGain()
  const panner = typeof engine.context.createStereoPanner === 'function'
    ? engine.context.createStereoPanner()
    : null

  if (panner) {
    input.connect(panner)
    panner.connect(engine.masterGain)
  } else {
    input.connect(engine.masterGain)
  }

  engine.trackNodes.set(track.id, { input, panner })
}

function syncMixer() {
  if (!engine.masterGain) {
    return
  }

  engine.masterGain.gain.value = clamp(state.masterVolume, 0, 1.2)
  const hasSolo = state.tracks.some((track) => track.solo)
  const currentTime = engine.context?.currentTime ?? 0

  state.tracks.forEach((track) => {
    createTrackBus(track)
    const nodes = engine.trackNodes.get(track.id)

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

      state.masterMeter = Math.min(1, Math.sqrt(sum / sample.length) * 3.2)
    }

    engine.meterFrame = window.requestAnimationFrame(tick)
  }

  if (!engine.meterFrame) {
    tick()
  }
}

function getTrackInput(trackId) {
  return engine.trackNodes.get(trackId)?.input || engine.masterGain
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

function playKick(track, time) {
  const oscillator = engine.context.createOscillator()
  const filter = engine.context.createBiquadFilter()
  const gain = engine.context.createGain()

  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(160 + track.tone * 50, time)
  oscillator.frequency.exponentialRampToValueAtTime(44, time + 0.15 + track.decay * 0.1)

  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(900 + track.tone * 1600, time)

  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.exponentialRampToValueAtTime(1, time + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.25 + track.decay * 0.08)

  oscillator.connect(filter)
  filter.connect(gain)
  gain.connect(getTrackInput(track.id))

  oscillator.start(time)
  oscillator.stop(time + 0.38)
}

function playSnare(track, time) {
  const noise = engine.context.createBufferSource()
  const noiseFilter = engine.context.createBiquadFilter()
  const noiseGain = engine.context.createGain()
  const snapOscillator = engine.context.createOscillator()
  const snapGain = engine.context.createGain()

  noise.buffer = engine.noiseBuffer
  noiseFilter.type = 'highpass'
  noiseFilter.frequency.value = 1500 + track.tone * 3000
  noiseGain.gain.setValueAtTime(0.0001, time)
  noiseGain.gain.exponentialRampToValueAtTime(0.48, time + 0.002)
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.18 + track.decay * 0.05)

  snapOscillator.type = 'triangle'
  snapOscillator.frequency.setValueAtTime(180 + track.tone * 120, time)
  snapGain.gain.setValueAtTime(0.18, time)
  snapGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.1)

  noise.connect(noiseFilter)
  noiseFilter.connect(noiseGain)
  noiseGain.connect(getTrackInput(track.id))

  snapOscillator.connect(snapGain)
  snapGain.connect(getTrackInput(track.id))

  noise.start(time)
  noise.stop(time + 0.22)
  snapOscillator.start(time)
  snapOscillator.stop(time + 0.12)
}

function playHat(track, time) {
  const noise = engine.context.createBufferSource()
  const filter = engine.context.createBiquadFilter()
  const gain = engine.context.createGain()

  noise.buffer = engine.noiseBuffer
  filter.type = 'highpass'
  filter.frequency.value = 5600 + track.tone * 5000

  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.exponentialRampToValueAtTime(0.22, time + 0.001)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.06 + track.decay * 0.03)

  noise.connect(filter)
  filter.connect(gain)
  gain.connect(getTrackInput(track.id))

  noise.start(time)
  noise.stop(time + 0.08)
}

function playSynthVoices(track, noteList, time, duration = 0.18, peak = 0.24) {
  const notes = Array.isArray(noteList) ? noteList : [noteList]

  notes.forEach((note, voiceIndex) => {
    const filter = engine.context.createBiquadFilter()
    const amp = engine.context.createGain()
    const oscillatorA = engine.context.createOscillator()
    const oscillatorB = engine.context.createOscillator()
    const frequency = noteToFrequency(note)

    oscillatorA.type = track.waveform || 'sawtooth'
    oscillatorB.type = track.id === 'bass' ? 'sine' : track.waveform || 'triangle'

    oscillatorA.frequency.setValueAtTime(frequency, time)

    if (track.id === 'bass') {
      oscillatorB.frequency.setValueAtTime(frequency / 2, time)
    } else {
      oscillatorB.frequency.setValueAtTime(frequency * (1 + voiceIndex * 0.004 + 0.005), time)
      oscillatorB.detune.value = 5 + voiceIndex * 3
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
    amp.connect(getTrackInput(track.id))

    oscillatorA.start(time)
    oscillatorB.start(time)
    oscillatorA.stop(time + duration + Math.max(track.release ?? 0.18, 0.1) + 0.1)
    oscillatorB.stop(time + duration + Math.max(track.release ?? 0.18, 0.1) + 0.1)
  })
}

function playSampler(track, note, time) {
  const buffer = engine.sampleBuffers.get(track.id)

  if (buffer) {
    const source = engine.context.createBufferSource()
    const filter = engine.context.createBiquadFilter()
    const gain = engine.context.createGain()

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
    gain.connect(getTrackInput(track.id))

    source.start(time)
    return
  }

  playSynthVoices(track, note, time, 0.22, 0.22)
}

function isTrackAudible(track) {
  const hasSolo = state.tracks.some((item) => item.solo)
  return !track.mute && (!hasSolo || track.solo)
}

function triggerTrack(track, stepIndex, time, previewNote = null) {
  if (!engine.context) {
    return
  }

  const note = previewNote || track.notes?.[stepIndex] || track.rootNote || 'C4'

  switch (track.id) {
    case 'kick':
      playKick(track, time)
      break
    case 'snare':
      playSnare(track, time)
      break
    case 'hat':
      playHat(track, time)
      break
    case 'bass':
      playSynthVoices(track, note, time, 0.16, 0.22)
      break
    case 'chord':
      playSynthVoices(track, buildChord(note), time, 0.44, 0.14)
      break
    case 'lead':
      playSynthVoices(track, note, time, 0.12, 0.18)
      break
    case 'sampler':
      playSampler(track, note, time)
      break
    default:
      playSynthVoices(track, note, time, 0.18, 0.2)
  }
}

function schedule() {
  if (!engine.context || !state.isPlaying) {
    return
  }

  const stepDuration = 60 / clamp(state.bpm, 60, 180) / 4

  while (engine.nextNoteTime < engine.context.currentTime + 0.12) {
    const stepIndex = state.currentStep
    const swingOffset = stepIndex % 2 === 1 ? stepDuration * clamp(state.swing, 0, 0.35) * 0.5 : 0
    const scheduledTime = engine.nextNoteTime + swingOffset

    state.tracks.forEach((track) => {
      if (track.steps?.[stepIndex] && isTrackAudible(track)) {
        triggerTrack(track, stepIndex, scheduledTime)
      }
    })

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

    const noteName = KEYBOARD_PREVIEW_MAP[event.key?.toLowerCase?.()]

    if (!noteName) {
      return
    }

    const octaveMatch = String(selectedTrack.value?.rootNote || 'C4').match(/-?\d+/)
    const octave = octaveMatch ? octaveMatch[0] : '4'
    previewTrackNote(`${noteName}${octave}`)
  })

  engine.shortcutsBound = true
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

    state.tracks.forEach((track) => createTrackBus(track))
    startMeterLoop()
  }

  if (engine.context.state === 'suspended') {
    await engine.context.resume()
  }

  state.ready = true
  state.statusMessage = 'Audio engine armed — compose, tweak, and perform live.'
  syncMixer()
  bindKeyboardShortcuts()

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
  state.statusMessage = 'Transport rolling.'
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

function setSelectedTrack(trackId) {
  state.selectedTrackId = trackId
}

function toggleStep(trackId, stepIndex) {
  const track = state.tracks.find((item) => item.id === trackId)

  if (!track || stepIndex < 0 || stepIndex >= track.steps.length) {
    return
  }

  track.steps[stepIndex] = track.steps[stepIndex] ? 0 : 1

  if (!track.notes[stepIndex]) {
    track.notes[stepIndex] = track.rootNote || 'C4'
  }
}

function clearPattern() {
  state.tracks.forEach((track) => {
    track.steps = track.steps.map(() => 0)
  })

  stop()
  state.statusMessage = 'All clips cleared.'
}

function loadDemoSong() {
  const samplerTrack = state.tracks.find((track) => track.id === 'sampler')
  const demoTracks = createDefaultTracks(state.bars).map((track) => {
    if (track.id === 'sampler' && samplerTrack?.sampleName) {
      return {
        ...track,
        sampleName: samplerTrack.sampleName
      }
    }

    return track
  })

  replaceTracks(demoTracks)
  stop()
  state.statusMessage = 'Demo groove restored.'
}

function randomizeSelectedTrack() {
  const track = selectedTrack.value

  if (!track) {
    return
  }

  const density = track.kind === 'drum' ? 0.4 : 0.25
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

  state.statusMessage = `${track.name} lane mutated.`
}

function setBars(value) {
  const nextBars = clamp(value, 1, 8)

  if (nextBars === state.bars) {
    return
  }

  state.bars = nextBars
  const nextLength = nextBars * STEPS_PER_BAR
  const resizedTracks = state.tracks.map((track) => normalizeTrack(track, nextLength))
  replaceTracks(resizedTracks)

  if (state.currentStep >= nextLength) {
    state.currentStep = 0
  }

  state.statusMessage = `Loop resized to ${nextBars} bar${nextBars > 1 ? 's' : ''}.`
}

async function previewTrackNote(note = selectedTrack.value?.rootNote || 'C4') {
  await ensureAudio()

  if (!selectedTrack.value || !engine.context) {
    return
  }

  triggerTrack(selectedTrack.value, 0, engine.context.currentTime + 0.01, note)
}

async function loadSampleFromFile(file) {
  if (!file) {
    return
  }

  await ensureAudio()

  if (!engine.context) {
    return
  }

  const track = state.tracks.find((item) => item.id === 'sampler')

  if (!track) {
    return
  }

  try {
    const arrayBuffer = await file.arrayBuffer()
    const audioBuffer = await engine.context.decodeAudioData(arrayBuffer.slice(0))

    engine.sampleBuffers.set(track.id, audioBuffer)
    track.sampleName = file.name
    state.selectedTrackId = 'sampler'
    state.statusMessage = `Loaded sample: ${file.name}`
  } catch (error) {
    console.error(error)
    state.statusMessage = 'Sample load failed. Try a WAV, MP3, or AIFF file.'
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
    ensureAudio,
    play,
    pause,
    stop,
    setSelectedTrack,
    toggleStep,
    clearPattern,
    loadDemoSong,
    randomizeSelectedTrack,
    setBars,
    previewTrackNote,
    loadSampleFromFile,
    isTrackAudible
  }
}
