<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center"
    style="background: linear-gradient(160deg, #ecf0fb 0%, #c3cfef 100%)"
    role="dialog"
    aria-modal="true"
    :aria-label="t`Enter your PIN`"
  >
    <div
      class="
        bg-white
        rounded-2xl
        shadow-xl
        border border-blue-200
        px-10
        py-8
        flex flex-col
        items-center
        gap-5
        w-96
      "
    >
      <AppLogo :size="56" />
      <div class="text-center">
        <p v-if="shopName" class="text-lg font-bold text-blue-900">
          {{ shopName }}
        </p>
        <p class="text-gray-600">{{ t`Enter your PIN to continue` }}</p>
      </div>

      <!-- Dots -->
      <div class="flex gap-3" :class="{ shake: shaking }" aria-live="polite">
        <span
          v-for="i in length"
          :key="i"
          class="w-4 h-4 rounded-full border-2 border-blue-500"
          :class="i <= pin.length ? 'bg-blue-500' : 'bg-white'"
        />
      </div>

      <p
        class="h-5 text-sm font-semibold"
        :class="waitSeconds ? 'text-orange-600' : 'text-red-600'"
        role="alert"
      >
        {{
          waitSeconds
            ? t`Too many wrong tries. Wait ${waitSeconds} seconds.`
            : message
        }}
      </p>

      <!-- Forgot PIN: recovery code or Touch ID -->
      <div v-if="forgot" class="w-full flex flex-col gap-3">
        <Button
          v-if="canUseTouchId"
          type="primary"
          class="h-11 w-full"
          @click="useTouchId"
        >
          {{ t`Use Touch ID` }}
        </Button>
        <label class="flex flex-col gap-1">
          <span class="font-semibold text-gray-700">
            {{ t`Recovery code` }}
          </span>
          <input
            ref="codeInput"
            v-model="code"
            class="
              h-11
              px-3
              rounded-lg
              border border-gray-300
              text-lg
              tracking-widest
              text-center
              focus:border-blue-500 focus:outline-none
            "
            inputmode="numeric"
            placeholder="1234-5678-9012"
            @keydown.stop
            @keydown.enter="useCode"
          />
        </label>
        <Button type="primary" class="h-11 w-full" @click="useCode">
          {{ t`Open with the code` }}
        </Button>
        <p class="text-sm text-gray-600 text-center">
          {{
            t`No code? Ask the person who set up Kadai360 on this computer. Your shop data is safe.`
          }}
        </p>
        <button
          class="text-blue-600 font-semibold hover:underline"
          @click="forgot = false"
        >
          {{ t`Back to PIN` }}
        </button>
      </div>

      <!-- Keypad -->
      <div v-else class="grid grid-cols-3 gap-3">
        <button
          v-for="key in keys"
          :key="key"
          class="key"
          :class="{ invisible: key === '' }"
          :disabled="busy || waitSeconds > 0 || key === ''"
          :aria-label="key === '⌫' ? t`Delete last number` : key"
          @click="press(key)"
        >
          <feather-icon v-if="key === '⌫'" name="delete" class="w-6 h-6" />
          <template v-else>{{ key }}</template>
        </button>
      </div>

      <button
        v-if="!forgot"
        class="text-blue-600 font-semibold hover:underline"
        @click="openForgot"
      >
        {{ t`Forgot PIN?` }}
      </button>
    </div>
  </div>
</template>
<script lang="ts">
import { t } from 'fyo';
import { defineComponent } from 'vue';
import AppLogo from './AppLogo.vue';
import Button from './Button.vue';
import { showToast } from 'src/utils/interactive';
import FeatherIcon from './FeatherIcon.vue';

export default defineComponent({
  name: 'PinLockScreen',
  components: { AppLogo, Button, FeatherIcon },
  props: {
    shopName: { type: String, default: '' },
    length: { type: Number, default: 4 },
  },
  emits: ['unlocked'],
  data() {
    return {
      pin: '',
      message: '',
      busy: false,
      shaking: false,
      waitSeconds: 0,
      forgot: false,
      code: '',
      canUseTouchId: false,
      timer: 0 as number,
      keys: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'],
    };
  },
  mounted() {
    // Capture keys before the app's shortcuts can see them.
    window.addEventListener('keydown', this.onKey, true);
  },
  unmounted() {
    window.removeEventListener('keydown', this.onKey, true);
    window.clearInterval(this.timer);
  },
  methods: {
    async openForgot() {
      this.forgot = true;
      this.message = '';
      this.code = '';
      this.canUseTouchId = (await ipc.getPinSettings()).canUseTouchId;
      await this.$nextTick();
      (this.$refs.codeInput as HTMLInputElement | undefined)?.focus();
    },
    async useTouchId() {
      const { ok } = await ipc.resetPinWithTouchId();
      if (ok) {
        this.afterReset();
      }
    },
    async useCode() {
      if (this.busy || this.waitSeconds > 0) {
        return;
      }

      this.busy = true;
      const { ok, waitSeconds } = await ipc.resetPinWithCode(this.code);
      this.busy = false;
      if (ok) {
        this.afterReset();
        return;
      }

      this.code = '';
      if (waitSeconds) {
        this.startWait(waitSeconds);
      } else {
        this.message = t`That code is not right. Please check and try again.`;
      }
    },
    afterReset() {
      showToast({
        type: 'success',
        message: t`PIN removed. Set a new PIN in Settings → Security.`,
        duration: 'long',
      });
      this.$emit('unlocked');
    },
    onKey(e: KeyboardEvent) {
      if (this.forgot) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      if (/^\d$/.test(e.key)) {
        this.press(e.key);
      } else if (e.key === 'Backspace') {
        this.press('⌫');
      }
    },
    press(key: string) {
      if (this.busy || this.waitSeconds > 0) {
        return;
      }

      this.message = '';
      if (key === '⌫') {
        this.pin = this.pin.slice(0, -1);
        return;
      }

      if (this.pin.length >= this.length) {
        return;
      }

      this.pin += key;
      if (this.pin.length === this.length) {
        this.check().catch(() => undefined);
      }
    },
    async check() {
      this.busy = true;
      const { ok, waitSeconds } = await ipc.checkPin(this.pin);
      this.busy = false;

      if (ok) {
        this.$emit('unlocked');
        return;
      }

      this.pin = '';
      this.shaking = true;
      window.setTimeout(() => (this.shaking = false), 400);

      if (waitSeconds) {
        this.startWait(waitSeconds);
      } else {
        this.message = t`Wrong PIN. Please try again.`;
      }
    },
    startWait(seconds: number) {
      this.waitSeconds = seconds;
      window.clearInterval(this.timer);
      this.timer = window.setInterval(() => {
        this.waitSeconds -= 1;
        if (this.waitSeconds <= 0) {
          this.waitSeconds = 0;
          window.clearInterval(this.timer);
        }
      }, 1000);
    },
  },
});
</script>
<style scoped>
.key {
  @apply w-20 h-16 rounded-xl bg-blue-50 hover:bg-blue-100 text-2xl font-bold text-blue-900 flex items-center justify-center transition-colors;
}
.key:disabled {
  @apply opacity-50;
}
.shake {
  animation: shake 0.35s;
}
@keyframes shake {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-8px);
  }
  75% {
    transform: translateX(8px);
  }
}
</style>
