<script setup>
import { unitCatalog } from '../data/militaryCatalog.js';

defineProps({ points: { type: Array, default: () => [] } });
function icon(type) { return unitCatalog[type]?.emoji || '⚔️'; }
</script>

<template>
  <div class="formation-diagram">
    <i v-for="(point,index) in points" :key="index" :style="{ left: `${point.x}%`, top: `${point.y}%`, transform: `translate(-50%,-50%) rotate(${point.rotation || 0}deg)` }" :title="unitCatalog[point.type]?.name">{{ icon(point.type) }}</i>
  </div>
</template>

<style scoped>
.formation-diagram{position:relative;height:150px;border:1px solid #5b513d;border-radius:10px;background:linear-gradient(#4f5d4544,#78664844),repeating-linear-gradient(0deg,#fff0 0 24px,#fff1 25px);overflow:hidden}.formation-diagram i{position:absolute;font-style:normal;font-size:17px;filter:drop-shadow(0 2px 1px #0008)}
</style>
