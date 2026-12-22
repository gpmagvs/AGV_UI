<template>
  <div class="v3-table" :class="{ 'is-loading': loading }" tabindex="0" :aria-busy="loading">
    <table>
      <thead>
        <tr>
          <th v-for="column in columns" :key="column.id" scope="col" :class="{ 'is-number': column.isNumber }" :style="{ width: column.width }">
            {{ column.label }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, index) in rows" :key="rowKey ? row[rowKey] : index" :class="resolveRowClass(row)">
          <td v-for="column in columns" :key="column.id" :class="{ 'is-number': column.isNumber, 'is-nowrap': column.isNowrap }">
            <slot :name="column.id" :row="row">{{ column.value(row) }}</slot>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup>
const props = defineProps({
  /** [{ id, label, value: (row) => any, isNumber?, isNowrap?, width? }]；以 id 為名的 slot 可自訂儲存格 */
  columns: { type: Array, required: true },
  rows: { type: Array, required: true },
  rowKey: { type: String, default: '' },
  /** (row) => tone；整列以狀態色標示 */
  rowTone: { type: Function, default: null },
  loading: { type: Boolean, default: false }
})

function resolveRowClass(row) {
  const tone = props.rowTone?.(row)
  return tone ? [`v3-tone-${tone}`, 'has-tone'] : undefined
}
</script>

<style lang="scss" scoped>
.v3-table {
  min-width: 0;
  min-height: 0;
  overflow: auto;
  border: 1px solid var(--v3-line);
  border-radius: 6px;
  transition: opacity 0.15s ease;

  &:focus-visible {
    outline: 3px solid var(--v3-accent);
    outline-offset: -3px;
  }
}

.is-loading {
  opacity: 0.5;
}

table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: var(--v3-font-sm);
}

th,
td {
  padding: 9px 12px;
  border-bottom: 1px solid var(--v3-line);
  text-align: left;
  vertical-align: top;
}

th {
  position: sticky;
  z-index: 1;
  top: 0;
  background: var(--v3-surface-sunken);
  color: var(--v3-text-muted);
  font-size: var(--v3-font-xs);
  font-weight: 600;
  white-space: nowrap;
}

tbody tr:last-child td {
  border-bottom: 0;
}

.is-number {
  font-variant-numeric: tabular-nums;
  text-align: right;
  white-space: nowrap;
}

.is-nowrap {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.has-tone td {
  background: var(--tone-soft);
}
</style>
