import { useRef } from 'react'
import { AlertTriangle, Check, Clock3, Trash2 } from 'lucide-react'
import useDialogAccessibility from '../../hooks/useDialogAccessibility.js'

export default function DeleteModal({ target, onClose, onPaid, onDelete, onPostpone }) {
  const dialogRef = useRef(null)
  useDialogAccessibility(dialogRef, true, onClose)

  return (
    <div className="modal-backdrop">
      <div ref={dialogRef} tabIndex={-1} className="modal delete-modal" role="dialog" aria-modal="true" aria-labelledby="delete-modal-title">
        <div className="delete-icon"><AlertTriangle size={24} aria-hidden="true" /></div>
        <h2 id="delete-modal-title">{target.type === 'bulk' ? `What should we do with ${target.items.length} expenses?` : 'This expense is due today'}</h2>
        <p>Choose what happens next. You can mark it as paid, remove it, or move it to tomorrow.</p>
        <div className="delete-options">
          <button className="paid-option" onClick={onPaid}>
            <span><Check size={18} strokeWidth={2.2} aria-hidden="true" /></span>
            <div>
              <strong>Mark as Paid</strong>
              <small>Keep it in your expense history</small>
            </div>
          </button>
          <button className="delete-option" onClick={onDelete}>
            <span><Trash2 size={18} strokeWidth={2} aria-hidden="true" /></span>
            <div>
              <strong>Delete</strong>
              <small>Move it to trash</small>
            </div>
          </button>
          <button className="postpone-option" onClick={onPostpone}>
            <span><Clock3 size={18} strokeWidth={2} aria-hidden="true" /></span>
            <div>
              <strong>Postpone</strong>
              <small>Move due date to tomorrow</small>
            </div>
          </button>
        </div>
        <button className="text-btn center-btn" onClick={onClose}>Cancel</button>
      </div>
    </div>
  )
}