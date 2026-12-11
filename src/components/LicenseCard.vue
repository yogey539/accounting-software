<template>
  <section
    class="
      rounded-xl
      border border-blue-200
      dark:border-gray-800
      bg-white
      dark:bg-gray-875
      p-4
      flex flex-col
      gap-3
    "
  >
    <div class="flex items-center gap-3">
      <div
        class="w-12 h-12 rounded-xl flex items-center justify-center"
        :class="
          state?.remind
            ? 'bg-yellow-100 text-yellow-700'
            : 'bg-green-100 text-green-600'
        "
      >
        <feather-icon name="key" class="w-6 h-6" />
      </div>
      <div class="flex-1">
        <h2 class="text-lg font-bold text-blue-900 dark:text-gray-25">
          {{ t`Activation` }}
        </h2>
        <p v-if="state" class="text-gray-700 dark:text-gray-300">
          {{ state.name }} ·
          {{ t`Valid until ${state.expiresOn}` }}
          <span
            class="font-semibold"
            :class="state.remind ? 'text-yellow-700' : 'text-green-700'"
          >
            ({{ t`${state.daysLeft} days left` }})
          </span>
        </p>
        <p v-if="state" class="text-sm text-gray-600">
          {{ t`Device ID` }}: {{ state.deviceId }}
        </p>
      </div>
      <Button v-if="!renewing" class="h-10 px-4" @click="renewing = true">
        {{ t`Enter a new key` }}
      </Button>
    </div>

    <div v-if="renewing" class="flex flex-col gap-2">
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
          bg-white
          dark:bg-gray-890
          focus:border-blue-500 focus:outline-none
        "
        placeholder="K360-..."
        spellcheck="false"
      />
      <p v-if="error" class="text-red-600 font-semibold" role="alert">
        {{ error }}
      </p>
      <div class="flex justify-end gap-2">
        <Button class="h-10 px-4" @click="renewing = false">
          {{ t`Cancel` }}
        </Button>
        <Button
          type="primary"
          class="h-10 px-4"
          :disabled="!key.trim()"
          @click="submit"
        >
          {{ t`Activate` }}
        </Button>
      </div>
    </div>
  </section>
</template>
<script lang="ts">
import { t } from 'fyo';
import type { ActivationState } from 'main/activation';
import { showToast } from 'src/utils/interactive';
import { defineComponent } from 'vue';
import Button from './Button.vue';
import FeatherIcon from './FeatherIcon.vue';

/** Shows the activation status and lets the owner enter a renewal key. */
export default defineComponent({
  name: 'LicenseCard',
  components: { Button, FeatherIcon },
  data() {
    return {
      state: null as ActivationState | null,
      renewing: false,
      key: '',
      error: '',
    };
  },
  async mounted() {
    this.state = await ipc.getActivation();
  },
  methods: {
    async submit() {
      this.error = '';
      const result = await ipc.activate(this.key);
      if (result.status !== 'active') {
        this.error =
          result.status === 'wrong-device'
            ? t`This activation key is for another computer. Please ask for a key for this computer.`
            : result.status === 'expired'
            ? t`This activation key has already ended (${result.expiresOn}). Please ask for a new one.`
            : t`This activation key is not right. Please check it and try again.`;
        return;
      }

      this.state = result;
      this.renewing = false;
      this.key = '';
      showToast({
        type: 'success',
        message: t`Kadai360 is activated until ${result.expiresOn}`,
      });
    },
  },
});
</script>
