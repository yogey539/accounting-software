<template>
  <div
    class="
      flex
      bg-gray-50
      dark:bg-gray-875
      overflow-x-auto
      custom-scroll custom-scroll-thumb1
    "
  >
    <div class="flex flex-1 flex-col min-h-0 min-w-0">
      <!-- Page Header (Title, Buttons, etc) -->
      <PageHeader
        v-if="showHeader"
        :title="title"
        :border="false"
        :searchborder="searchborder"
      >
        <template #left>
          <slot name="header-left" />
        </template>
        <slot name="header" />
      </PageHeader>

      <!-- Common Form -->
      <div
        class="
          flex flex-col
          self-center
          flex-1
          min-h-0
          overflow-auto
          bg-white
          dark:bg-gray-890
        "
        :class="
          useFullWidth
            ? 'w-full border-t border-blue-200 dark:border-gray-800'
            : 'w-form border border-blue-200 dark:border-gray-800 rounded-2xl shadow-md my-4 mx-4'
        "
      >
        <slot name="body" />
      </div>
    </div>

    <!-- Invoice Quick Edit -->
    <slot name="quickedit" />
  </div>
</template>
<script lang="ts">
import { defineComponent } from 'vue';
import PageHeader from './PageHeader.vue';

export default defineComponent({
  components: { PageHeader },
  props: {
    title: { type: String, default: '' },
    useFullWidth: { type: Boolean, default: false },
    showHeader: { type: Boolean, default: true },
    searchborder: { type: Boolean, default: true },
  },
});
</script>
