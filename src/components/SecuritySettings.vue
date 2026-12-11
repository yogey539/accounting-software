<template>
  <div class="p-4 flex flex-col gap-4">

      <!-- PIN lock -->
      <section class="card">
        <div class="flex items-center gap-4">
          <div
            class="tile"
            :class="
              pin.enabled
                ? 'bg-green-100 text-green-600'
                : 'bg-gray-100 text-gray-600'
            "
          >
            <feather-icon name="grid" class="w-6 h-6" />
          </div>
          <div class="flex-1 min-w-0">
            <h2 class="text-lg font-bold text-blue-900 dark:text-gray-25">
              {{ t`PIN lock` }}
            </h2>
            <p class="text-gray-600 dark:text-gray-400">
              {{
                t`Ask for a 4 to 6 digit PIN when the app opens, when the computer wakes from sleep, and after some minutes without use.`
              }}
            </p>
            <div
              v-if="pin.enabled"
              class="flex items-center gap-2 mt-2 text-sm text-gray-700"
            >
              <span>{{ t`Lock after` }}</span>
              <select
                class="
                  h-8
                  px-2
                  rounded-lg
                  border border-gray-300
                  bg-white
                  dark:bg-gray-890
                "
                :value="pin.minutes"
                :aria-label="t`Lock after`"
                @change="changeMinutes"
              >
                <option v-for="m in minuteOptions" :key="m" :value="m">
                  {{ t`${m} minutes` }}
                </option>
              </select>
              <span>{{ t`without use` }}</span>
            </div>
            <p v-else class="text-sm mt-1 font-semibold text-gray-600">
              {{ t`No PIN set` }}
            </p>
          </div>
          <div class="flex gap-2 flex-shrink-0">
            <template v-if="pin.enabled">
              <Button class="h-10 px-4" @click="openPin('remove')">
                {{ t`Remove PIN` }}
              </Button>
              <Button class="h-10 px-4" @click="openPin('change')">
                {{ t`Change PIN` }}
              </Button>
            </template>
            <Button
              v-else
              type="primary"
              class="h-10 px-4"
              @click="openPin('set')"
            >
              {{ t`Set a PIN` }}
            </Button>
          </div>
        </div>
      </section>

    <Modal :open-modal="pinForm.open" @closemodal="pinForm.open = false">
      <div class="w-form p-6 flex flex-col gap-4" @keydown.enter="submitPin">
        <h2 class="text-xl font-bold text-blue-900 dark:text-gray-25">
          {{
            pinForm.mode === 'set'
              ? t`Set a PIN`
              : pinForm.mode === 'change'
              ? t`Change PIN`
              : t`Remove PIN`
          }}
        </h2>
        <label v-if="pinForm.mode !== 'set'" class="flex flex-col gap-1">
          <span class="font-semibold">{{ t`Current PIN` }}</span>
          <input
            v-model="pinForm.current"
            class="pin-input"
            type="password"
            inputmode="numeric"
            maxlength="6"
          />
        </label>
        <template v-if="pinForm.mode !== 'remove'">
          <label class="flex flex-col gap-1">
            <span class="font-semibold">{{ t`New PIN (4 to 6 numbers)` }}</span>
            <input
              v-model="pinForm.next"
              class="pin-input"
              type="password"
              inputmode="numeric"
              maxlength="6"
            />
          </label>
          <label class="flex flex-col gap-1">
            <span class="font-semibold">{{ t`Type the new PIN again` }}</span>
            <input
              v-model="pinForm.confirm"
              class="pin-input"
              type="password"
              inputmode="numeric"
              maxlength="6"
            />
          </label>
        </template>
        <p v-if="pinForm.error" class="text-red-600 font-semibold" role="alert">
          {{ pinForm.error }}
        </p>
        <div class="flex justify-end gap-2">
          <Button class="h-10 px-4" @click="pinForm.open = false">
            {{ t`Cancel` }}
          </Button>
          <Button type="primary" class="h-10 px-4" @click="submitPin">
            {{ t`Save` }}
          </Button>
        </div>
      </div>
    </Modal>
  </div>
</template>
<script lang="ts">
import { t } from 'fyo';
import Button from 'src/components/Button.vue';
import FeatherIcon from 'src/components/FeatherIcon.vue';
import Modal from 'src/components/Modal.vue';
import { showDialog, showToast } from 'src/utils/interactive';
import { defineComponent } from 'vue';

/** PIN lock settings: set, change or remove the PIN, and the idle time. */
export default defineComponent({
  name: 'SecuritySettings',
  components: { Button, FeatherIcon, Modal },
  data() {
    return {
      pin: { enabled: false, minutes: 5, length: 4 },
      minuteOptions: [1, 2, 5, 10, 15, 30],
      pinForm: {
        open: false,
        mode: 'set' as 'set' | 'change' | 'remove',
        current: '',
        next: '',
        confirm: '',
        error: '',
      },
    };
  },
  async mounted() {
    await this.refresh();
  },
  methods: {
    async refresh() {
      this.pin = await ipc.getPinSettings();
    },
    openPin(mode: 'set' | 'change' | 'remove') {
      this.pinForm = {
        open: true,
        mode,
        current: '',
        next: '',
        confirm: '',
        error: '',
      };
    },
    async submitPin() {
      const f = this.pinForm;
      f.error = '';
      if (f.mode !== 'remove') {
        if (!/^\d{4,6}$/.test(f.next)) {
          f.error = t`The PIN must be 4 to 6 numbers.`;
          return;
        }
        if (f.next !== f.confirm) {
          f.error = t`The two new PINs are not the same.`;
          return;
        }
      }

      const result = await ipc.setPin(
        f.mode === 'set' ? null : f.current,
        f.mode === 'remove' ? null : f.next,
        null
      );
      if (!result.ok) {
        f.error =
          result.reason === 'wrong-pin'
            ? t`Wrong PIN. Please try again.`
            : t`The PIN must be 4 to 6 numbers.`;
        return;
      }

      f.open = false;
      if (result.recoveryCode) {
        // Shown once: the only way back in if the PIN is forgotten.
        await this.showRecoveryCode(result.recoveryCode);
      }

      showToast({
        type: 'success',
        message: f.mode === 'remove' ? t`PIN removed` : t`PIN saved`,
      });
      await this.refresh();
    },
    /** The code is saved to a file by itself; show it once as well. */
    async showRecoveryCode(code: string) {
      await showDialog({
        type: 'info',
        title: t`Your PIN recovery code`,
        detail: `${t`Your recovery code is`}  ${code}. ${t`It is saved by itself in the file "Kadai360 PIN recovery code.txt" in the Kadai360 data folder, and in your backup folder if you chose one. If you forget your PIN, press "Forgot PIN?" on the PIN screen and type this code.`}`,
        buttons: [{ label: t`Okay`, isPrimary: true, action: () => null }],
      });
    },
    async changeMinutes(e: Event) {
      const minutes = Number((e.target as HTMLSelectElement).value);
      // The app is already unlocked here, so only the time is changed.
      await ipc.setPinMinutes(minutes);
      await this.refresh();
    },
  },
});
</script>
<style scoped>
.card {
  @apply bg-white dark:bg-gray-875 rounded-xl border border-blue-200 dark:border-gray-800 shadow-sm p-4;
}
.tile {
  @apply w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0;
}
.pin-input {
  @apply h-10 px-3 rounded-lg border border-gray-300 bg-white dark:bg-gray-890 tracking-widest focus:border-blue-500 focus:outline-none;
}
</style>
