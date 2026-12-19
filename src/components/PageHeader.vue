<template>
  <div class="flex-shrink-0 flex flex-col">
    <div
      class="
        px-4
        flex
        justify-between
        items-center
        min-h-row-largest
        flex-shrink-0
        bg-blue-100
        dark:bg-gray-875
      "
      :class="[
        border ? 'border-b border-blue-200 dark:border-gray-800' : '',
        platform !== 'Windows' ? 'window-drag' : '',
      ]"
    >
      <Transition name="spacer" class="border-none">
        <div
          v-if="
            !showSidebar && platform === 'Mac' && languageDirection !== 'rtl'
          "
          class="h-full"
          :class="spacerClass"
        />
      </Transition>

      <div
        class="flex items-center window-no-drag gap-4 me-auto min-w-0"
        :class="
          platform === 'Mac' && languageDirection === 'rtl' ? 'me-18' : ''
        "
      >
        <!-- Nav Group -->
        <PageHeaderNavGroup />
        <h1
          v-if="title"
          class="
            text-xl
            font-bold
            tracking-tight
            text-blue-900
            select-none
            whitespace-nowrap
            truncate
            dark:text-white
          "
        >
          {{ title }}
        </h1>

        <!-- Left Slot -->
        <div class="flex items-center window-no-drag gap-4 min-w-0">
          <slot name="left" />
        </div>
      </div>

      <!-- Right (regular) Slot. Wraps to a second row when there is no
           room (big text size), so no button is cut off. -->
      <div
        class="
          flex flex-wrap
          justify-end
          items-stretch
          content-center
          window-no-drag
          gap-2
          ms-4
          py-2
          min-w-0
        "
        :class="
          platform === 'Mac' && languageDirection === 'rtl' ? 'me-18' : ''
        "
      >
        <slot />
        <PageHelpButton />
      </div>
    </div>
    <SetupNeededBanner />
  </div>
</template>
<script lang="ts">
import { languageDirectionKey } from 'src/utils/injectionKeys';
import { showSidebar } from 'src/utils/refs';
import { defineComponent, inject, Transition } from 'vue';
import PageHeaderNavGroup from './PageHeaderNavGroup.vue';
import PageHelpButton from './PageHelp/PageHelpButton.vue';
import SetupNeededBanner from './PageHelp/SetupNeededBanner.vue';

export default defineComponent({
  components: {
    Transition,
    PageHeaderNavGroup,
    PageHelpButton,
    SetupNeededBanner,
  },
  props: {
    title: { type: String, default: '' },
    border: { type: Boolean, default: true },
    searchborder: { type: Boolean, default: true },
  },
  setup() {
    return { showSidebar, languageDirection: inject(languageDirectionKey) };
  },
  computed: {
    showBorder() {
      return !!this.$slots.default && this.searchborder;
    },
    spacerClass() {
      if (this.showSidebar) {
        return '';
      }

      if (this.border) {
        return 'w-tl me-4 border-e';
      }

      return 'w-tl me-4';
    },
  },
});
</script>
<style scoped>
.w-tl {
  width: var(--w-trafficlights);
}

.spacer-enter-from,
.spacer-leave-to {
  opacity: 0;
  width: 0px;
  margin-right: 0px;
  border-right-width: 0px;
}

.spacer-enter-to,
.spacer-leave-from {
  opacity: 1;
  width: var(--w-trafficlights);
  margin-right: 1rem;
  border-right-width: 1px;
}

.spacer-enter-active,
.spacer-leave-active {
  transition: all 150ms ease-out;
}
</style>
