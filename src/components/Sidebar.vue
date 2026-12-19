<template>
  <div
    class="
      py-2
      h-full
      flex
      justify-between
      flex-col
      bg-blue-100
      dark:bg-gray-900
      relative
    "
    :class="{
      'window-drag': platform !== 'Windows',
    }"
  >
    <div
      class="
        flex-1
        min-h-0
        overflow-y-auto overflow-x-hidden
        custom-scroll custom-scroll-thumb1
        window-no-drag
      "
    >
      <!-- App logo -->
      <AppLogo
        :size="40"
        class="px-4"
        :class="
          platform === 'Mac' && languageDirection === 'ltr' ? 'mt-10' : 'mt-2'
        "
      />

      <!-- Company name -->
      <div class="px-4 flex flex-row items-center justify-between mb-4 mt-3">
        <h6
          data-testid="company-name"
          class="
            font-semibold
            dark:text-gray-200
            whitespace-nowrap
            overflow-auto
            no-scrollbar
            select-none
          "
        >
          {{ companyName }}
        </h6>
      </div>

      <!-- Sidebar Items -->
      <div v-for="group in groups" :key="group.label" class="px-2">
        <div
          class="
            mx-1
            px-2
            my-0.5
            flex
            items-center
            gap-3
            cursor-pointer
            rounded-xl
            h-11
            transition-colors
          "
          :class="
            isGroupActive(group) && !group.items
              ? 'bg-white shadow-sm dark:bg-gray-875'
              : 'hover:bg-blue-200 dark:hover:bg-gray-875'
          "
          role="button"
          tabindex="0"
          :aria-current="isGroupActive(group) ? 'page' : undefined"
          @click="routeToSidebarItem(group)"
          @keydown.enter="routeToSidebarItem(group)"
        >
          <span
            class="
              w-8
              h-8
              rounded-lg
              flex
              items-center
              justify-center
              flex-shrink-0
            "
            :style="{ background: menuIcon(group.icon).bg }"
          >
            <feather-icon
              :name="menuIcon(group.icon).name"
              class="w-4 h-4"
              :style="{ color: menuIcon(group.icon).fg }"
            />
          </span>
          <div
            class="text-base"
            :class="
              isGroupActive(group)
                ? 'font-semibold text-blue-900 dark:text-gray-25'
                : 'text-gray-700 dark:text-gray-300'
            "
          >
            {{ group.label }}
          </div>
        </div>

        <!-- Expanded Group -->
        <div
          v-if="group.items && isGroupActive(group)"
          class="ms-7 my-1 ps-3 border-s-2 border-blue-300 dark:border-gray-800"
        >
          <div
            v-for="item in group.items"
            :key="item.label"
            class="
              text-base
              h-9
              px-3
              my-0.5
              rounded-lg
              cursor-pointer
              flex
              items-center
              transition-colors
            "
            :class="
              isItemActive(item)
                ? 'bg-white shadow-sm font-semibold text-blue-900 dark:bg-gray-875 dark:text-gray-100'
                : 'text-gray-700 hover:bg-blue-200 dark:text-gray-400 dark:hover:bg-gray-875'
            "
            role="button"
            tabindex="0"
            :aria-current="isItemActive(item) ? 'page' : undefined"
            @click="routeToSidebarItem(item)"
            @keydown.enter="routeToSidebarItem(item)"
          >
            <p>{{ item.label }}</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Shortcuts and DB Switcher -->
    <div class="window-no-drag flex flex-col gap-2 py-2 px-4">
      <!-- Language (Tamil / English), set once so kept at the bottom -->
      <LanguageSwitch />
      <!-- Text size for the whole app, for people who find the words small -->
      <TextSizeSwitch />
      <button
        class="
          flex
          text-sm text-gray-600
          dark:text-gray-500
          hover:text-gray-800
          dark:hover:text-gray-400
          gap-1
          items-center
        "
        @click="viewShortcuts = true"
      >
        <feather-icon name="command" class="h-4 w-4 flex-shrink-0" />
        <p>{{ t`Shortcuts` }}</p>
      </button>

      <button
        data-testid="change-db"
        class="
          flex
          text-sm text-gray-600
          dark:text-gray-500
          hover:text-gray-800
          dark:hover:text-gray-400
          gap-1
          items-center
        "
        @click="$emit('change-db-file')"
      >
        <feather-icon name="database" class="h-4 w-4 flex-shrink-0" />
        <p>{{ t`Change DB` }}</p>
      </button>
    </div>

    <!-- Hide Sidebar Button -->
    <button
      class="
        absolute
        bottom-0
        end-0
        text-gray-600
        dark:text-gray-500
        hover:bg-blue-200
        dark:hover:bg-gray-875
        rounded
        p-1
        m-4
        flex
        items-center
        gap-1
        text-xs
      "
      :title="t`Hide the left menu`"
      @click="() => toggleSidebar()"
    >
      <feather-icon name="chevrons-left" class="w-4 h-4 rtl-rotate-180" />
      {{ t`Hide` }}
    </button>

    <Modal :open-modal="viewShortcuts" @closemodal="viewShortcuts = false">
      <ShortcutsHelper class="w-form" />
    </Modal>
  </div>
