<template>
  <Modal :open-modal="open" @closemodal="cancel">
    <div
      class="w-form p-6 flex flex-col gap-4"
      @keydown.enter.prevent="submit"
    >
      <div class="flex items-center gap-3">
        <div
          class="
            w-10
            h-10
            rounded-xl
            bg-blue-100
            text-blue-600
            flex
            items-center
            justify-center
            flex-shrink-0
          "
        >
          <feather-icon :name="icon" class="w-5 h-5" />
        </div>
        <div class="min-w-0">
          <h2 class="text-xl font-bold text-blue-900 dark:text-gray-25">
            {{ title }}
          </h2>
          <p v-if="shopName" class="text-gray-600 truncate">{{ shopName }}</p>
        </div>
      </div>

      <label v-if="needsCurrent" class="flex flex-col gap-1">
        <span class="font-semibold text-gray-700 dark:text-gray-300">
          {{ mode === 'unlock' ? t`Password` : t`Current password` }}
        </span>
        <input
          ref="first"
          v-model="current"
          type="password"
          class="input"
          autocomplete="current-password"
        />
      </label>

      <template v-if="needsNew">
        <label class="flex flex-col gap-1">
          <span class="font-semibold text-gray-700 dark:text-gray-300">
            {{ t`New password` }}
          </span>
          <input
            :ref="needsCurrent ? undefined : 'first'"
            v-model="next"
            type="password"
            class="input"
            autocomplete="new-password"
          />
        </label>
        <label class="flex flex-col gap-1">
          <span class="font-semibold text-gray-700 dark:text-gray-300">
            {{ t`Type the new password again` }}
          </span>
          <input
            v-model="confirm"
            type="password"
            class="input"
            autocomplete="new-password"
          />
        </label>
        <div
          class="
            rounded-lg
            border border-red-200
            bg-red-50
            text-red-700
            px-3
            py-2
            flex
            gap-2
          "
          role="note"
        >
          <feather-icon
            name="alert-triangle"
            class="w-5 h-5 flex-shrink-0 mt-0.5"
          />
          <p>
            {{
              t`Write this password down and keep it safe. If it is forgotten, nobody can open this shop, not even Kadai360 support.`
            }}
          </p>
        </div>
      </template>

      <label v-if="mode !== 'remove'" class="flex items-center gap-2">
        <input v-model="remember" type="checkbox" class="w-4 h-4" />
        <span>{{ t`Remember the password on this computer` }}</span>
      </label>

      <p v-if="error" class="text-red-600 font-semibold" role="alert">
        {{ error }}
      </p>

      <div class="flex justify-end gap-2">
        <Button class="h-10 px-4" @click="cancel">
          {{ t`Cancel` }}
        </Button>
        <Button
          type="primary"
          class="h-10 px-4"
          :disabled="busy"
          @click="submit"
        >
          {{ busy ? t`Please Wait` : submitLabel }}
        </Button>
      </div>
    </div>
  </Modal>
</template>
<script lang="ts">
import { t } from 'fyo';
import type { PasswordMode, PasswordResult } from 'src/utils/types';
import { defineComponent, PropType } from 'vue';
import Button from './Button.vue';
import FeatherIcon from './FeatherIcon.vue';
import Modal from './Modal.vue';


const MIN_LENGTH = 4;

export default defineComponent({
  name: 'PasswordModal',
  components: { Modal, Button, FeatherIcon },
  props: {
    open: { type: Boolean, default: false },
    mode: { type: String as PropType<PasswordMode>, default: 'unlock' },
    shopName: { type: String, default: '' },
    busy: { type: Boolean, default: false },
    /** Set by the parent, e.g. after a wrong password. */
    externalError: { type: String, default: '' },
  },
  emits: ['submit', 'cancel'],
  data() {
    return {
      current: '',
      next: '',
      confirm: '',
      remember: true,
      localError: '',
    };
  },
  computed: {
    error(): string {
      return this.localError || this.externalError;
    },
    needsCurrent(): boolean {
      return this.mode !== 'set';
    },
    needsNew(): boolean {
      return this.mode === 'set' || this.mode === 'change';
    },
    icon(): string {
      return this.mode === 'remove' ? 'unlock' : 'lock';
    },
    title(): string {
      return {
        unlock: t`This shop is locked`,
        set: t`Lock this shop with a password`,
        change: t`Change the password`,
        remove: t`Remove the password lock`,
      }[this.mode];
    },
    submitLabel(): string {
      return {
        unlock: t`Open`,
        set: t`Lock`,
        change: t`Change`,
        remove: t`Remove lock`,
      }[this.mode];
    },
  },
  watch: {
    open(value: boolean) {
      if (!value) {
        return;
      }

      this.current = '';
      this.next = '';
      this.confirm = '';
      this.remember = true;
      this.localError = '';
      this.$nextTick(() => (this.$refs.first as HTMLInputElement)?.focus());
    },
  },
  methods: {
    cancel() {
      if (!this.busy) {
        this.$emit('cancel');
      }
    },
    submit() {
      this.localError = '';
      if (this.needsCurrent && !this.current) {
        this.localError = t`Please type the password.`;
        return;
      }

      if (this.needsNew) {
        if (this.next.length < MIN_LENGTH) {
          this.localError = t`The new password must have at least 4 letters or numbers.`;
          return;
        }
        if (this.next !== this.confirm) {
          this.localError = t`The two new passwords are not the same.`;
          return;
        }
      }

      const result: PasswordResult = {
        current: this.current,
        next: this.next,
        remember: this.remember,
      };
      this.$emit('submit', result);
    },
  },
});
</script>
<style scoped>
.input {
  @apply h-10 px-3 rounded-lg border border-gray-300 bg-white dark:bg-gray-890 dark:border-gray-800 focus:border-blue-500 focus:outline-none;
}
</style>
