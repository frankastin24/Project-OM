<script setup>
import { computed } from 'vue'
import { useDaw } from '../composables/useDawStudio'

const daw = useDaw()
const selectedTrack = computed(() => daw.selectedTrack.value)
const totalSteps = computed(() => daw.totalSteps.value)
const noteRows = computed(() => Array.from({ length: 25 }, (_, index) => daw.midiToNoteName(84 - index)))

function isActive(stepIndex, note) {
  return Boolean(selectedTrack.value?.steps?.[stepIndex] && selectedTrack.value?.notes?.[stepIndex] === note)
}
</script>

<template>
  <section class="piano-roll-panel">
    <header class="panel-header">
      <div>
        <h2>Piano Roll</h2>
        <p>Draw melodic notes for the selected synth, poly, or sampler lane.</p>
      </div>

      <div class="header-actions">
        <button @click="daw.transposeSelectedTrack(-1)">-1 st</button>
        <button @click="daw.transposeSelectedTrack(1)">+1 st</button>
        <button class="danger" @click="daw.clearSelectedNotes">Clear lane</button>
      </div>
    </header>

    <div v-if="!selectedTrack || ['drum', 'audio'].includes(selectedTrack.kind)" class="empty-state">
      Select a melodic track like `Bass`, `Chord`, `Lead`, or `Sampler` to edit pitches here.
    </div>

    <div v-else class="roll-scroll">
      <div class="roll-grid" :style="{ gridTemplateColumns: `88px repeat(${totalSteps}, var(--step-width))` }">
        <template v-for="note in noteRows" :key="note">
          <div class="note-label" :class="{ sharp: note.includes('#') }">{{ note }}</div>

          <button
            v-for="stepIndex in totalSteps"
            :key="`${note}-${stepIndex}`"
            class="note-cell"
            :class="{
              active: isActive(stepIndex - 1, note),
              playing: daw.state.currentStep === stepIndex - 1,
              quarter: (stepIndex - 1) % 4 === 0,
              bar: (stepIndex - 1) % 16 === 0
            }"
            :style="{ '--track-color': selectedTrack.color }"
            @click="daw.togglePianoCell(stepIndex - 1, note)"
          ></button>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped>
.piano-roll-panel {
  border: 1px solid rgba(148, 163, 184, 0.12);
  border-radius: 18px;
  background: rgba(12, 15, 22, 0.92);
  overflow: hidden;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: flex-start;
  padding: 16px 18px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.1);
}

.panel-header h2 {
  margin: 0 0 6px;
  font-size: 1.1rem;
}

.panel-header p {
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

.header-actions .danger {
  color: #fecaca;
  border-color: rgba(248, 113, 113, 0.4);
}

.empty-state {
  padding: 22px 18px;
  color: #cbd5e1;
}

.roll-scroll {
  overflow: auto;
}

.roll-grid {
  display: grid;
  min-width: max-content;
}

.note-label {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding-right: 10px;
  min-height: 28px;
  border-right: 1px solid rgba(148, 163, 184, 0.08);
  border-bottom: 1px solid rgba(148, 163, 184, 0.06);
  background: rgba(15, 20, 30, 0.92);
  color: #dbeafe;
  font-size: 12px;
}

.note-label.sharp {
  background: rgba(8, 11, 18, 0.98);
}

.note-cell {
  width: var(--step-width);
  min-height: 28px;
  border: 0;
  border-right: 1px solid rgba(148, 163, 184, 0.06);
  border-bottom: 1px solid rgba(148, 163, 184, 0.06);
  background: rgba(10, 13, 20, 0.95);
  cursor: pointer;
}

.note-cell.quarter {
  box-shadow: inset 1px 0 0 rgba(148, 163, 184, 0.12);
}

.note-cell.bar {
  box-shadow: inset 2px 0 0 rgba(248, 250, 252, 0.18);
}

.note-cell.active {
  background: linear-gradient(135deg, var(--track-color), rgba(255, 255, 255, 0.12));
}

.note-cell.playing {
  box-shadow: inset 0 0 0 2px rgba(248, 250, 252, 0.85);
}

@media (max-width: 860px) {
  .panel-header {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
