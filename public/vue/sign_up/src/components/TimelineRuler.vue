<script setup>
import { computed } from 'vue'
import { useTransport } from '../composables/useTransport'

const { currentStep, totalSteps, barsArray } = useTransport()
const pixelsPerStep = 34
const stepsPerBar = 16

const playheadX = computed(() => currentStep.value * pixelsPerStep)
</script>

<template>
  <div class="timeline-wrapper">
    <div class="timeline" :style="{ width: `${totalSteps * pixelsPerStep}px` }">
      <div
        v-for="step in totalSteps"
        :key="`step-${step}`"
        class="step-line"
        :class="{
          quarter: (step - 1) % 4 === 0,
          bar: (step - 1) % stepsPerBar === 0
        }"
        :style="{ left: `${(step - 1) * pixelsPerStep}px` }"
      ></div>

      <div
        v-for="bar in barsArray"
        :key="`bar-${bar}`"
        class="bar-marker"
        :style="{ left: `${(bar - 1) * stepsPerBar * pixelsPerStep}px` }"
      >
        <div class="bar-label">Bar {{ bar }}</div>
      </div>

      <div class="playhead" :style="{ left: `${playheadX}px` }"></div>
    </div>
  </div>
</template>

<style scoped>
.timeline-wrapper {
  overflow-x: auto;
  overflow-y: hidden;
  border: 1px solid rgba(148, 163, 184, 0.12);
  border-radius: 18px;
  background: rgba(10, 12, 18, 0.9);
}

.timeline {
  position: relative;
  height: 68px;
  min-width: 100%;
}

.step-line {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: rgba(148, 163, 184, 0.08);
}

.step-line.quarter {
  background: rgba(148, 163, 184, 0.16);
}

.step-line.bar {
  width: 2px;
  background: rgba(248, 250, 252, 0.22);
}

.bar-marker {
  position: absolute;
  inset: 0 auto 0 0;
  width: 0;
}

.bar-label {
  position: absolute;
  top: 10px;
  left: 10px;
  white-space: nowrap;
  color: #dbeafe;
  font-size: 12px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.playhead {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: linear-gradient(180deg, #22c55e, #06b6d4);
  box-shadow: 0 0 18px rgba(34, 197, 94, 0.45);
  pointer-events: none;
}
</style>