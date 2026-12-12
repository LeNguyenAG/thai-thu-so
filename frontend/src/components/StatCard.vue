<script setup>
defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], required: true },
  note: { type: String, default: '' },
  tone: { type: String, default: 'gold' },
});
</script>

<template>
  <article class="stat-card" :class="`tone-${tone}`">
    <div class="stat-icon"><slot name="icon" /></div>
    <div class="stat-copy">
      <span>{{ label }}</span>
      <strong>{{ value }}</strong>
      <small>{{ note }}</small>
    </div>
  </article>
</template>
