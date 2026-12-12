<script setup>
import { computed } from 'vue';
import { formatCountdown, useSharedClock } from '../utils/clock.js';

const props = defineProps({
  to: { type: [String, Number, Date], default: null },
  doneText: { type: String, default: '00:00:00' },
});

const now = useSharedClock();
const display = computed(() => formatCountdown(props.to, now.value, props.doneText));
</script>

<template><span>{{ display }}</span></template>
