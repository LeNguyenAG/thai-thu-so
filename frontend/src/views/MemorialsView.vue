<script setup>
import { computed, onMounted, ref } from 'vue';
import { FileClock, Search, ScrollText } from '@lucide/vue';
import LoadingState from '../components/LoadingState.vue';
import StatusPill from '../components/StatusPill.vue';
import { useWorldStore } from '../stores/world.store.js';
import { formatDate } from '../utils/format.js';

const world = useWorldStore();
const search = ref('');
const status = ref('ALL');

const filtered = computed(() => world.memorials.filter((item) => {
  const matchesText = `${item.tieuDe} ${item.noiDung} ${item.thanh?.ten || ''}`.toLowerCase().includes(search.value.toLowerCase());
  const matchesStatus = status.value === 'ALL' || item.trangThai === status.value;
  return matchesText && matchesStatus;
}));

onMounted(() => world.fetchMemorials());
</script>

<template>
  <section class="page-heading">
    <div><span class="eyebrow">Ngự sử đài</span><h1>Sổ tấu chương</h1><p>Theo dõi hành trình từ lúc đóng ấn đến khi chiếu chỉ hồi đáp.</p></div>
    <div class="institution-chip"><FileClock :size="18" /><span><b>Không xử lý tức thì</b><small>Mọi tấu chương đều có thời gian vận chuyển và xét duyệt.</small></span></div>
  </section>

  <section class="panel memorial-ledger">
    <div class="filter-toolbar">
      <label class="search-field"><Search :size="18" /><input v-model="search" placeholder="Tìm tiêu đề, nội dung hoặc thành..." /></label>
      <select v-model="status" aria-label="Lọc trạng thái">
        <option value="ALL">Tất cả trạng thái</option>
        <option value="CHO_XU_LY">Đang trên đường</option>
        <option value="DA_CHAP_THUAN">Đã chuẩn tấu</option>
        <option value="CAN_BO_SUNG">Cần bổ sung</option>
        <option value="BI_TU_CHOI">Không chuẩn tấu</option>
      </select>
    </div>

    <LoadingState v-if="world.loading" />
    <div v-else-if="filtered.length" class="ledger-list">
      <article v-for="item in filtered" :key="item.id" class="ledger-item">
        <div class="memorial-seal"><ScrollText :size="21" /></div>
        <div class="ledger-content">
          <div class="ledger-title"><div><span>{{ item.thanh?.ten }}</span><h2>{{ item.tieuDe }}</h2></div><StatusPill :value="item.trangThai" /></div>
          <p>{{ item.noiDung }}</p>
          <div v-if="item.phanHoiTrieuDinh" class="court-response"><b>Chiếu đáp</b><p>{{ item.phanHoiTrieuDinh }}</p></div>
          <footer><span>Dâng: {{ formatDate(item.submittedAt) }}</span><span>Dự kiến xét: {{ formatDate(item.duKienXuLy) }}</span><span>Mức độ: {{ item.mucDo.replace('_', ' ').toLowerCase() }}</span></footer>
        </div>
      </article>
    </div>
    <div v-else class="empty-state"><ScrollText :size="36" /><h3>Không có tấu chương phù hợp</h3><p>Thử đổi từ khóa hoặc trạng thái lọc.</p></div>
  </section>
</template>
