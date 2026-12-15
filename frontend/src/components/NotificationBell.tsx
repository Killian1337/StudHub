import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Bell,
  CheckCheck,
  FileText,
  GraduationCap,
  MessageSquare,
  ShoppingBag,
  Star,
} from 'lucide-react'
import {
  ApiError,
  apiRequest,
  formatDateFr,
  type BackendNotification,
} from '../api/client'
import type { LoggedUser } from './Auth'

export type NotificationTargetPage =
  | 'marketplace'
  | 'cours'
  | 'forum'
  | 'tutorat'
  | 'messages'
  | 'wallet'
  | 'profile'

type NotificationBellProps = {
  currentUser: LoggedUser
  onNavigate: (page: NotificationTargetPage) => void
  onUnauthorized: () => void
}

const VALID_PAGES = new Set<NotificationTargetPage>([
  'marketplace',
  'cours',
  'forum',
  'tutorat',
  'messages',
  'wallet',
  'profile',
])

function formatRelativeDate(isoDate: string): string {
  const parsed = new Date(isoDate)
  const time = parsed.getTime()
  if (Number.isNaN(time)) return formatDateFr(isoDate)

  const diffMin = Math.floor((Date.now() - time) / 60000)
  if (diffMin < 1) return "À l'instant"
  if (diffMin < 60) return `Il y a ${diffMin} min`
  const diffHours = Math.floor(diffMin / 60)
  if (diffHours < 24) return `Il y a ${diffHours} h`
  return formatDateFr(isoDate)
}

function NotificationIcon({ type }: { type: string }) {
  switch (type) {
    case 'MARKETPLACE':
      return <ShoppingBag size={17} />
    case 'TUTORAT':
      return <GraduationCap size={17} />
    case 'FORUM':
      return <MessageSquare size={17} />
    case 'COURS':
      return <FileText size={17} />
    case 'AVIS':
      return <Star size={17} />
    default:
      return <Bell size={17} />
  }
}

function NotificationBell({
  currentUser,
  onNavigate,
  onUnauthorized,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState<BackendNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const wrapperRef = useRef<HTMLDivElement | null>(null)

  const fetchUnreadCount = useCallback(async () => {
    try {
      const res = await apiRequest<{ nonLues: number }>(
        '/notifications/non-lues/count',
        { token: currentUser.token }
      )
      setUnreadCount(res.nonLues ?? 0)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
      }
    }
  }, [currentUser.token, onUnauthorized])

  const fetchNotifications = useCallback(async () => {
    setLoading(true)
    try {
      const list = await apiRequest<BackendNotification[]>('/notifications', {
        token: currentUser.token,
      })
      setNotifications(list)
      setUnreadCount(list.filter((n) => !n.lu).length)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
      }
    } finally {
      setLoading(false)
    }
  }, [currentUser.token, onUnauthorized])

  useEffect(() => {
    fetchUnreadCount()
    const interval = window.setInterval(fetchUnreadCount, 10000)
    return () => window.clearInterval(interval)
  }, [fetchUnreadCount])

  useEffect(() => {
    if (!open) return
    fetchNotifications()
  }, [open, fetchNotifications])

  useEffect(() => {
    if (!open) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    function handleClickOutside(event: MouseEvent) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [open])

  async function handleSelect(notif: BackendNotification) {
    if (!notif.lu) {
      setNotifications((prev) =>
        prev.map((n) =>
          n.idNotification === notif.idNotification ? { ...n, lu: true } : n
        )
      )
      setUnreadCount((prev) => Math.max(0, prev - 1))
      apiRequest(`/notifications/${notif.idNotification}/lire`, {
        method: 'POST',
        token: currentUser.token,
      }).catch(() => {})
    }

    setOpen(false)
    if (
      notif.ciblePage &&
      VALID_PAGES.has(notif.ciblePage as NotificationTargetPage)
    ) {
      onNavigate(notif.ciblePage as NotificationTargetPage)
    }
  }

  async function handleMarkAllRead() {
    if (unreadCount === 0) return
    setNotifications((prev) => prev.map((n) => ({ ...n, lu: true })))
    setUnreadCount(0)
    try {
      await apiRequest('/notifications/lire-tout', {
        method: 'POST',
        token: currentUser.token,
      })
    } catch {
      fetchNotifications()
    }
  }

  return (
    <div className="notification-wrapper" ref={wrapperRef}>
      <button
        type="button"
        className={`navbar-messages-btn ${open ? 'active' : ''}`}
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} non lues)`
            : 'Notifications'
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
      >
        <Bell size={19} />
        {unreadCount > 0 && (
          <span className="navbar-unread-dot">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="notification-panel"
          role="dialog"
          aria-label="Notifications"
        >
          <div className="notification-panel-header">
            <strong>Notifications</strong>

            {unreadCount > 0 && (
              <button
                type="button"
                className="notification-mark-all"
                onClick={handleMarkAllRead}
              >
                <CheckCheck size={15} />
                Tout lire
              </button>
            )}
          </div>

          <div className="notification-panel-list">
            {loading && notifications.length === 0 ? (
              <p className="notification-empty">Chargement...</p>
            ) : notifications.length === 0 ? (
              <p className="notification-empty">
                Aucune notification pour le moment.
              </p>
            ) : (
              notifications.map((notif) => (
                <button
                  key={notif.idNotification}
                  type="button"
                  className={`notification-item ${notif.lu ? '' : 'is-unread'}`}
                  onClick={() => handleSelect(notif)}
                >
                  <span
                    className={`notification-item-icon type-${notif.type.toLowerCase()}`}
                  >
                    <NotificationIcon type={notif.type} />
                  </span>

                  <span className="notification-item-body">
                    <span className="notification-item-top">
                      <strong>{notif.titre}</strong>
                      <small>{formatRelativeDate(notif.dateCreation)}</small>
                    </span>
                    <span className="notification-item-message">
                      {notif.message}
                    </span>
                  </span>

                  {!notif.lu && <span className="notification-unread-dot" />}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default NotificationBell
