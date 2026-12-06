import { useRef } from 'react'
import { X } from 'lucide-react'
import useDialogAccessibility from '../../hooks/useDialogAccessibility.js'

export default function AppDialog({ open, onOpenChange, title, description, hideTitle, variant = 'center', className = '', children, footer }) {
  const dialogRef = useRef(null)
  useDialogAccessibility(dialogRef, open, () => onOpenChange(false))

  if (!open) return null

  return (
    <>
      <div className="dialog-overlay" onClick={() => onOpenChange(false)} aria-hidden="true" />
      <div ref={dialogRef} tabIndex={-1} className={`dialog-content dialog-${variant} ${className}`.trim()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="dialog-head">
          <div>
            {hideTitle ? <h2 className="sr-only">{title}</h2> : <h2 className="dialog-title">{title}</h2>}
            {description && <p className="dialog-description">{description}</p>}
          </div>
          <button type="button" className="dialog-close" aria-label="Close" onClick={() => onOpenChange(false)}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="dialog-body">{children}</div>
        {footer && <div className="dialog-footer">{footer}</div>}
      </div>
    </>
  )
}
