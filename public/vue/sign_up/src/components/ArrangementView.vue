<script setup>
import { computed, ref } from 'vue'
import { useDaw } from '../composables/useDawStudio'

const daw = useDaw()
const draggedClipId = ref(null)
const bars = computed(() => Array.from({ length: daw.state.bars }, (_, index) => index + 1))
const selectedClip = computed(() => daw.selectedClip.value)

function clipsForTrack(trackId) {
  return daw.getTrackClips(trackId)
}

function startDrag(clipId) {
  draggedClipId.value = clipId
  daw.selectClip(clipId)
}

function handleDrop(trackId, bar) {
  if (!draggedClipId.value) {
    return
  }

  daw.moveClip(draggedClipId.value, trackId, bar)
  draggedClipId.value = null
}

function clipStyle(clip) {
  return {
    left: `calc(${clip.startBar - 1} * (100% / ${daw.state.bars}) + 6px)`,
    width: `calc(${clip.lengthBars} * (100% / ${daw.state.bars}) - 12px)`,
    background: `linear-gradient(135deg, ${clip.color}, rgba(15, 23, 42, 0.85))`
  }
}
</script>

<template>
  <section class="arrangement-panel">
    <header class="panel-header">
      <div>
        <h2>Arrangement View</h2>
        <p>Drag clips across lanes and bars to structure the song form.</p>
      </div>

      <div class="header-actions">
        <button @click="daw.addClip()">Add clip</button>
        <button :disabled="!selectedClip" @click="selectedClip && daw.duplicateClip(selectedClip.id)">Duplicate</button>
        <button class="danger" :disabled="!selectedClip" @click="selectedClip && daw.removeClip(selectedClip.id)">Delete</button>
      </div>
    </header>

    <div class="arrangement-body">
      <div v-for="track in daw.state.tracks" :key="track.id" class="lane-row">
        <div class="lane-label" @click="daw.setSelectedTrack(track.id)">
          <span class="track-dot" :style="{ background: track.color }"></span>
          <div>
            <strong>{{ track.name }}</strong>
            <small>{{ track.kind }}</small>
          </div>
        </div>

        <div class="lane-timeline">
          <div class="bar-grid" :style="{ gridTemplateColumns: `repeat(${daw.state.bars}, minmax(0, 1fr))` }">
            <div
              v-for="bar in bars"
              :key="`${track.id}-${bar}`"
              class="bar-cell"
              @dragover.prevent
              @drop.prevent="handleDrop(track.id, bar)"
            >
              <span>{{ bar }}</span>
            </div>
          </div>

          <button
            v-for="clip in clipsForTrack(track.id)"
            :key="clip.id"
            draggable="true"
            class="clip-block"
            :class="{ selected: daw.state.selectedClipId === clip.id }"
            :style="clipStyle(clip)"
            :title="`${clip.label} · starts at bar ${clip.startBar}`"
            @dragstart="startDrag(clip.id)"
            @click="daw.selectClip(clip.id)"
          >
            <span>{{ clip.label }}</span>
            <small>{{ clip.lengthBars }} bar{{ clip.lengthBars > 1 ? 's' : '' }}</small>
          </button>
        </div>
      </div>
    </div>

    <div v-if="selectedClip" class="clip-inspector">
      <strong>{{ selectedClip.label }}</strong>

      <label>
        Start bar
        <input type="number" min="1" :max="daw.state.bars" :value="selectedClip.startBar" @input="daw.moveClip(selectedClip.id, selectedClip.trackId, $event.target.value)" />
      </label>

      <label>
        Length
        <input type="number" min="1" :max="daw.state.bars" :value="selectedClip.lengthBars" @input="daw.resizeClip(selectedClip.id, $event.target.value)" />
      </label>
    </div>
  </section>
</template>

<style scoped>
.arrangement-panel {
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

.header-actions button,
.clip-inspector input {
  border: 1px solid #334155;
  border-radius: 10px;
  background: #101720;
  color: #f8fafc;
  padding: 8px 10px;
}

.header-actions button {
  cursor: pointer;
}

.header-actions button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.header-actions .danger {
  color: #fecaca;
  border-color: rgba(248, 113, 113, 0.4);
}

.arrangement-body {
  display: grid;
}

.lane-row {
  display: grid;
  grid-template-columns: 180px 1fr;
  border-bottom: 1px solid rgba(148, 163, 184, 0.08);
}

.lane-label {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 12px 14px;
  background: rgba(15, 20, 30, 0.88);
  border-right: 1px solid rgba(148, 163, 184, 0.08);
  cursor: pointer;
}

.track-dot {
  width: 12px;
  height: 12px;
  border-radius: 999px;
}

.lane-label strong,
.lane-label small {
  display: block;
}

.lane-label small {
  color: #94a3b8;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.lane-timeline {
  position: relative;
  min-height: 76px;
  background: rgba(9, 12, 18, 0.95);
}

.bar-grid {
  display: grid;
  height: 100%;
}

.bar-cell {
  position: relative;
  min-height: 76px;
  border-right: 1px solid rgba(148, 163, 184, 0.08);
}

.bar-cell span {
  position: absolute;
  top: 8px;
  left: 8px;
  font-size: 11px;
  color: #64748b;
}

.clip-block {
  position: absolute;
  top: 30px;
  height: 34px;
  display: flex;
  justify-content: space-between;
  gap: 10px;
  align-items: center;
  padding: 0 10px;
  border: 0;
  border-radius: 10px;
  color: #f8fafc;
  cursor: grab;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.25);
}

.clip-block.selected {
  outline: 2px solid rgba(248, 250, 252, 0.9);
}

.clip-block small {
  color: rgba(255, 255, 255, 0.82);
}

.clip-inspector {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
  padding: 14px 18px;
  background: rgba(9, 14, 24, 0.9);
}

.clip-inspector label {
  display: flex;
  gap: 8px;
  align-items: center;
  color: #cbd5e1;
}

.clip-inspector input {
  width: 76px;
}

@media (max-width: 860px) {
  .panel-header,
  .clip-inspector {
    flex-direction: column;
    align-items: flex-start;
  }

  .lane-row {
    grid-template-columns: 1fr;
  }

  .lane-label {
    border-right: 0;
    border-bottom: 1px solid rgba(148, 163, 184, 0.08);
  }
}
</style>
