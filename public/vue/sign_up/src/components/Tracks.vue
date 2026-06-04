<script setup>
import { useDaw } from '../composables/useDawStudio'

const daw = useDaw()

function activeStepCount(track) {
  return track.steps.filter(Boolean).length
}

function shortNote(note) {
  return String(note || '').replace(/-?\d+/g, '')
}

function trackSummary(track) {
  if (track.kind === 'audio') {
    return `${daw.state.recordings.length} take${daw.state.recordings.length === 1 ? '' : 's'} recorded`
  }

  return `${activeStepCount(track)} hits · root ${track.rootNote}`
}
</script>

<template>
  <section class="arranger-panel">
    <header class="arranger-header">
      <div>
        <h2>Sequencer Lanes</h2>
        <p>Program step patterns, mix each lane, and arm the audio lane for microphone takes.</p>
      </div>

      <div class="header-actions">
        <button @click="daw.loadDemoSong">Reload Demo</button>
        <button @click="daw.randomizeSelectedTrack">Mutate Selected</button>
        <button @click="daw.addClip()">Add Clip</button>
        <button class="danger" @click="daw.clearPattern">Clear MIDI</button>
      </div>
    </header>

    <div class="lane-scroll">
      <div
        v-for="track in daw.state.tracks"
        :key="track.id"
        class="lane"
        :class="{
          selected: daw.state.selectedTrackId === track.id,
          dimmed: !daw.isTrackAudible(track)
        }"
      >
        <div class="track-card" @click="daw.setSelectedTrack(track.id)">
          <div class="track-title-row">
            <span class="track-color" :style="{ background: track.color }"></span>

            <div>
              <h3>{{ track.name }}</h3>
              <p>{{ track.kind }} · {{ trackSummary(track) }}</p>
            </div>
          </div>

          <div class="slider-stack">
            <label>
              Vol
              <input type="range" min="0" max="1.2" step="0.01" v-model.number="track.volume" @click.stop />
            </label>

            <label>
              Pan
              <input type="range" min="-1" max="1" step="0.01" v-model.number="track.pan" @click.stop />
            </label>
          </div>

          <div class="track-switches">
            <button :class="{ active: track.mute }" @click.stop="track.mute = !track.mute">M</button>
            <button :class="{ active: track.solo }" @click.stop="track.solo = !track.solo">S</button>
          </div>
        </div>

        <div v-if="track.kind === 'audio'" class="audio-lane-card">
          <div>
            <strong>Audio takes</strong>
            <p>Mic recordings appear in the arrangement and can be loaded into the sampler.</p>
          </div>

          <button class="record-button" @click.stop="daw.state.isRecording ? daw.stopRecording() : daw.startRecording()">
            {{ daw.state.isRecording ? 'Stop Recording' : 'Record Take' }}
          </button>
        </div>

        <div v-else class="step-grid" :style="{ gridTemplateColumns: `repeat(${track.steps.length}, var(--step-width))` }">
          <button
            v-for="(isActive, stepIndex) in track.steps"
            :key="`${track.id}-${stepIndex}`"
            class="step"
            :class="{
              active: isActive,
              playing: daw.state.currentStep === stepIndex,
              quarter: stepIndex % 4 === 0,
              bar: stepIndex % 16 === 0
            }"
            :style="{ '--track-color': track.color }"
            :title="`${track.name} · Step ${stepIndex + 1}${track.notes?.[stepIndex] ? ` · ${track.notes[stepIndex]}` : ''}`"
            @click="daw.toggleStep(track.id, stepIndex)"
          >
            <span v-if="isActive && track.kind !== 'drum'" class="step-note">{{ shortNote(track.notes[stepIndex]) }}</span>
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.arranger-panel {
  border: 1px solid rgba(148, 163, 184, 0.12);
  border-radius: 18px;
  background: rgba(12, 15, 22, 0.92);
  overflow: hidden;
}

.arranger-header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: flex-start;
  padding: 16px 18px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.1);
}

.arranger-header h2 {
  margin: 0 0 6px;
  font-size: 1.15rem;
}

.arranger-header p {
  margin: 0;
  color: #94a3b8;
}

.header-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.header-actions button {
  border: 1px solid #334155;
  border-radius: 10px;
  background: #101720;
  color: #f8fafc;
  padding: 8px 10px;
  cursor: pointer;
}

.header-actions button.danger {
  border-color: rgba(248, 113, 113, 0.4);
  color: #fecaca;
}

.lane-scroll {
  overflow-x: auto;
}

.lane {
  display: grid;
  grid-template-columns: 280px 1fr;
  min-width: max-content;
  border-bottom: 1px solid rgba(148, 163, 184, 0.08);
}

.lane.selected .track-card {
  background: rgba(25, 35, 52, 0.95);
}

.lane.dimmed {
  opacity: 0.7;
}

.track-card {
  display: grid;
  gap: 12px;
  padding: 14px;
  border-right: 1px solid rgba(148, 163, 184, 0.1);
  background: rgba(15, 20, 30, 0.88);
  cursor: pointer;
}

.track-title-row {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.track-color {
  width: 12px;
  height: 12px;
  margin-top: 5px;
  border-radius: 999px;
}

.track-title-row h3 {
  margin: 0 0 4px;
  font-size: 1rem;
}

.track-title-row p {
  margin: 0;
  color: #94a3b8;
  font-size: 0.85rem;
}

.slider-stack {
  display: grid;
  gap: 8px;
}

.slider-stack label {
  display: grid;
  gap: 4px;
  color: #cbd5e1;
  font-size: 0.85rem;
}

.slider-stack input {
  width: 100%;
  accent-color: #22c55e;
}

.track-switches {
  display: flex;
  gap: 8px;
}

.track-switches button {
  width: 38px;
  height: 34px;
  border-radius: 10px;
  border: 1px solid #334155;
  background: #0f1620;
  color: #f8fafc;
  cursor: pointer;
}

.track-switches button.active {
  background: linear-gradient(135deg, rgba(34, 197, 94, 0.9), rgba(6, 182, 212, 0.85));
  color: #03131a;
  border-color: transparent;
}

.step-grid {
  display: grid;
  gap: 6px;
  padding: 12px;
  background: rgba(8, 11, 16, 0.92);
}

.step {
  width: var(--step-width);
  height: 42px;
  border-radius: 10px;
  border: 1px solid #1f2937;
  background: #11161e;
  color: #e2e8f0;
  cursor: pointer;
  transition: transform 0.15s ease, border-color 0.15s ease, background 0.15s ease;
}

.step:hover {
  border-color: #4b5563;
  transform: translateY(-1px);
}

.step.quarter {
  border-color: #334155;
}

.step.bar {
  box-shadow: inset 2px 0 0 rgba(226, 232, 240, 0.16);
}

.step.active {
  background: var(--track-color);
  color: #071018;
  border-color: transparent;
}

.step.playing {
  box-shadow: 0 0 0 2px rgba(248, 250, 252, 0.85) inset, 0 0 18px rgba(34, 197, 94, 0.25);
}

.step-note {
  font-size: 10px;
  font-weight: 700;
}

@media (max-width: 900px) {
  .lane {
    grid-template-columns: 220px 1fr;
  }
}

@media (max-width: 700px) {
  .arranger-header {
    flex-direction: column;
  }

  .lane {
    grid-template-columns: 1fr;
  }

  .track-card {
    border-right: 0;
    border-bottom: 1px solid rgba(148, 163, 184, 0.1);
  }
}
</style>