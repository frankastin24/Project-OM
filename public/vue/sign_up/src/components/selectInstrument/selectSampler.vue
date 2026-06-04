<template>
    <button @click="daw.addTrack('sampler')">Add Sampler</button>
</template>
<script setup>

import { useDaw } from '@/composables/useDaw'
const daw = useDaw()

</script>