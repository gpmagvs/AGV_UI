<template>
  <div class="io-table px-1 d-flex flex-row justify-content-center">
    <div class="mt-2">
      <jw-pagination
        @page_changed="(ev) => { pagecurrent = ev - 1 }"
        :pageSize="16"
        :totalCount="table_data.length"></jw-pagination>
      <div class="address-mode" role="group" aria-label="Address 顯示格式">
        <button type="button" :class="{ active: addressDisplay.isHex }" :aria-pressed="addressDisplay.isHex"
          @click="addressDisplay.isHex = true">HEX</button>
        <button type="button" :class="{ active: !addressDisplay.isHex }" :aria-pressed="!addressDisplay.isHex"
          @click="addressDisplay.isHex = false">DEC</button>
      </div>
    </div>
    <div class="border mt-1 flex-fill">
      <el-table
        size="small"
        :data="page_table_data"
        :row-class-name="tb_row_class"
        header
        border
        height="565"
        row-key="Address"
        :highlight-current-row="false"
        @row-dblclick="cellDoubleClickHandle"
        @cell-mouse-enter="cellMouseEnterHandler"
        @cell-mouse-leave="cellMouseLeaveHandler"
        style="width:99%">
        <el-table-column label="Address" prop="Address" width="70" :formatter="AddressFormatter"></el-table-column>
        <el-table-column v-if="isOutput" width="80">
          <template #default="scope">
            <el-button
              :disabled="IsGodUse ? false : !IsUserLogin || !scope.row.manualToggleEnable"
              @click="ToggleDO(scope.row)"
              size="small">Toggle</el-button>
          </template>
        </el-table-column>
        <el-table-column label="Name" prop="Name"></el-table-column>
        <el-table-column label="Value" prop="State" width="60" :formatter="StateFormatter"></el-table-column>
      </el-table>
    </div>
    <b-modal v-model="DIOChangeComfirmDialogShow" :centered="true" title="DIO Change Confirm" @ok="WriteDIOHandle">
      <p>
        <b>[{{ FormatAddress(toChangeAddress) }}]</b> will changed from <b>{{ toChangeState ? 0 : 1 }}</b> to <b>{{ toChangeState ? 1 : 0 }}</b>.
      </p>
      <p>Are you sure?</p>
    </b-modal>
  </div>
</template>
<script>
import { reactive } from 'vue'
import { clsRegister } from '@/ViewModels/clsDIOTable';
import { DIO } from '@/api/VMSAPI.js'
import { UserStore } from '@/store'
import jwPagination from '../UIComponents/jw-pagination.vue';

// Input / Output 表格共用同一個位址顯示模式，切換分頁時不會被重設
const addressDisplay = reactive({ isHex: true })

