<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-6 overflow-auto"
    style="background: linear-gradient(160deg, #ecf0fb 0%, #c3cfef 100%)"
    role="dialog"
    aria-modal="true"
    :aria-label="t`Activate Kadai360`"
  >
    <div
      class="
        bg-white
        rounded-2xl
        shadow-xl
        border border-blue-200
        w-form
        max-w-full
        flex flex-col
      "
    >
      <div class="px-8 pt-8 pb-6 flex flex-col items-center text-center gap-3">
        <AppLogo :size="52" />
        <h1 class="text-xl font-bold text-blue-900">{{ heading }}</h1>
        <p class="text-gray-600">{{ explanation }}</p>
      </div>

      <div class="px-8 pb-6 flex flex-col gap-4">
        <!-- Device ID -->
        <div
          class="
            rounded-xl
            bg-blue-50
            border border-blue-200
            px-4
            py-3
            flex
            items-center
            gap-3
          "
        >
          <div class="flex-1">
            <p class="text-sm text-gray-600">{{ t`Your Device ID` }}</p>
            <p class="text-xl font-bold tracking-widest text-blue-900">
              {{ state.deviceId }}
            </p>
          </div>
          <Button class="h-9 px-3" @click="copyDeviceId">
            <feather-icon
              :name="copied ? 'check' : 'copy'"
              class="w-4 h-4 me-1"
            />
            {{ copied ? t`Copied` : t`Copy` }}
          </Button>
        </div>
        <p class="text-sm text-gray-600 -mt-2">
          {{
            t`Send this Device ID to Kadai360 support to get your activation key.`
          }}
        </p>

        <!-- Key -->
        <label class="flex flex-col gap-1">
          <span class="font-semibold text-gray-800">
            {{ t`Activation key` }}
          </span>
          <textarea
            v-model="key"
            rows="3"
            class="
              px-3
              py-2
              rounded-lg
              border border-gray-300
              font-mono
              text-sm
              break-all
              focus:border-blue-500 focus:outline-none
            "
            placeholder="K360-..."
            spellcheck="false"
          />
        </label>
        <p v-if="error" class="text-red-600 font-semibold" role="alert">
          {{ error }}
        </p>
        <Button
          type="primary"
          class="h-11 w-full"
          :disabled="busy || !key.trim()"
          @click="submit"
        >
          {{ t`Activate` }}
        </Button>
      </div>

      <div
        class="
          border-t border-blue-100
          px-8
          py-4
          flex
          items-center
          justify-between
          gap-3
          text-sm
        "
      >
        <span class="text-gray-600">{{ t`Need a key?` }}</span>
        <div class="flex gap-2">
          <Button class="h-9 px-3" @click="open(support.phoneLink)">
            <feather-icon name="phone" class="w-4 h-4 me-1" />
            {{ t`Call` }}
          </Button>
          <Button class="h-9 px-3" @click="open(whatsappLink)">
            <feather-icon name="message-circle" class="w-4 h-4 me-1" />
            {{ t`WhatsApp` }}
          </Button>
        </div>
      </div>
    </div>
  </div>
</template>
<script lang="ts">
import { t } from 'fyo';
import type { ActivationState } from 'main/activation';
import { support } from 'src/utils/support';
import { defineComponent, PropType } from 'vue';
import AppLogo from './AppLogo.vue';
import Button from './Button.vue';
import FeatherIcon from './FeatherIcon.vue';

/** Full-screen activation: shown when there is no valid, unexpired key. */
export default defineComponent({
  name: 'ActivationScreen',
  components: { AppLogo, Button, FeatherIcon },
  props: {
    initial: { type: Object as PropType<ActivationState>, required: true },
  },
  emits: ['activated'],
  data() {
    return {
      state: this.initial,
      key: '',
      error: '',
      busy: false,
      copied: false,
      support,
    };
  },
  computed: {
    heading(): string {
      if (this.state.status === 'expired') {
        return t`Your Kadai360 plan has ended`;
      }

      return t`Activate Kadai360`;
    },
    explanation(): string {
      if (this.state.status === 'expired') {
        return t`It ended on ${this.state.expiresOn}. Your shop data is safe. Enter a new activation key to continue.`;
      }

      if (this.state.status === 'wrong-device') {
        return t`This activation key is for another computer. Please ask for a key for this computer.`;
      }

      return t`Enter your activation key to start using Kadai360.`;
    },
    whatsappLink(): string {
      const text = encodeURIComponent(
        `Kadai360 activation key request. Device ID: ${this.state.deviceId}`
      );
      return `${support.whatsappLink}?text=${text}`;
    },
  },
  methods: {
    open(link: string) {
      ipc.openExternalUrl(link);
    },
    async copyDeviceId() {
      await navigator.clipboard.writeText(this.state.deviceId);
      this.copied = true;
      window.setTimeout(() => (this.copied = false), 2000);
    },
    async submit() {
      this.busy = true;
      this.error = '';
      const result = await ipc.activate(this.key);
      this.busy = false;

      if (result.status === 'active') {
        this.$emit('activated', result);
        return;
      }

      const messages: Record<string, string> = {
        invalid: t`This activation key is not right. Please check it and try again.`,
        expired: t`This activation key has already ended (${result.expiresOn}). Please ask for a new one.`,
        'wrong-device': t`This activation key is for another computer. Please ask for a key for this computer.`,
        missing: t`Please paste your activation key.`,
      };
      this.error = messages[result.status] ?? messages.invalid;
    },
  },
});
</script>
