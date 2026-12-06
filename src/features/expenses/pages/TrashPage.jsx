import { useRef, useState } from 'react'
import { Trash2, X } from 'lucide-react'
import { Empty, PageTitle } from '../../../components/PageComponents'
import { formatDate, formatTimestamp, money, categoryMeta } from '../../../utils/appData'
import useDialogAccessibility from '../../../hooks/useDialogAccessibility.js'

export default function TrashPage({ deleted, setDeleted, setExpenses, notify, onRestore, onPurge }) {
  const [selected, setSelected] = useState([])
  const [previewItem, setPreviewItem] = useState(null) // for delete preview modal
  const [isRestoring, setIsRestoring] = useState(false)
  const [isPurging, setIsPurging] = useState(false)
  const dialogRef = useRef(null)
  useDialogAccessibility(dialogRef, Boolean(previewItem), () => setPreviewItem(null))

  const allSelected = deleted.length > 0 && deleted.every(e => selected.includes(e.id))

  const toggleSelect = id => setSelected(cur =>
    cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id]
  )

  const restore = async expense => {
    setIsRestoring(true)
    try {
      const result = await onRestore(expense)
      setExpenses(cur => [{ ...expense, deletedAt: '' }, ...cur])
      setDeleted(cur => cur.filter(e => e.id !== expense.id))
      setSelected(cur => cur.filter(id => id !== expense.id))
      notify(result?.queued ? 'Expense restored locally and queued to sync' : 'Expense restored')
    } catch (error) {
      notify(error.message || 'Unable to restore this expense')
    } finally {
      setIsRestoring(false)
    }
  }

  const restoreSelected = async () => {
    if (selected.length === 0) return
    setIsRestoring(true)
    const toRestore = deleted.filter(e => selected.includes(e.id))
    try {
      const restoredIds = []
      const failedIds = []
      const queuedIds = []
      for (const expense of toRestore) {
        try {
          const result = await onRestore(expense)
          restoredIds.push(expense.id)
          if (result?.queued) queuedIds.push(expense.id)
        } catch {
          failedIds.push(expense.id)
        }
      }
      const restored = new Set(restoredIds)
      setExpenses(cur => [...toRestore
        .filter(expense => restored.has(expense.id))
        .map(expense => ({ ...expense, deletedAt: '' })), ...cur])
      setDeleted(cur => cur.filter(expense => !restored.has(expense.id)))
      setSelected(cur => cur.filter(id => !restored.has(id)))
      notify(failedIds.length
        ? `${restoredIds.length} restored; ${failedIds.length} could not be restored. Try again.`
        : queuedIds.length
          ? `${restoredIds.length} restored locally; ${queuedIds.length} queued to sync`
        : `${restoredIds.length} expense${restoredIds.length === 1 ? '' : 's'} restored`)
    } finally {
      setIsRestoring(false)
    }
  }

  // Show preview modal before permanent delete
  const requestPurge = expense => {
    setPreviewItem(expense || { _bulk: true, items: deleted.filter(e => selected.includes(e.id)) })
  }

  const confirmPurge = async () => {
    if (!previewItem) return
    setIsPurging(true)
    try {
      const targetItems = previewItem.items || [previewItem]
      const result = await onPurge(targetItems)
      const failedIds = new Set(result?.failedIds || [])
      const queuedIds = new Set(result?.queuedIds || [])
      const removedIds = new Set(targetItems
        .filter(item => !failedIds.has(item.id))
        .map(item => item.id))
      setDeleted(cur => cur.filter(item => !removedIds.has(item.id)))
      setSelected(cur => cur.filter(id => !removedIds.has(id)))
      if (failedIds.size) {
        notify(`${removedIds.size} deleted; ${failedIds.size} could not be deleted. Try again.`)
      } else if (queuedIds.size) {
        notify(`${queuedIds.size} deletion${queuedIds.size === 1 ? '' : 's'} queued to sync`)
      } else {
        notify(`${removedIds.size} expense${removedIds.size === 1 ? '' : 's'} permanently deleted`)
      }
      setPreviewItem(null)
    } catch (error) {
      notify(error.message || 'Unable to permanently delete these expenses')
    } finally {
      setIsPurging(false)
    }
  }

  const purgeAll = () => {
    setPreviewItem({ _bulk: true, _all: true, items: deleted })
  }

  return <>
    <PageTitle
      eyebrow="Recently deleted"
      title="Trash"
      subtitle="Restore something you deleted by mistake."
      action={deleted.length > 0 && (
        <div style={{ display: 'flex', gap: '8px' }}>
          {selected.length > 0 && (
            <>
              <button
                className="primary-btn"
                onClick={restoreSelected}
                disabled={isRestoring}
              >
                {isRestoring ? 'Restoring…' : `Restore ${selected.length}`}
              </button>
              <button
                className="outline-btn danger-outline"
                onClick={() => requestPurge(null)}
              >
                Delete {selected.length}
              </button>
            </>
          )}
          <button className="outline-btn" onClick={purgeAll}>Empty trash</button>
        </div>
      )}
    />

    <section className="card table-card trash-card">
      {deleted.length > 0 && (
        <div className="trash-header">
          <label className="trash-select-all">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={() => setSelected(allSelected ? [] : deleted.map(e => e.id))}
            />
            <span>{allSelected ? 'Deselect all' : 'Select all'}</span>
          </label>
          {selected.length > 0 && (
            <span className="trash-selection-summary">
              {selected.length} selected
            </span>
          )}
        </div>
      )}

      {deleted.length
        ? deleted.map(expense => {
            const isSelected = selected.includes(expense.id)
            const color = categoryMeta[expense.category]?.[0] || '#94a3b8'
            const emoji = categoryMeta[expense.category]?.[1] || '✦'

            return (
              <div
                className={`trash-row ${isSelected ? 'selected' : ''}`}
                key={expense.id}
                style={{ borderLeft: `3px solid ${color}` }}
              >
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => toggleSelect(expense.id)}
                />
                <div className="trash-icon" style={{ background: `${color}20`, color }}>
                  {emoji}
                </div>
                <div className="trash-info">
                  <strong>{expense.title}</strong>
                  <span>{expense.category} · {formatDate(expense.date)} · {money(expense.amount)}</span>
                  {expense.deletedAt && (
                    <small>Deleted {formatTimestamp(expense.deletedAt)}</small>
                  )}
                </div>
                <div className="trash-actions">
                  <button
                    className="outline-btn"
                    onClick={() => restore(expense)}
                    disabled={isRestoring}
                  >
                    Restore
                  </button>
                  <button
                    className="icon-outline-btn"
                    onClick={() => requestPurge(expense)}
                    title="Permanently delete"
                    aria-label={`Permanently delete ${expense.title}`}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            )
          })
        : <Empty text="Trash is empty." />
      }
    </section>

    {/* Delete preview modal */}
    {previewItem && (
      <div className="modal-backdrop" onClick={() => setPreviewItem(null)}>
        <div ref={dialogRef} tabIndex={-1} className="modal delete-preview-modal" role="dialog" aria-modal="true" aria-labelledby="purge-dialog-title" onClick={e => e.stopPropagation()}>
          <div className="modal-head">
            <div>
              <div className="eyebrow">This cannot be undone</div>
              <h2 id="purge-dialog-title">Permanently delete?</h2>
            </div>
            <button type="button" className="close" aria-label="Close" onClick={() => setPreviewItem(null)}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="preview-list">
            {previewItem._bulk
              ? previewItem.items.map(e => (
                  <div className="preview-item" key={e.id}>
                    <span className="preview-category" style={{ background: `${categoryMeta[e.category]?.[0]}20`, color: categoryMeta[e.category]?.[0] }}>
                      {categoryMeta[e.category]?.[1] || '✦'}
                    </span>
                    <div>
                      <strong>{e.title}</strong>
                      <small>{money(e.amount)} · {formatDate(e.date)}</small>
                    </div>
                  </div>
                ))
              : (
                <div className="preview-item">
                  <span className="preview-category" style={{ background: `${categoryMeta[previewItem.category]?.[0]}20`, color: categoryMeta[previewItem.category]?.[0] }}>
                    {categoryMeta[previewItem.category]?.[1] || '✦'}
                  </span>
                  <div>
                    <strong>{previewItem.title}</strong>
                    <small>{money(previewItem.amount)} · {formatDate(previewItem.date)}</small>
                  </div>
                </div>
              )
            }
          </div>

          <p className="preview-warning">
            Once deleted, this data cannot be recovered.
          </p>

          <div className="modal-actions">
            <button type="button" className="outline-btn" disabled={isPurging} onClick={() => setPreviewItem(null)}>Cancel</button>
            <button type="button" className="danger-btn" disabled={isPurging} onClick={confirmPurge}>
              {isPurging ? 'Deleting…' : 'Delete permanently'}
            </button>
          </div>
        </div>
      </div>
    )}
  </>
}
