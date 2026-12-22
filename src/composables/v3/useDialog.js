import { inject } from 'vue'

const DIALOG_CLASS = 'my-sweetalert'

const HTML_ESCAPE = Object.freeze({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })

/** 後端訊息可能以 \n 或 <br> 換行；其餘內容一律跳脫後再顯示 */
function toMultilineHtml(message) {
  return String(message ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/[&<>"']/g, (char) => HTML_ESCAPE[char])
    .replace(/\n/g, '<br>')
}

/** 確認與結果對話框，沿用全站 SweetAlert */
export function useDialog() {
  const swal = inject('$swal')

  async function confirm({ title, text = '', ...options }) {
    return swal.fire({
      title,
      text,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'OK',
      customClass: DIALOG_CLASS,
      ...options
    })
  }

  function showResult(icon, title, message = '', options = {}) {
    return swal.fire({
      title,
      html: toMultilineHtml(message),
      icon,
      confirmButtonText: 'OK',
      customClass: DIALOG_CLASS,
      ...options
    })
  }

  return {
    confirm,
    showSuccess: (title, message, options) => showResult('success', title, message, options),
    showError: (title, message, options) => showResult('error', title, message, options)
  }
}
