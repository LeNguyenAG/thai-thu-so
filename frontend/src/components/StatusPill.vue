<script setup>
import { computed } from 'vue';
import { memorialStatus, securityLabels } from '../utils/format.js';

const props = defineProps({ value: { type: String, required: true } });
const label = computed(() => memorialStatus[props.value] || securityLabels[props.value] || props.value);
const tone = computed(() => ({
  CHO_XU_LY: 'pending',
  DA_CHAP_THUAN: 'success',
  BI_TU_CHOI: 'danger',
  CAN_BO_SUNG: 'warning',
  HOA_BINH: 'success',
  CANH_BAO: 'warning',
  CHIEN_TRANH: 'danger',
}[props.value] || 'neutral'));
</script>

<template><span class="status-pill" :class="`status-${tone}`"><i />{{ label }}</span></template>
