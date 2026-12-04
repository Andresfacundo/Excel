import { useCallback, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ToastContext } from './toastContext'
import type { ToastOptions } from './toastContext'
import styles from './toast.module.css'

const VISIBLE_MS = 2800

interface Message {
  id: number
  text: string
  options: ToastOptions
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<Message | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const counter = useRef(0)

  const dismiss = useCallback(() => {
    clearTimeout(timer.current)
    setMessage(null)
  }, [])

  const show = useCallback((text: string, options: ToastOptions = {}) => {
    counter.current += 1
    setMessage({ id: counter.current, text, options })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setMessage(null), options.durationMs ?? VISIBLE_MS)
  }, [])

  const api = useMemo(() => ({ show }), [show])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className={styles.region} role="status" aria-live="polite">
        {message && (
          <div key={message.id} className={styles.toast}>
            <span>{message.text}</span>
            {message.options.actionLabel && (
              <button
                type="button"
                className={styles.action}
                onClick={() => {
                  message.options.onAction?.()
                  dismiss()
                }}
              >
                {message.options.actionLabel}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}
