const opener = document.querySelector('[data-docs-home-search]')
const trigger = document.getElementById('docs-search-trigger')
const dialog = document.getElementById('docs-search-dialog')

if (opener && trigger && typeof dialog?.showModal === 'function') {
  opener.hidden = false
  opener.addEventListener('click', () => {
    if (dialog.open) return
    trigger.click()
    if (dialog.open) {
      dialog.addEventListener('close', () => requestAnimationFrame(() => opener.focus()), { once: true })
    }
  })
}
