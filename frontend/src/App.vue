<script setup>
import { computed, onMounted } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import AppShell from './components/AppShell.vue';
import { useAuthStore } from './stores/auth.store.js';

const route = useRoute();
const auth = useAuthStore();
const bareLayout = computed(() => route.meta.layout === 'bare');

onMounted(() => {
  if (auth.token) auth.fetchMe();
});
</script>

<template>
  <RouterView v-if="bareLayout" />
  <AppShell v-else>
    <RouterView />
  </AppShell>
</template>
