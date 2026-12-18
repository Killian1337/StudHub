import { useCallback, useEffect, useState } from 'react'
import {
  Bell,
  CheckCheck,
  ChevronDown,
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
  unreadCount: number
  onUnreadCountChange: (count: number) => void
  onNavigate: (page: NotificationTargetPage) => void
  onCloseMenu: () => void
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
      return <ShoppingBag size={16} />
    case 'TUTORAT':
      return <GraduationCap size={16} />
    case 'FORUM':
      return <MessageSquare size={16} />
    case 'COURS':
      return <FileText size={16} />
    case 'AVIS':
      return <Star size={16} />
    default:
      return <Bell size={16} />
  }
}

function NotificationBell({
  currentUser,
  unreadCount,
  onUnreadCountChange,
  onNavigate,
  onCloseMenu,
  onUnauthorized,
}: NotificationBellProps) {
  const [expanded, setExpanded] = useState(unreadCount > 0)
  const [notifications, setNotifications] = useState<BackendNotification[]>([])
  const [loading, setLoading] = useState(false)

  const fetchNotifications = useCallback(async () => {
    setLoading(true)
    try {
      const list = await apiRequest<BackendNotification[]>('/notifications', {
        token: currentUser.token,
      })
      setNotifications(list)
      onUnreadCountChange(list.filter((n) => !n.lu).length)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
      }
    } finally {
      setLoading(false)
    }
  }, [currentUser.token, onUnreadCountChange, onUnauthorized])

  useEffect(() => {
    if (expanded) {
      fetchNotifications()
    }
  }, [expanded, fetchNotifications])

  function handleSelect(notif: BackendNotification) {
    if (!notif.lu) {
      const next = notifications.map((n) =>
        n.idNotification === notif.idNotification ? { ...n, lu: true } : n
      )
      setNotifications(next)
      onUnreadCountChange(next.filter((n) => !n.lu).length)
      apiRequest(`/notifications/${notif.idNotification}/lire`, {
        method: 'POST',
        token: currentUser.token,
      }).catch(() => {})
    }

    onCloseMenu()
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
    onUnreadCountChange(0)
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
    <div className="user-dropdown-notifications">
      <button
        type="button"
        role="menuitem"
        className="user-dropdown-item-with-badge"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
      >
        <span className="user-dropdown-item-label">
          <Bell size={16} />
          Notifications
        </span>

        <span className="user-dropdown-item-right">
          {unreadCount > 0 && (
            <span className="user-dropdown-alert-badge">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
          <ChevronDown
            size={15}
            className={expanded ? 'chevron-rotated' : ''}
          />
        </span>
      </button>

      {expanded && (
        <div className="notification-inline-panel">
          {unreadCount > 0 && (
            <div className="notification-inline-toolbar">
              <button
                type="button"
                className="notification-mark-all"
                onClick={handleMarkAllRead}
              >
                <CheckCheck size={14} />
                Tout lire
              </button>
            </div>
          )}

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
