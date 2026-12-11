<template>
  <div class="flex flex-col gap-4">
    <div class="flex items-center gap-3">
      <div
        class="
          w-12
          h-12
          rounded-xl
          bg-blue-100
          text-blue-600
          flex
          items-center
          justify-center
          flex-shrink-0
        "
      >
        <feather-icon name="life-buoy" class="w-6 h-6" />
      </div>
      <div>
        <h2 class="text-lg font-bold text-blue-900 dark:text-gray-25">
          {{ t`Help Center` }}
        </h2>
        <p class="text-gray-600 dark:text-gray-400">
          {{
            t`Need help with Kadai360? Call, send a WhatsApp message or email us.`
          }}
        </p>
      </div>
    </div>

    <div
      class="
        rounded-xl
        border border-blue-200
        dark:border-gray-800
        divide-y divide-blue-100
        dark:divide-gray-800
      "
    >
      <div class="px-4 py-3">
        <p class="text-sm text-gray-600">{{ t`Support contact` }}</p>
        <p class="font-bold text-gray-900 dark:text-gray-25">
          {{ support.name }}
        </p>
      </div>
      <button class="row" @click="open(support.phoneLink)">
        <feather-icon name="phone" class="w-5 h-5 text-green-600" />
        <span class="flex-1 text-start">
          <span class="block text-sm text-gray-600">{{ t`Call` }}</span>
          <span class="font-semibold">{{ support.phone }}</span>
        </span>
        <feather-icon name="chevron-right" class="w-4 h-4 text-gray-500" />
      </button>
      <button class="row" @click="open(support.whatsappLink)">
        <feather-icon name="message-circle" class="w-5 h-5 text-green-600" />
        <span class="flex-1 text-start">
          <span class="block text-sm text-gray-600">{{ t`WhatsApp` }}</span>
          <span class="font-semibold">{{ support.phone }}</span>
        </span>
        <feather-icon name="chevron-right" class="w-4 h-4 text-gray-500" />
      </button>
      <button class="row" @click="open(`mailto:${support.email}`)">
        <feather-icon name="mail" class="w-5 h-5 text-blue-600" />
        <span class="flex-1 text-start">
          <span class="block text-sm text-gray-600">{{ t`Email` }}</span>
          <span class="font-semibold">{{ support.email }}</span>
        </span>
        <feather-icon name="chevron-right" class="w-4 h-4 text-gray-500" />
      </button>
    </div>
  </div>
</template>
<script lang="ts">
import { support } from 'src/utils/support';
import { defineComponent } from 'vue';
import FeatherIcon from './FeatherIcon.vue';

/** Support contact card: call, WhatsApp and email. */
export default defineComponent({
  name: 'HelpCenter',
  components: { FeatherIcon },
  data() {
    return { support };
  },
  methods: {
    open(link: string) {
      ipc.openExternalUrl(link);
    },
  },
});
</script>
<style scoped>
.row {
  @apply w-full flex items-center gap-3 px-4 py-3 text-gray-900 dark:text-gray-25 hover:bg-blue-50 dark:hover:bg-gray-890 transition-colors;
}
</style>
