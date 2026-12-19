<template>
  <div class="p-4 flex flex-col gap-4 max-w-3xl">
    <section class="card">
      <div class="flex items-center gap-4">
        <div class="tile bg-blue-100 text-blue-600">
          <feather-icon name="type" class="w-6 h-6" />
        </div>
        <div class="flex-1 min-w-0">
          <h2 class="text-lg font-bold text-blue-900 dark:text-gray-25">
            {{ t`Text size` }}
          </h2>
          <p class="text-gray-600 dark:text-gray-400">
            {{
              t`Make all the words in the app bigger or smaller. It changes at once, on every page. Printed bills stay the same.`
            }}
          </p>
        </div>
      </div>

      <!-- One big button per size, each showing its own size -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
        <button
          v-for="(size, idx) in sizes"
          :key="size.key"
          type="button"
          class="
            relative
            flex flex-col
            items-center
            justify-center
            gap-1
            rounded-xl
            border-2
            p-3
            min-h-[6rem]
            transition-colors
          "
          :class="
            current === size.key
              ? 'border-blue-500 bg-blue-50 text-blue-900 dark:bg-gray-800 dark:text-gray-25'
              : 'border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300 hover:border-blue-300'
          "
          :aria-pressed="current === size.key"
          :data-testid="`text-size-${size.key}`"
          @click="choose(size.key)"
        >
          <span
            class="font-bold leading-none"
            :style="{ fontSize: `${18 + idx * 5}px` }"
            >அ A</span
          >
          <span class="font-semibold">{{ labels[size.key] }}</span>
          <feather-icon
            v-if="current === size.key"
            name="check-circle"
            class="absolute top-2 end-2 w-5 h-5 text-blue-600"
          />
        </button>
      </div>

      <!-- Live sample: the whole app, this page too, is already at the new size -->
      <div
        class="
          mt-4
          rounded-lg
          border border-dashed border-gray-300
          dark:border-gray-700
          p-3
        "
      >
        <p class="text-xs font-semibold text-gray-500 mb-1">
          {{ t`How it looks` }}
        </p>
        <p class="text-base text-gray-900 dark:text-gray-25">
          {{ t`Sales Invoice` }} · ₹ 1,250.00 · {{ t`Paid` }}
        </p>
        <p class="text-sm text-gray-600 dark:text-gray-400">
          {{ t`You can also change this from the bottom of the left menu.` }}
        </p>
      </div>
    </section>
  </div>
</template>
<script lang="ts">
import {
  getTextSizeLabels,
  setTextSize,
  textSizeRef,
} from 'src/utils/textSize';
import { TEXT_SIZES, TextSizeKey } from 'utils/textSize';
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
    choose(key: TextSizeKey) {
      setTextSize(key);
    },
  },
});
</script>
<style scoped>
.card {
  @apply bg-white dark:bg-gray-875 rounded-xl border border-blue-200 dark:border-gray-800 shadow-sm p-4;
}
.tile {
  @apply w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0;
}
</style>
