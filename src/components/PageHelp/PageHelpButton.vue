<template>
  <button
    class="
      flex
      items-center
      gap-1.5
      h-8
      px-3
      rounded-md
      text-sm
      font-semibold
      bg-blue-100
      text-blue-700
      hover:bg-blue-200
      dark:bg-blue-900 dark:text-blue-100 dark:hover:bg-blue-800
    "
    :title="t`What is this page? How do I use it?`"
    data-testid="page-help-button"
    @click="open = true"
  >
    <feather-icon name="info" class="w-4 h-4" />
    <span>{{ t`Help` }}</span>
  </button>

  <Modal :open-modal="open" @closemodal="open = false">
    <div
      style="max-height: 80vh"
      class="
        w-form
        overflow-auto
        custom-scroll
        text-gray-900
        dark:text-gray-100
      "
    >
      <!-- Title -->
      <div
        class="flex items-center gap-3 px-6 py-4 border-b dark:border-gray-800"
      >
        <div
          class="
            w-10
            h-10
            rounded-full
            bg-blue-100
            dark:bg-blue-900
            flex
            items-center
            justify-center
            flex-shrink-0
          "
        >
          <feather-icon :name="help.icon" class="w-5 h-5 text-blue-600" />
        </div>
        <div>
          <p class="text-xs text-gray-500 uppercase tracking-wide">
            {{ t`About this page` }}
          </p>
          <h2 class="text-xl font-semibold">{{ help.title }}</h2>
        </div>
      </div>

      <div class="px-6 py-4 flex flex-col gap-5 text-base">
        <!-- What is it -->
        <section>
          <h3 class="font-semibold mb-1 flex items-center gap-2">
            <feather-icon name="help-circle" class="w-4 h-4 text-blue-600" />
            {{ t`What is this page?` }}
          </h3>
          <p class="text-gray-700 dark:text-gray-300 leading-relaxed">
            {{ help.about }}
          </p>
        </section>

        <!-- Set up first -->
        <section v-if="help.needs.length">
          <h3 class="font-semibold mb-2 flex items-center gap-2">
            <feather-icon
              name="alert-triangle"
              class="w-4 h-4 text-orange-500"
            />
            {{ t`Before you start, you need` }}
          </h3>
          <div class="flex flex-col gap-2">
            <NeedCard
              v-for="need in help.needs"
              :key="need.key"
              :need="need"
              :done="doneMap[need.key]"
              @go="open = false"
            />
          </div>
        </section>

        <!-- Steps -->
        <section v-if="help.steps.length">
          <h3 class="font-semibold mb-2 flex items-center gap-2">
            <feather-icon name="list" class="w-4 h-4 text-blue-600" />
            {{ t`How to use it` }}
          </h3>
          <ol class="flex flex-col gap-2">
            <li
              v-for="(step, i) in help.steps"
              :key="i"
              class="flex gap-3 items-start"
            >
              <span
                class="
                  w-6
                  h-6
                  rounded-full
                  bg-gray-900
                  text-white
                  dark:bg-gray-200 dark:text-gray-900
                  text-sm
                  flex
                  items-center
                  justify-center
                  flex-shrink-0
                "
                >{{ i + 1 }}</span
              >
              <span class="text-gray-700 dark:text-gray-300 leading-relaxed">
                {{ step }}
              </span>
            </li>
          </ol>
        </section>

        <!-- Tips -->
        <section
          v-if="help.tips.length"
          class="bg-yellow-50 dark:bg-gray-875 rounded-md p-3"
        >
          <p
            v-for="(tip, i) in help.tips"
            :key="i"
            class="flex gap-2 text-gray-700 dark:text-gray-300"
          >
            <feather-icon
              name="star"
              class="w-4 h-4 mt-1 text-yellow-600 flex-shrink-0"
            />
            {{ tip }}
          </p>
        </section>
      </div>

      <div class="px-6 py-3 border-t dark:border-gray-800 flex justify-end">
        <Button type="primary" class="gap-2" @click="open = false">
          <feather-icon name="check" class="w-4 h-4" />
          {{ t`OK, got it` }}
        </Button>
      </div>
    </div>
  </Modal>
</template>
<script lang="ts">
import Button from 'src/components/Button.vue';
import Modal from 'src/components/Modal.vue';
import { getPageHelp, PageHelp } from 'src/utils/pageHelp';
import { defineComponent } from 'vue';
import NeedCard from './NeedCard.vue';

export default defineComponent({
  components: { Modal, Button, NeedCard },
  data() {
    return { open: false, doneMap: {} as Record<string, boolean> };
  },
  computed: {
    help(): PageHelp {
      return getPageHelp(this.$route);
    },
  },
  watch: {
    async open(value: boolean) {
      if (!value) {
        return;
      }
      const doneMap: Record<string, boolean> = {};
      for (const need of this.help.needs) {
        doneMap[need.key] = await need.check();
      }
      this.doneMap = doneMap;
    },
  },
});
</script>
