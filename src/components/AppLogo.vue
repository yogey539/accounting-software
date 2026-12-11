<template>
  <div class="flex items-center select-none" data-testid="app-logo">
    <img
      src="../assets/img/kadai360-mark.png"
      alt="Kadai360"
      :style="{ height: size + 'px', width: 'auto' }"
      class="flex-shrink-0"
    />
  </div>
</template>
<script lang="ts">
import { defineComponent } from 'vue';

export default defineComponent({
  name: 'AppLogo',
  props: {
    // Height of the logo in pixels
    size: { type: Number, default: 32 },
  },
});
</script>
