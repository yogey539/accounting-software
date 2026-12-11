<template>
  <div
    v-if="missing.length"
    class="
      mx-4
      mb-3
      p-3
      rounded-md
      border border-orange-300
      bg-orange-50
      dark:bg-gray-875 dark:border-orange-900
      flex flex-col
      gap-2
      window-no-drag
    "
    data-testid="setup-needed-banner"
  >
    <div class="flex items-center gap-2">
      <feather-icon name="alert-triangle" class="w-5 h-5 text-orange-500" />
      <p class="font-semibold text-gray-900 dark:text-gray-100">
        {{ t`Before you use this page, please set up these first:` }}
      </p>
      <button
        class="ms-auto text-gray-500 hover:text-gray-800"
        :title="t`Hide`"
        @click="hidden = true"
      >
        <feather-icon name="x" class="w-4 h-4" />
      </button>
    </div>
    <div
      v-for="(need, i) in missing"
      :key="need.key"
      class="flex flex-wrap items-center gap-2 text-sm"
    >
      <span class="font-semibold text-gray-800 dark:text-gray-200"
        >{{ t`Step ${i + 1}:` }} {{ need.label }}</span
      >
      <span class="text-gray-600 dark:text-gray-400">{{ need.why }}</span>
      <span
        v-if="need.menuPath.length"
        class="text-gray-600 dark:text-gray-400 flex items-center gap-1"
      >
        ({{ t`Menu` }}:
        <template v-for="(p, j) in need.menuPath" :key="j">
          <feather-icon
            v-if="j > 0"
            name="chevron-right"
            class="w-3 h-3 rtl-rotate-180"
          />
          <b>{{ p }}</b>
        </template>
        )
      </span>
      <Button type="primary" :icon="true" class="gap-1" @click="need.create()">
        <feather-icon name="plus" class="w-4 h-4" />
        {{ t`Add ${need.label} now` }}
      </Button>
    </div>
  </div>
</template>
<script lang="ts">
import Button from 'src/components/Button.vue';
import { getMissingNeeds, HelpNeed } from 'src/utils/pageHelp';
import { defineComponent } from 'vue';

export default defineComponent({
  components: { Button },
  data() {
    return { found: [] as HelpNeed[], hidden: false };
  },
  computed: {
    missing(): HelpNeed[] {
      return this.hidden ? [] : this.found;
    },
  },
  watch: {
    '$route.fullPath'() {
      this.hidden = false;
      void this.refresh();
    },
  },
  mounted() {
    void this.refresh();
  },
  activated() {
    void this.refresh();
  },
  methods: {
    async refresh() {
      const path = this.$route.path;
      if (!path.startsWith('/list/') && !path.startsWith('/edit/')) {
        this.found = [];
        return;
      }
      this.found = await getMissingNeeds(this.$route);
    },
  },
});
</script>
