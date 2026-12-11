<template>
  <button
    class="
      rounded-lg
      flex
      justify-center
      items-center
      text-sm
      font-medium
      whitespace-nowrap
      transition-colors
    "
    :disabled="disabled"
    :class="_class"
    :aria-label="($attrs['aria-label'] as string) ?? ($attrs.title as string)"
    v-bind="$attrs"
  >
    <slot></slot>
  </button>
</template>
<script lang="ts">
import { defineComponent } from 'vue';

export default defineComponent({
  name: 'Button',
  props: {
    type: {
      type: String,
      default: 'secondary',
    },
    icon: {
      type: Boolean,
      default: false,
    },
    disabled: {
      type: Boolean,
      default: false,
    },
    padding: {
      type: Boolean,
      default: true,
    },
    background: {
      type: Boolean,
      default: true,
    },
  },
  computed: {
    hasCustomBg(): boolean {
      // A caller that passes its own bg-* colour keeps it
      const cls = this.$attrs.class;
      return typeof cls === 'string' && /(^|\s)bg-/.test(cls);
    },
    _class() {
      return {
        'opacity-50 cursor-not-allowed pointer-events-none': this.disabled,
        'text-white dark:text-black': this.type === 'primary',
        'bg-blue-600 hover:bg-blue-700 shadow-sm dark:bg-gray-300 dark:font-semibold':
          this.type === 'primary' && this.background && !this.hasCustomBg,
        'text-blue-900 dark:text-gray-200': this.type !== 'primary',
        'bg-white hover:bg-blue-50 border border-blue-200 dark:bg-gray-900 dark:border-gray-800':
          this.type !== 'primary' && this.background && !this.hasCustomBg,
        'h-8': this.background,
        'px-3': this.padding && this.icon,
        'px-6': this.padding && !this.icon,
      };
    },
  },
});
</script>
<style scoped>
button:focus {
  filter: brightness(0.95);
}
</style>
