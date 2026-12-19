<template>
  <label
    class="
      relative
      flex
      items-center
      gap-1
      window-no-drag
      text-sm text-gray-600
      dark:text-gray-500
      hover:text-gray-800
      dark:hover:text-gray-400
      cursor-pointer
    "
    data-testid="text-size-switch"
    :title="t`Text size`"
  >
    <feather-icon name="type" class="w-4 h-4 flex-shrink-0" />
    <span class="truncate">{{ t`Letters` }}: {{ labels[current] }}</span>
    <feather-icon name="chevron-down" class="w-3 h-3" />
    <!-- Native select on top, invisible, so the OS picker opens -->
    <select
      class="absolute inset-0 opacity-0 cursor-pointer"
      :value="current"
      :aria-label="t`Text size`"
      @change="change(($event.target as HTMLSelectElement).value)"
    >
      <option v-for="size in sizes" :key="size.key" :value="size.key">
        {{ labels[size.key] }}
      </option>
    </select>
  </label>
</template>
<script lang="ts">
import {
  getTextSizeLabels,
  setTextSize,
  textSizeRef,
} from 'src/utils/textSize';
import { isTextSizeKey, TEXT_SIZES } from 'utils/textSize';
import { defineComponent } from 'vue';

export default defineComponent({
  data() {
    return { sizes: TEXT_SIZES };
  },
  computed: {
    current() {
      return textSizeRef.value;
    },
    labels() {
      return getTextSizeLabels();
    },
  },
  methods: {
    change(value: string) {
      if (isTextSizeKey(value)) {
        setTextSize(value);
      }
    },
  },
});
</script>
