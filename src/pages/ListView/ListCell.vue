<template>
  <div class="flex items-center min-w-0" :class="cellClass">
    <!-- Wrap long values (customer names, dates) instead of cutting them -->
    <!-- Date and time: each part stays whole, time drops to the next
         line only when space is short -->
    <span v-if="!customRenderer && dateParts" class="flex flex-wrap xl:flex-nowrap gap-x-1">
      <span class="whitespace-nowrap">{{ dateParts[0] }}</span>
      <span class="whitespace-nowrap">{{ dateParts[1] }}</span>
    </span>
    <span
      v-else-if="!customRenderer"
      :class="noWrap ? 'whitespace-nowrap' : 'break-words'"
      class="min-w-0"
      >{{ columnValue }}</span
    >
    <component :is="(customRenderer as {})" v-else />
  </div>
</template>
<script lang="ts">
import { ColumnConfig, RenderData } from 'fyo/model/types';
import { Field } from 'schemas/types';
import { fyo } from 'src/initFyo';
import { isNumeric } from 'src/utils';
import { defineComponent, PropType } from 'vue';

type Column = ColumnConfig | Field;

function isField(column: ColumnConfig | Field): column is Field {
  if ((column as ColumnConfig).display || (column as ColumnConfig).render) {
    return false;
  }

  return true;
}

export default defineComponent({
  name: 'ListCell',
  props: {
    row: { type: Object as PropType<RenderData>, required: true },
    column: { type: Object as PropType<Column>, required: true },
  },
  emits: ['status-found'],
  computed: {
    columnValue(): string {
      const column = this.column;
      const value = this.row[this.column.fieldname];

      if (isField(column)) {
        return fyo.format(value, column);
      }

      return column.display?.(value, fyo) ?? '';
    },
    customRenderer() {
      const { render } = this.column as ColumnConfig;

      if (!render) {
        return;
      }

      return render(this.row);
    },
    dateParts(): [string, string] | null {
      if (this.column.fieldtype !== 'Datetime') {
        return null;
      }
      const match = /^(.*\d{4}),\s*(.+)$/.exec(this.columnValue);
      return match ? [`${match[1]},`, match[2]] : null;
    },
    /** Amounts and bill numbers stay on one line, never split mid-value */
    noWrap(): boolean {
      return (
        isNumeric(this.column.fieldtype) || this.column.fieldname === 'name'
      );
    },
    cellClass() {
      return isNumeric(this.column.fieldtype) ? 'justify-end' : '';
    },
  },
  mounted() {
    const { render } = this.column as ColumnConfig;
    if (render) {
      const result = render(this.row) as {
        template: string;
        metadata?: { status: string; color: string; label: string };
      };

      if (result?.metadata) {
        this.$emit('status-found', {
          rowId: this.row.name || this.row.id,
          fieldname: this.column.fieldname,
          status: result.metadata.status,
          label: result.metadata.label,
        });
      }
    }
  },
});
</script>
