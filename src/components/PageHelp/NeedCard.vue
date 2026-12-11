<template>
  <div
    class="rounded-md border p-3 flex flex-col gap-2"
    :class="
      done
        ? 'border-green-200 bg-green-50 dark:border-green-900 dark:bg-gray-875'
        : 'border-orange-200 bg-orange-50 dark:border-orange-900 dark:bg-gray-875'
    "
  >
    <div class="flex items-center gap-2">
      <feather-icon
        :name="done ? 'check-circle' : 'alert-circle'"
        class="w-5 h-5 flex-shrink-0"
        :class="done ? 'text-green-600' : 'text-orange-500'"
      />
      <p class="font-semibold text-gray-900 dark:text-gray-100">
        {{ need.label }}
      </p>
      <span
        class="ms-auto text-xs font-semibold px-2 py-0.5 rounded-full"
        :class="
          done ? 'bg-green-200 text-green-800' : 'bg-orange-200 text-orange-800'
        "
      >
        {{ done ? t`Ready` : t`Not added yet` }}
      </span>
    </div>

    <p class="text-sm text-gray-700 dark:text-gray-300">{{ need.why }}</p>

    <!-- Menu path -->
    <div
      v-if="need.menuPath.length"
      class="flex items-center flex-wrap gap-1 text-sm"
    >
      <span class="text-gray-600 dark:text-gray-400">{{
        t`Find it in the left menu:`
      }}</span>
      <template v-for="(p, i) in need.menuPath" :key="i">
        <feather-icon
          v-if="i > 0"
          name="chevron-right"
          class="w-3 h-3 text-gray-500 rtl-rotate-180"
        />
        <span
          class="
            px-2
            py-0.5
            rounded
            bg-white
            border
            dark:bg-gray-850 dark:border-gray-700
            font-medium
          "
          >{{ p }}</span
        >
      </template>
    </div>

    <div class="flex gap-2">
      <Button
        v-if="!done"
        type="primary"
        :icon="true"
        class="gap-1"
        @click="add"
      >
        <feather-icon name="plus" class="w-4 h-4" />
        {{ t`Add ${need.label} now` }}
      </Button>
      <Button :icon="true" class="gap-1" @click="openList">
        <feather-icon name="list" class="w-4 h-4" />
        {{ t`Open list` }}
      </Button>
    </div>
  </div>
</template>
<script lang="ts">
import Button from 'src/components/Button.vue';
import { HelpNeed } from 'src/utils/pageHelp';
import { routeTo } from 'src/utils/ui';
import { defineComponent, PropType } from 'vue';

export default defineComponent({
  components: { Button },
  props: {
    need: { type: Object as PropType<HelpNeed>, required: true },
    done: { type: Boolean, default: false },
  },
  emits: ['go'],
  methods: {
    async add() {
      this.$emit('go');
      await this.need.create();
    },
    async openList() {
      this.$emit('go');
      await routeTo(this.need.listRoute);
    },
  },
});
</script>
