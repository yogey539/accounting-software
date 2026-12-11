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
    data-testid="language-switch"
    :title="t`Change language`"
  >
    <feather-icon name="globe" class="w-4 h-4 flex-shrink-0" />
    <span>{{ languageNativeNames[current] ?? current }}</span>
    <feather-icon name="chevron-down" class="w-3 h-3" />
    <!-- Native select on top, invisible, so the OS picker opens -->
    <select
      class="absolute inset-0 opacity-0 cursor-pointer"
      :value="current"
      @change="change(($event.target as HTMLSelectElement).value)"
    >
      <option v-for="lang in languages" :key="lang" :value="lang">
        {{ languageNativeNames[lang] ?? lang }}
      </option>
    </select>
  </label>
</template>
<script lang="ts">
import { DEFAULT_LANGUAGE } from 'fyo/utils/consts';
import { fyo } from 'src/initFyo';
import {
  languageCodeMap,
  languageNativeNames,
  setLanguageMap,
} from 'src/utils/language';
import { defineComponent } from 'vue';

export default defineComponent({
  data() {
    return { languageNativeNames };
  },
  computed: {
    languages(): string[] {
      return Object.keys(languageCodeMap);
    },
    current(): string {
      const value = fyo.config.get('language');
      if (typeof value === 'string' && languageCodeMap[value]) {
        return value;
      }
      return DEFAULT_LANGUAGE;
    },
  },
  methods: {
    async change(lang: string) {
      if (lang === this.current) {
        return;
      }
      await setLanguageMap(lang);
    },
  },
});
</script>