export default {
  components: {
    jwPagination,
  },
  props: {
    enabled: {
      type: Boolean,
      default: false
    },
    digital_type: {
      type: String,
      default: 'input'
    },
    readonly: {
      type: Boolean,
      default: true
    },
    table_data: {
      type: Array,
      default() {
        return [
          new clsRegister("X0000", "1"),
          new clsRegister("X0001", ""),
          new clsRegister("X0002", ""),
          new clsRegister("X0003", ""),
          new clsRegister("X0004", ""),
          new clsRegister("X0005", ""),
          new clsRegister("X0006", ""),
          new clsRegister("X0007", ""),
          new clsRegister("X0008", ""),
          new clsRegister("X0009", ""),
          new clsRegister("X000A", ""),
          new clsRegister("X000B", ""),
          new clsRegister("X000C", ""),
          new clsRegister("X000D", ""),
          new clsRegister("X000E", ""),
          new clsRegister("X000F", ""),

        ]
      }
    },
    isOutput: {
      type: Boolean,
      default: false
    }
  },
  data() {
    return {
      addressDisplay,
      Registers: [
      ],
      pagecurrent: 0,
      DIOChangeComfirmDialogShow: false,
      toChangeAddress: '',
      toChangeState: false,
      hover_row: {}
    }
  },
  computed: {

    page_table_data() {
      return this.table_data.slice(this.pagecurrent * 16, 16 * (this.pagecurrent + 1))
    },
    IsUserLogin() {
      return UserStore.getters.CurrentUserRole != 0;
    },
    IsGodUse() {
      return UserStore.getters.IsGodUser;
    }

  },
  methods: {
    tb_row_class(row, rowIndex) {
      if (row.rowIndex < 0) {
        return '';
      }
      var value = this.page_table_data[row.rowIndex].State;
      try {
        if (value)
          return 'on-row';
        return 'off-row';

      } catch (error) {
        return 'off-row';
      }
    },
    /** 僅轉換顯示文字(X000A -> 10)；寫入 IO 時仍須使用原始位址 */
    FormatAddress(address) {
      if (this.addressDisplay.isHex || !/^[XY][0-9A-F]+$/i.test(address))
        return address;
      return parseInt(address.slice(1), 16);
    },
    AddressFormatter(row, column, cellValue, index) {
      return this.FormatAddress(cellValue);
    },
    StateFormatter(row, column, cellValue, index) {
      return cellValue == true ? 1 : 0;
    },
    /** 手臂電源輸出。名稱來自 IO 表，需與後端 DO 名稱一致 */
    IsRobotPowerOutput(row) {
      return row.Name === 'Robot_Power_On' || row.Name === 'Robot_Power_Off';
    },
    PageChangeHandler(number) {
      this.pagecurrent = number - 1;
    },
    cellMouseEnterHandler(row, column, cell, event) {
      this.hover_row = row
    },
    cellMouseLeaveHandler(row, column, cell, event) {
      this.hover_row = undefined
    },
    async cellDoubleClickHandle(row, column, event) {
      this.ToggleDO(row);
    },
    async ToggleDO(row) {
      if (!this.IsUserLogin)
        return;

      if (!this.isOutput) {
        await DIO.DI_State_Change(row.Address, !row.State)
      } else {
        if (!row.manualToggleEnable && !this.IsGodUse) {
          this.$message.error('This output is not allowed to be changed manually!')
          return;
        }

        this.toChangeAddress = row.Address;
        this.toChangeState = !row.State;
        // if (this.IsGodUse) {
        //   this.WriteDIOHandle();
        //   return;
        // }
        // 手臂電源打開會實際供電，只有要設成 ON 時才確認；設回 OFF 維持原本操作
        const turningRobotPowerOn = this.toChangeState && this.IsRobotPowerOutput(row);
        if (turningRobotPowerOn || row.manualToggleNeedConfirmed) {
          const confirmText = turningRobotPowerOn
            ? '確定要將 ' + row.Name + ' 設為 ON 嗎?'
            : '確定要將 ' + this.FormatAddress(row.Address) + ' 的狀態改為' + (row.State ? 0 : 1) + '嗎?';
          this.$swal.fire(
            {
              title: 'Warning',
              text: confirmText,
              icon: 'warning',
              showCancelButton: true,
              confirmButtonText: 'OK',
              customClass: 'my-sweetalert'
            }).then((result) => {
              if (result.isConfirmed) {
                this.WriteDIOHandle()
              } else if (result.isDenied) {
                this.$swal.fire('Changes are not saved', '', 'info')
              }
            })
        } else {
          this.WriteDIOHandle();
        }
      }

    },
    async WriteDIOHandle() {
      await DIO.DO_State_Change(this.toChangeAddress, this.toChangeState, this.IsGodUse);
    }

  }
}
</script>
<style lang="scss">
// Element Plus 背景色畫在 td，需同時覆寫 cell / hover，避免 on-row 白字卻吃到表格灰底
.io-table {
  // 與上方分頁按鈕等寬對齊的 HEX / DEC 分段按鈕
  .address-mode {
    display: flex;
    flex-direction: column;
    width: 42px;
    margin: 16px 4px 4px;
    border: 1px solid #dee2e6;
    border-radius: 4px;
    overflow: hidden;

    button {
      height: 32px;
      padding: 0;
      border: 0;
      background-color: #f8f9fa;
      color: #6c757d;
      font-size: 12px;
      font-weight: bold;

      &.active {
        background-color: rgb(13, 110, 253);
        color: #fff;
      }
    }
  }

  .el-table {
    .on-row {
      --el-table-tr-bg-color: rgb(13, 110, 253);
      --el-table-row-hover-bg-color: rgb(13, 110, 253);
      color: #fff;

      > td.el-table__cell {
        background-color: rgb(13, 110, 253) !important;
        color: #fff !important;
      }
    }

    .off-row {
      --el-table-tr-bg-color: rgb(245, 245, 245);
      --el-table-row-hover-bg-color: rgb(245, 245, 245);
      color: rgb(43, 43, 43);

      > td.el-table__cell {
        background-color: rgb(245, 245, 245) !important;
        color: rgb(43, 43, 43) !important;
      }
    }

    .on-row,
    .off-row {
      font-weight: bold;
      letter-spacing: 1px;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI",
        Roboto, Oxygen, Ubuntu, Cantarell, "Open Sans", "Helvetica Neue",
        sans-serif;
    }
  }
}
</style>