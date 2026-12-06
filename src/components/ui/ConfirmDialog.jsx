import AppDialog from './AppDialog.jsx'

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}) {
  return <AppDialog open={open} onOpenChange={next => { if (!next && !busy) onCancel() }} title={title} description={description}>
    <div className="dialog-actions">
      <button type="button" className="outline-btn" disabled={busy} onClick={onCancel}>{cancelLabel}</button>
      <button type="button" className={danger ? 'danger-btn' : 'primary-btn'} disabled={busy} onClick={onConfirm}>
        {busy ? 'Working…' : confirmLabel}
      </button>
    </div>
  </AppDialog>
}
