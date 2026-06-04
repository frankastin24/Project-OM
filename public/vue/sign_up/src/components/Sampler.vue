<script setup>
import { computed, ref } from 'vue'
import { useDaw } from '../composables/useDawStudio'

const daw = useDaw()
const octave = ref(4)
const currentKey = ref('C')
const selectedTrack = computed(() => daw.selectedTrack.value || daw.state.tracks[0])
const waveformOptions = ['sine', 'triangle', 'sawtooth', 'square']
const keyboardNotes = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const noteOptions = Array.from({ length: 5 }, (_, octaveIndex) => {
  const octaveValue = octaveIndex + 2
  return ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].map((note) => `${note}${octaveValue}`)
}).flat()
const midiLabel = computed(() => daw.state.midiEnabled ? `${daw.state.midiDeviceCount} MIDI input${daw.state.midiDeviceCount === 1 ? '' : 's'}` : 'Enable MIDI')
const recordLabel = computed(() => daw.state.isRecording ? 'Stop Recording' : 'Record Mic')
const exportLabel = computed(() => daw.state.exporting ? 'Exporting…' : 'Export WAV')

function playKey(key) {
  currentKey.value = key
  daw.previewTrackNote(`${key}${octave.value}`)
}

function handleFileUpload(event) {
  const [file] = event.target.files || []

  if (file) {
    daw.loadSampleFromFile(file)
  }
}
</script>

<template>
  <section class="sampler-panel">
    <header class="panel-header">
      <div>
        <h2>Sound Lab & I/O</h2>
        <p>Shape the selected lane, preview notes, capture audio, and export the finished bounce.</p>
      </div>

      <span class="track-pill" :style="{ borderColor: selectedTrack.color, color: selectedTrack.color }">
        {{ selectedTrack.name }}
      </span>
    </header>

    <div class="status-card">
      <strong>{{ daw.state.statusMessage }}</strong>
      <span>MIDI: {{ daw.state.midiEnabled ? `${daw.state.midiDeviceCount} input(s) connected` : 'standby' }} · Last note: {{ daw.state.lastMidiNote }}</span>
    </div>

    <div class="io-actions">
      <button @click="daw.enableMidi">{{ midiLabel }}</button>
      <button class="record" @click="daw.state.isRecording ? daw.stopRecording() : daw.startRecording()">{{ recordLabel }}</button>
      <button :disabled="daw.state.exporting" @click="daw.exportWav">{{ exportLabel }}</button>
    </div>

    <div class="control-grid">
      <label>
        Root note
        <select v-model="selectedTrack.rootNote">
          <option v-for="note in noteOptions" :key="note" :value="note">{{ note }}</option>
        </select>
      </label>

      <label>
        Preview octave
        <input type="number" min="1" max="7" v-model.number="octave" />
      </label>

      <template v-if="selectedTrack.kind !== 'drum' && selectedTrack.kind !== 'audio'">
        <label>
          Waveform
          <select v-model="selectedTrack.waveform">
            <option v-for="waveform in waveformOptions" :key="waveform" :value="waveform">{{ waveform }}</option>
          </select>
        </label>

        <label>
          Cutoff
          <input type="range" min="150" max="12000" step="10" v-model.number="selectedTrack.cutoff" />
        </label>

        <label>
          Resonance
          <input type="range" min="0.1" max="14" step="0.1" v-model.number="selectedTrack.resonance" />
        </label>

        <label>
          Attack
          <input type="range" min="0.001" max="0.12" step="0.001" v-model.number="selectedTrack.attack" />
        </label>

        <label>
          Decay
          <input type="range" min="0.05" max="0.6" step="0.01" v-model.number="selectedTrack.decay" />
        </label>

        <label>
          Sustain
          <input type="range" min="0.05" max="1" step="0.01" v-model.number="selectedTrack.sustain" />
        </label>

        <label>
          Release
          <input type="range" min="0.05" max="0.8" step="0.01" v-model.number="selectedTrack.release" />
        </label>
      </template>

      <template v-else>
        <label>
          Tone
          <input type="range" min="0.1" max="1" step="0.01" v-model.number="selectedTrack.tone" />
        </label>

        <label>
          Decay
          <input type="range" min="0.05" max="1" step="0.01" v-model.number="selectedTrack.decay" />
        </label>
      </template>
    </div>

    <div v-if="selectedTrack.id === 'sampler'" class="sample-loader">
      <label for="file-upload" class="file-upload-label">Upload audio sample</label>
      <input id="file-upload" type="file" accept="audio/*" @change="handleFileUpload" />
      <p>{{ selectedTrack.sampleName }}</p>
    </div>

    <div v-if="daw.state.recordings.length" class="takes-card">
      <h3>Recorded Takes</h3>

      <div v-for="take in daw.state.recordings" :key="take.id" class="take-item">
        <div class="take-meta">
          <strong>{{ take.name }}</strong>
          <span>{{ take.duration.toFixed(1) }}s</span>
        </div>

        <audio :src="take.url" controls preload="metadata"></audio>
        <button @click="daw.loadRecordingToSampler(take.id)">Load into Sampler</button>
      </div>
    </div>

    <div class="keys-panel">
      <div class="keys-header">
        <h3>Preview Keys</h3>
        <button @click="daw.previewTrackNote(selectedTrack.rootNote)">Play root note</button>
      </div>

      <div class="keys-row">
        <button
          v-for="key in keyboardNotes"
          :key="key"
          class="key"
          :class="{ active: currentKey === key }"
          @click="playKey(key)"
        >
          {{ key }}{{ octave }}
        </button>
      </div>
    </div>

    <div class="tips-card">
      <h3>Workflow Tips</h3>
      <ul>
        <li>Drag clips in the arrangement view to build intros, drops, and breakdowns.</li>
        <li>Play a MIDI keyboard to audition notes and print them into the active lane while rolling.</li>
        <li>Mic takes can be replayed in the audio lane or loaded into the sampler for chopping.</li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.sampler-panel {
  display: grid;
  gap: 16px;
  border: 1px solid rgba(148, 163, 184, 0.12);
  border-radius: 18px;
  padding: 16px;
  background: rgba(12, 15, 22, 0.92);
}

