<script setup>
import { computed } from 'vue'
import TransportBar from './components/TransportBar.vue'
import TimelineRuler from './components/TimelineRuler.vue'
import Tracks from './components/Tracks.vue'
import ArrangementView from './components/ArrangementView.vue'
import PianoRoll from './components/PianoRoll.vue'
import Sampler from './components/Sampler.vue'
import { useDaw } from './composables/useDawStudio'

const daw = useDaw()
const selectedTrack = computed(() => daw.selectedTrack.value)
const enabledSteps = computed(() => daw.state.tracks.reduce((count, track) => count + (track.kind === 'audio' ? 0 : track.steps.filter(Boolean).length), 0))
const clipCount = computed(() => daw.state.clips.length)
const takeCount = computed(() => daw.state.recordings.length)
</script>

<template>
  <div class="app-shell">
    <header class="hero-panel">
      <div class="hero-copy">
        <div class="badge-row">
          <span class="badge accent">Web Audio API DAW</span>
          <span class="badge">{{ daw.state.tracks.length }} tracks</span>
          <span class="badge">{{ clipCount }} clips</span>
          <span class="badge">{{ takeCount }} take{{ takeCount === 1 ? '' : 's' }}</span>
          <span class="badge">Space = play/pause</span>
          <span class="badge">A–J = preview</span>
        </div>

        <h1>OM-DAW Studio</h1>
        <p>
          A browser-based music workstation with drum synthesis, clip arrangement, piano-roll editing,
          mic recording lanes, Web MIDI input, and offline WAV export.
        </p>
      </div>

      <div class="hero-stats">
        <div class="stat-card">
          <span>Enabled steps</span>
          <strong>{{ enabledSteps }}</strong>
        </div>

        <div class="stat-card">
          <span>Master meter</span>
          <strong>{{ Math.round(daw.state.masterMeter * 100) }}%</strong>
        </div>

        <div class="stat-card">
          <span>Selected lane</span>
          <strong>{{ selectedTrack ? selectedTrack.name : 'None' }}</strong>
        </div>

        <div class="stat-card">
          <span>MIDI</span>
          <strong>{{ daw.state.midiEnabled ? `${daw.state.midiDeviceCount} in` : 'Standby' }}</strong>
        </div>
      </div>
    </header>

    <TransportBar />

    <div class="workspace-grid">
      <section class="session-column">
        <TimelineRuler />
        <ArrangementView />
        <Tracks />
        <PianoRoll />
      </section>

      <aside class="inspector-column">
        <Sampler />
      </aside>
    </div>
  </div>
</template>

<style>
:root {
  color-scheme: dark;
  --step-width: 34px;
  --panel-bg: #111318;
  --panel-bg-soft: #161a22;
  --panel-border: #232835;
  --panel-border-strong: #334155;
  --text-dim: #94a3b8;
}

html,
body {
  margin: 0;
  padding: 0;
  background: radial-gradient(circle at top, #131725 0%, #08090d 55%, #050608 100%);
  color: #f8fafc;
  font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
}

* {
  box-sizing: border-box;
}

#sign-up {
  min-height: 100vh;
}

button,
input,
select {
  font: inherit;
}

.app-shell {
  min-height: 100vh;
  padding: 20px;
}

.hero-panel {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(280px, 1fr);
  gap: 18px;
  padding: 20px;
  border-radius: 22px;
  border: 1px solid rgba(148, 163, 184, 0.15);
  background: linear-gradient(135deg, rgba(15, 23, 42, 0.92), rgba(17, 24, 39, 0.88));
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.28);
}

.badge-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.badge {
  padding: 6px 10px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.16);
  color: #dbe7ff;
  background: rgba(15, 23, 42, 0.72);
  font-size: 12px;
}

.badge.accent {
  border-color: rgba(34, 197, 94, 0.35);
  background: rgba(34, 197, 94, 0.12);
  color: #bbf7d0;
}

.hero-copy h1 {
  margin: 0 0 10px;
  font-size: clamp(2rem, 4vw, 3rem);
  letter-spacing: -0.04em;
}

.hero-copy p {
  margin: 0;
  max-width: 760px;
  color: #cbd5e1;
  line-height: 1.55;
}

.hero-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 12px;
}

.stat-card {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 10px;
  min-height: 96px;
  padding: 14px 16px;
  border-radius: 18px;
  border: 1px solid rgba(148, 163, 184, 0.12);
  background: rgba(9, 14, 24, 0.8);
}

.stat-card span {
  font-size: 12px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-dim);
}

.stat-card strong {
  font-size: 1.5rem;
}

.workspace-grid {
  display: grid;
  grid-template-columns: minmax(0, 2.2fr) minmax(300px, 0.95fr);
  gap: 18px;
  margin-top: 18px;
  align-items: start;
}

.session-column,
.inspector-column {
  display: grid;
  gap: 16px;
}

@media (max-width: 1180px) {
  .hero-panel,
  .workspace-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 700px) {
  .app-shell {
    padding: 12px;
  }

  .hero-panel {
    padding: 16px;
  }
}
</style>
