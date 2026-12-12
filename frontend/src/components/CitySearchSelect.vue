<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Check, ChevronDown, Search } from '@lucide/vue';

const props = defineProps({
  modelValue: { type: [Number, String], default: null },
  cities: { type: Array, default: () => [] },
  optionText: { type: Function, default: (city) => city.ten },
  placeholder: { type: String, default: 'Gõ tên thành để tìm...' },
  disabled: { type: Boolean, default: false },
});
const emit = defineEmits(['update:modelValue', 'change']);
const root = ref(null);
const input = ref(null);
const open = ref(false);
const query = ref('');

function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}
const selected = computed(() => props.cities.find((city) => String(city.id) === String(props.modelValue)) || null);
const filtered = computed(() => {
  const needle = normalize(query.value);
  if (!needle || (selected.value && query.value === props.optionText(selected.value))) return props.cities.slice(0, 80);
  return props.cities.filter((city) => normalize(`${city.ten} ${city.tenThaiThu || ''} ${city.khuVuc || ''} ${city.chau || ''} ${props.optionText(city)}`).includes(needle)).slice(0, 80);
});

function syncLabel() { query.value = selected.value ? props.optionText(selected.value) : ''; }
function choose(city) {
  emit('update:modelValue', city.id);
  emit('change', city.id);
  query.value = props.optionText(city);
  open.value = false;
}
function focus() { if (props.disabled) return; open.value = true; input.value?.select(); }
function closeOutside(event) { if (!root.value?.contains(event.target)) { open.value = false; syncLabel(); } }
function keydown(event) {
  if (event.key === 'Escape') { open.value = false; syncLabel(); input.value?.blur(); }
  if (event.key === 'Enter' && open.value && filtered.value.length) { event.preventDefault(); choose(filtered.value[0]); }
}

watch(() => [props.modelValue, props.cities], () => { if (!open.value) syncLabel(); }, { deep: true, immediate: true });
onMounted(() => document.addEventListener('pointerdown', closeOutside));
onBeforeUnmount(() => document.removeEventListener('pointerdown', closeOutside));
</script>

<template>
  <div ref="root" class="city-search-select" :class="{ open, disabled }">
    <Search :size="15" />
    <input ref="input" v-model="query" type="search" :placeholder="placeholder" :disabled="disabled" autocomplete="off" @focus="focus" @input="open = true" @keydown="keydown" />
    <button type="button" tabindex="-1" :disabled="disabled" aria-label="Mở danh sách thành" @click="focus"><ChevronDown :size="15" /></button>
    <div v-if="open" class="city-search-menu">
      <button v-for="city in filtered" :key="city.id" type="button" :class="{ selected: String(city.id) === String(modelValue) }" @click="choose(city)">
        <span><b>{{ city.ten }}</b><small>{{ optionText(city).replace(city.ten, '').replace(/^\s*·\s*/, '') || city.tenThaiThu || 'Thành trì' }}</small></span>
        <Check v-if="String(city.id) === String(modelValue)" :size="14" />
      </button>
      <p v-if="!filtered.length">Không tìm thấy thành phù hợp.</p>
    </div>
  </div>
</template>