.panel-header {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
}

.panel-header h2 {
  margin: 0 0 6px;
  font-size: 1.15rem;
}

.panel-header p {
  margin: 0;
  color: #94a3b8;
}

.track-pill {
  padding: 6px 10px;
  border-radius: 999px;
  border: 1px solid currentColor;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.status-card,
.tips-card,
.sample-loader,
.takes-card {
  display: grid;
  gap: 6px;
  padding: 12px 14px;
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.74);
  border: 1px solid rgba(148, 163, 184, 0.08);
}

.takes-card h3 {
  margin: 0 0 6px;
}

.take-item {
  display: grid;
  gap: 8px;
  padding: 10px 0;
  border-top: 1px solid rgba(148, 163, 184, 0.08);
}

.take-item:first-of-type {
  border-top: 0;
}

.take-meta {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  color: #dbeafe;
}

.take-item audio {
  width: 100%;
}

.status-card strong {
  font-size: 0.95rem;
}

.status-card span,
.sample-loader p,
.tips-card li {
  color: #cbd5e1;
}

.control-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 12px;
}

.control-grid label {
  display: grid;
  gap: 6px;
  font-size: 0.85rem;
  color: #dbeafe;
}

.control-grid input,
.control-grid select {
  width: 100%;
  border-radius: 10px;
  border: 1px solid #334155;
  background: #0f141d;
  color: #f8fafc;
  padding: 8px 10px;
  accent-color: #22c55e;
}

.file-upload-label,
.keys-header button,
.io-actions button,
.take-item button {
  display: inline-flex;
  width: fit-content;
  align-items: center;
  justify-content: center;
  padding: 8px 12px;
  border-radius: 10px;
  border: 1px solid #334155;
  background: #101720;
  color: #f8fafc;
  cursor: pointer;
}

.io-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.io-actions .record {
  border-color: rgba(248, 113, 113, 0.35);
  color: #fecaca;
}

.io-actions button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.sample-loader input[type='file'] {
  display: none;
}

.keys-panel {
  display: grid;
  gap: 12px;
}

.keys-header {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
}

.keys-header h3,
.tips-card h3 {
  margin: 0;
  font-size: 1rem;
}

.keys-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.key {
  border-radius: 12px;
  border: 1px solid #334155;
  background: linear-gradient(180deg, #f8fafc, #dbeafe);
  color: #0f172a;
  padding: 12px 10px;
  font-weight: 700;
  cursor: pointer;
}

.key.active {
  background: linear-gradient(180deg, #22c55e, #06b6d4);
  color: #03131a;
  border-color: transparent;
}

.tips-card ul {
  margin: 0;
  padding-left: 18px;
  display: grid;
  gap: 6px;
}

@media (max-width: 620px) {
  .panel-header,
  .keys-header {
    flex-direction: column;
    align-items: flex-start;
  }

  .keys-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>