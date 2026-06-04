<script setup>
import { computed } from 'vue'
import { useTransport } from '../composables/useTransport'

const {
  state,
  isPlaying,
  songTime,
  beats,
  barNumber,
  beatInBar,
  togglePlay,
  stop,
  arm,
  setBars,
  startRecording,
  stopRecording,
  enableMidi,
  exportWav
} = useTransport()

const readyLabel = computed(() => (state.ready ? 'Audio Ready' : 'Enable Audio'))
const recordLabel = computed(() => (state.isRecording ? 'Stop Rec' : 'Record Mic'))
const midiLabel = computed(() => (state.midiEnabled ? `MIDI ${state.midiDeviceCount}` : 'Enable MIDI'))
const exportLabel = computed(() => (state.exporting ? 'Exporting…' : 'Export WAV'))

function formatSeconds(value) {
  return Number(value).toFixed(2)
}

function formatBeats(value) {
  return Number(value).toFixed(2)
}
</script>

<template>
  <section class="transport-bar">
    <div class="controls">
      <button class="primary" @click="togglePlay">{{ isPlaying ? 'Pause' : 'Play' }}</button>
      <button @click="stop">Stop</button>
      <button @click="arm">{{ readyLabel }}</button>
      <button class="record" @click="state.isRecording ? stopRecording() : startRecording()">{{ recordLabel }}</button>
      <button @click="enableMidi">{{ midiLabel }}</button>
      <button :disabled="state.exporting" @click="exportWav">{{ exportLabel }}</button>
    </div>

    <div class="section compact">
      <label>BPM</label>
      <input type="number" min="60" max="180" v-model.number="state.bpm" />
    </div>

    <div class="section compact">
      <label>Bars</label>
      <input type="number" min="1" max="16" :value="state.bars" @change="setBars($event.target.value)" />
    </div>

    <div class="section slider">
      <label>Swing</label>
      <input type="range" min="0" max="0.35" step="0.01" v-model.number="state.swing" />
      <span>{{ Math.round(state.swing * 100) }}%</span>
    </div>

    <div class="section slider">
      <label>Master</label>
      <input type="range" min="0" max="1.2" step="0.01" v-model.number="state.masterVolume" />
      <span>{{ Math.round(state.masterVolume * 100) }}%</span>
    </div>

    <div class="section compact checkbox-section">
      <label>Loop</label>
      <input type="checkbox" v-model="state.loopEnabled" />
    </div>

    <div class="section readout">
      <label>Time</label>
      <strong>{{ formatSeconds(songTime) }}s</strong>
    </div>

    <div class="section readout">
      <label>Position</label>
      <strong>{{ barNumber }}.{{ beatInBar }}</strong>
    </div>

    <div class="section readout">
      <label>Beats</label>
      <strong>{{ formatBeats(beats) }}</strong>
    </div>

    <div class="section status-pill">
      <label>Live</label>
      <strong>{{ state.lastMidiNote }}</strong>
      <span>· {{ state.recordings.length }} take{{ state.recordings.length === 1 ? '' : 's' }}</span>
    </div>
  </section>
</template>

<style scoped>
.transport-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 18px;
  align-items: center;
  margin-top: 16px;
  padding: 16px 18px;
  border-radius: 18px;
  border: 1px solid rgba(148, 163, 184, 0.12);
  background: rgba(13, 17, 23, 0.9);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.2);
}

.controls {
  display: flex;
  gap: 8px;
  align-items: center;
}

button {
  border: 1px solid #2f3948;
  border-radius: 10px;
  background: #121821;
  color: #f8fafc;
  padding: 8px 14px;
  cursor: pointer;
  transition: transform 0.15s ease, background 0.15s ease;
}

button:hover {
  background: #192230;
  transform: translateY(-1px);
}

button.primary {
  background: linear-gradient(135deg, #16a34a, #0f766e);
  border-color: rgba(74, 222, 128, 0.3);
}

button.record {
  border-color: rgba(248, 113, 113, 0.35);
  color: #fecaca;
}

button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.section {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
}

.section.compact input[type='number'] {
  width: 74px;
}

.section.slider {
  min-width: 180px;
}

.section.slider input[type='range'] {
  width: 120px;
}

.checkbox-section {
  gap: 10px;
}

.readout,
.status-pill {
  padding: 8px 10px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.7);
}

.status-pill span {
  color: #cbd5e1;
}

label {
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #94a3b8;
}

strong {
  font-size: 0.95rem;
}

input[type='number'],
input[type='range'] {
  accent-color: #22c55e;
}

input[type='number'] {
  border: 1px solid #334155;
  border-radius: 10px;
  background: #0f141d;
  color: #f8fafc;
  padding: 7px 9px;
}

@media (max-width: 780px) {
  .transport-bar {
    padding: 14px;
  }

  .section.slider {
    min-width: 100%;
  }
}
</style>