</template>
<script lang="ts">
import { fyo } from 'src/initFyo';
import { languageDirectionKey, shortcutsKey } from 'src/utils/injectionKeys';
import { getSidebarConfig } from 'src/utils/sidebarConfig';
import { SidebarConfig, SidebarItem, SidebarRoot } from 'src/utils/types';
import { routeTo, toggleSidebar } from 'src/utils/ui';
import { defineComponent, inject } from 'vue';
import router from '../router';
import AppLogo from './AppLogo.vue';
import LanguageSwitch from './LanguageSwitch.vue';
import TextSizeSwitch from './TextSizeSwitch.vue';
import Modal from './Modal.vue';
import ShortcutsHelper from './ShortcutsHelper.vue';

const COMPONENT_NAME = 'Sidebar';

export default defineComponent({
  components: {
    AppLogo,
    LanguageSwitch,
    TextSizeSwitch,
    Modal,
    ShortcutsHelper,
  },
  props: {
    darkMode: { type: Boolean, default: false },
  },
  emits: ['change-db-file', 'toggle-darkmode'],
  setup() {
    return {
      languageDirection: inject(languageDirectionKey),
      shortcuts: inject(shortcutsKey),
    };
  },
  data() {
    return {
      companyName: '',
      groups: [],
      viewShortcuts: false,
      activeGroup: null,
    } as {
      companyName: string;
      groups: SidebarConfig;
      viewShortcuts: boolean;
      activeGroup: null | SidebarRoot;
    };
  },
  computed: {
    appVersion() {
      return fyo.store.appVersion;
    },
  },
  async mounted() {
    const { companyName } = await fyo.doc.getDoc('AccountingSettings');
    this.companyName = companyName as string;
    this.groups = await getSidebarConfig();

    this.setActiveGroup();
    router.afterEach(() => {
      this.setActiveGroup();
    });

    this.shortcuts?.shift.set(COMPONENT_NAME, ['KeyH'], () => {
      if (document.body === document.activeElement) {
        this.toggleSidebar();
      }
    });
  },
  unmounted() {
    this.shortcuts?.delete(COMPONENT_NAME);
  },
  methods: {
    routeTo,
    toggleSidebar,
    setActiveGroup() {
      // route.path is decoded ("Purchase Items"), fullPath is not
      // ("Purchase%20Items"), so match item routes against the path.
      const { path } = this.$router.currentRoute.value;
      const findGroup = (matches: (route: string) => boolean) =>
        this.groups.find(
          (g) => matches(g.route) || g.items?.some(({ route }) => matches(route))
        );

      const byRoute =
        findGroup((route) => route === path) ??
        findGroup((route) => route !== '/' && path.startsWith(route));

      // An open entry (eg. /edit/SalesInvoice/..) belongs to the group
      // whose list shows that kind of entry
      const schemaName = this.$route.params?.schemaName;
      const bySchema = schemaName
        ? this.groups.find((g) =>
            g.items?.some((i) => i.schemaName === schemaName)
          )
        : undefined;

      this.activeGroup =
        byRoute ?? bySchema ?? this.activeGroup ?? this.groups[0];
    },
    menuIcon(key: string): { name: string; bg: string; fg: string } {
      const map: Record<string, [string, string, string]> = {
        general: ['flag', '#FDE8D7', '#C2570C'],
        dashboard: ['home', '#DCE3F6', '#364987'],
        sales: ['shopping-bag', '#D9F2E6', '#1F7A52'],
        purchase: ['truck', '#FCE7D6', '#B45309'],
        'common-entries': ['layers', '#E6E0F8', '#5B43B0'],
        reports: ['bar-chart-2', '#D7EEF8', '#0E6A8C'],
        gst: ['percent', '#FBE1E6', '#B3264A'],
        inventory: ['package', '#F6ECCB', '#8A6A0A'],
        pos: ['monitor', '#D9F0EE', '#0F766E'],
        settings: ['settings', '#E5E8EF', '#4B5263'],
      };
      const [name, bg, fg] = map[key] ?? ['circle', '#DCE3F6', '#364987'];
      return { name, bg, fg };
    },
    isItemActive(item: SidebarItem) {
      const { path: currentRoute, params } = this.$route;
      const routeMatch = currentRoute === item.route;

      const schemaNameMatch =
        item.schemaName && params.schemaName === item.schemaName;

      const isMatch = routeMatch || schemaNameMatch;
      if (params.name && item.schemaName && !isMatch) {
        return currentRoute.includes(`${item.schemaName}/${params.name}`);
      }

      return isMatch;
    },
    isGroupActive(group: SidebarRoot) {
      return this.activeGroup && group.label === this.activeGroup.label;
    },
    routeToSidebarItem(item: SidebarItem | SidebarRoot) {
      routeTo(this.getPath(item));
    },
    getPath(item: SidebarItem | SidebarRoot) {
      const { route: path, filters } = item;
      if (!filters) {
        return path;
      }

      return { path, query: { filters: JSON.stringify(filters) } };
    },
  },
});
</script>
