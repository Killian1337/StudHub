import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'

export type ConfirmOptions = {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}

export type ToastVariant = 'success' | 'error' | 'info'

type ToastItem = {
  id: number
  message: string
  variant: ToastVariant
}

type UiFeedbackContextValue = {
  confirm: (options: ConfirmOptions) => Promise<boolean>
  showToast: (message: string, variant?: ToastVariant) => void
}

const UiFeedbackContext = createContext<UiFeedbackContextValue | null>(null)

export function UiFeedbackProvider({ children }: { children: ReactNode }) {
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null)
  const confirmResolverRef = useRef<((value: boolean) => void) | null>(null)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const toastIdRef = useRef(0)

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const showToast = useCallback(
    (message: string, variant: ToastVariant = 'success') => {
      if (!message.trim()) return
      const id = ++toastIdRef.current
      setToasts((prev) => [...prev.slice(-3), { id, message, variant }])
      window.setTimeout(() => {
        dismissToast(id)
      }, 4200)
    },
    [dismissToast]
  )

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    if (confirmResolverRef.current) {
      confirmResolverRef.current(false)
    }
    setConfirmState(options)
    return new Promise<boolean>((resolve) => {
      confirmResolverRef.current = resolve
    })
  }, [])

  const closeConfirm = useCallback((result: boolean) => {
    setConfirmState(null)
    const resolver = confirmResolverRef.current
    confirmResolverRef.current = null
    resolver?.(result)
  }, [])

  useEffect(() => {
    if (!confirmState) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        closeConfirm(false)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [confirmState, closeConfirm])

  return (
    <UiFeedbackContext.Provider value={{ confirm, showToast }}>
      {children}

      {confirmState && (
        <div
          className="confirm-backdrop"
          role="presentation"
          onClick={() => closeConfirm(false)}
        >
          <div
            className="confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-modal-title"
            aria-describedby="confirm-modal-message"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="confirm-modal-header">
              <span
                className={`confirm-modal-icon ${confirmState.danger ? 'is-danger' : ''}`}
              >
                {confirmState.danger ? (
                  <AlertTriangle size={22} />
                ) : (
                  <Info size={22} />
                )}
              </span>
              <h3 id="confirm-modal-title">{confirmState.title}</h3>
              <button
                type="button"
                className="confirm-modal-close"
                aria-label="Fermer"
                onClick={() => closeConfirm(false)}
              >
                <X size={18} />
              </button>
            </div>

            <p id="confirm-modal-message" className="confirm-modal-message">
              {confirmState.message}
            </p>

            <div className="confirm-modal-actions">
              <button
                type="button"
                className="cancel-button"
                onClick={() => closeConfirm(false)}
              >
                {confirmState.cancelLabel ?? 'Annuler'}
              </button>
              <button
                type="button"
                className={
                  confirmState.danger ? 'danger-button' : 'submit-button'
                }
                onClick={() => closeConfirm(true)}
              >
                {confirmState.confirmLabel ?? 'Confirmer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toasts.length > 0 && (
        <div
          className="toast-container"
          role="region"
          aria-live="polite"
          aria-label="Messages de confirmation"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`toast-item toast-${toast.variant}`}
            >
              <span className="toast-icon">
                {toast.variant === 'error' ? (
                  <AlertCircle size={18} />
                ) : toast.variant === 'info' ? (
                  <Info size={18} />
                ) : (
                  <CheckCircle2 size={18} />
                )}
              </span>
              <span className="toast-message">{toast.message}</span>
              <button
                type="button"
                className="toast-close"
                aria-label="Fermer la notification"
                onClick={() => dismissToast(toast.id)}
              >
                <X size={15} />
              </button>
            </div>
          ))}
        </div>
      )}
    </UiFeedbackContext.Provider>
  )
}

export function useUiFeedback(): UiFeedbackContextValue {
  const ctx = useContext(UiFeedbackContext)
  if (!ctx) {
    throw new Error('useUiFeedback must be used inside UiFeedbackProvider')
  }
  return ctx
}
