import { computed } from 'vue'
import { useDaw } from './useDawStudio'

export function useTransport() {
  const daw = useDaw()
  const beats = computed(() => daw.state.currentStep / 4)
  const barNumber = computed(() => Math.floor(beats.value / 4) + 1)
  const beatInBar = computed(() => Math.floor(beats.value % 4) + 1)

  return {
    state: daw.state,
    isPlaying: computed(() => daw.state.isPlaying),
    ready: computed(() => daw.state.ready),
    songTime: computed(() => daw.state.currentTimeSec),
    beats,
    barNumber,
    beatInBar,
    totalBeats: computed(() => daw.state.bars * 4),
    barsArray: daw.barsArray,
    beatsPerBar: 4,
    totalSteps: daw.totalSteps,
    currentStep: computed(() => daw.state.currentStep),
    play: daw.play,
    pause: daw.pause,
    stop: daw.stop,
    arm: daw.ensureAudio,
    togglePlay: () => (daw.state.isPlaying ? daw.pause() : daw.play()),
    setBars: daw.setBars,
    startRecording: daw.startRecording,
    stopRecording: daw.stopRecording,
    enableMidi: daw.enableMidi,
    exportWav: daw.exportWav
  }
}
