import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowLeft,
  MessageCircle,
  RefreshCw,
  Send,
  User,
} from 'lucide-react'
import {
  ApiError,
  apiRequest,
  formatDateFr,
  getOffreFallback,
  resolveOffreImageUrl,
  type BackendConversationResume,
  type BackendMessage,
} from '../api/client'
import type { LoggedUser } from './Auth'

type MessagesProps = {
  currentUser: LoggedUser | null
  initialConversationId: number | null
  onRequireAuth: () => void
  onUnauthorized: () => void
  onUnreadCountChange: (count: number) => void
  onViewProduct: (idOffre: number) => void
}

function nomInterlocuteur(
  conv: BackendConversationResume,
  myMatricule: number
): string {
  const jeSuisVendeur = conv.idVendeur === myMatricule
  if (jeSuisVendeur) {
    return conv.acheteurNomAffiche || `Étudiant #${conv.idAcheteur}`
  }
  return conv.vendeurNomAffiche || `Étudiant #${conv.idVendeur}`
}

function Messages({
  currentUser,
  initialConversationId,
  onRequireAuth,
  onUnauthorized,
  onUnreadCountChange,
  onViewProduct,
}: MessagesProps) {
  const [conversations, setConversations] = useState<
    BackendConversationResume[]
  >([])
  const [selectedId, setSelectedId] = useState<number | null>(
    initialConversationId
  )
  const [messages, setMessages] = useState<BackendMessage[]>([])
  const [draft, setDraft] = useState('')
  const [loadingList, setLoadingList] = useState(false)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const chatEndRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (initialConversationId !== null) {
      setSelectedId(initialConversationId)
    }
  }, [initialConversationId])

  const chargerConversations = useCallback(
    async (silent = false) => {
      if (!currentUser?.token) return
      if (!silent) setLoadingList(true)
      try {
        const list = await apiRequest<BackendConversationResume[]>(
          '/conversations',
          { token: currentUser.token }
        )
        setConversations(list)
        const totalNonLus = list.reduce((sum, c) => sum + (c.nonLus || 0), 0)
        onUnreadCountChange(totalNonLus)
        setSelectedId((prev) => {
          if (prev !== null && list.some((c) => c.idConversation === prev)) {
            return prev
          }
          if (
            initialConversationId !== null &&
            list.some((c) => c.idConversation === initialConversationId)
          ) {
            return initialConversationId
          }
          return prev
        })
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          onUnauthorized()
          return
        }
        if (!silent) {
          setError(
            err instanceof Error
              ? err.message
              : 'Impossible de charger vos conversations.'
          )
        }
      } finally {
        if (!silent) setLoadingList(false)
      }
    },
    [
      currentUser?.token,
      initialConversationId,
      onUnauthorized,
      onUnreadCountChange,
    ]
  )

  const chargerMessages = useCallback(
    async (idConversation: number, silent = false) => {
      if (!currentUser?.token) return
      if (!silent) setLoadingMessages(true)
      try {
        const list = await apiRequest<BackendMessage[]>(
          `/conversations/${idConversation}/messages`,
          { token: currentUser.token }
        )
        setMessages(list)
        setConversations((prev) => {
          const updated = prev.map((c) =>
            c.idConversation === idConversation ? { ...c, nonLus: 0 } : c
          )
          const total = updated.reduce((sum, c) => sum + (c.nonLus || 0), 0)
          onUnreadCountChange(total)
          return updated
        })
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          onUnauthorized()
          return
        }
        if (!silent) {
          setError(
            err instanceof Error
              ? err.message
              : 'Impossible de charger les messages.'
          )
        }
      } finally {
        if (!silent) setLoadingMessages(false)
      }
    },
    [currentUser?.token, onUnauthorized, onUnreadCountChange]
  )

  useEffect(() => {
    if (!currentUser?.token) {
      setConversations([])
      setMessages([])
      setSelectedId(null)
      return
    }
    chargerConversations(false)
  }, [currentUser?.token, chargerConversations])

  useEffect(() => {
    if (!currentUser?.token || selectedId === null) {
      setMessages([])
      return
    }
    setError('')
    chargerMessages(selectedId, false)
  }, [currentUser?.token, selectedId, chargerMessages])

  // Rafraîchissement léger toutes les 4s quand la messagerie est ouverte
  useEffect(() => {
    if (!currentUser?.token) return
    const timer = window.setInterval(() => {
      chargerConversations(true)
      if (selectedId !== null) {
        chargerMessages(selectedId, true)
      }
    }, 4000)
    return () => window.clearInterval(timer)
  }, [currentUser?.token, selectedId, chargerConversations, chargerMessages])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, selectedId])

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!currentUser?.token || selectedId === null || !draft.trim() || sending) {
      return
    }
    setError('')
    setSending(true)
    try {
      await apiRequest(`/conversations/${selectedId}/messages`, {
        method: 'POST',
        token: currentUser.token,
        body: { contenu: draft.trim() },
      })
      setDraft('')
      await Promise.all([
        chargerMessages(selectedId, true),
        chargerConversations(true),
      ])
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'envoyer le message."
      )
    } finally {
      setSending(false)
    }
  }

  if (!currentUser) {
    return (
      <section className="messages-page">
        <h2>Mes messages</h2>
        <div className="auth-required-card">
          <p>
            Connectez-vous pour discuter avec les acheteurs et les vendeurs
            StudHub.
          </p>
          <button
            type="button"
            className="submit-button"
            onClick={onRequireAuth}
          >
            Se connecter
          </button>
        </div>
      </section>
    )
  }

  const selectedConversation = conversations.find(
    (c) => c.idConversation === selectedId
  )

  return (
    <section className="messages-page">
      <div className="module-header">
        <div>
          <h2>Mes messages</h2>
          <p>
            Échangez avec les acheteurs et les vendeurs pour organiser vos
            remises sur le campus ECAM.
          </p>
        </div>

        <button
          type="button"
          className="secondary-action-btn"
          disabled={loadingList}
          onClick={() => {
            chargerConversations(false)
            if (selectedId !== null) chargerMessages(selectedId, false)
          }}
        >
          <RefreshCw size={16} />
          Actualiser
        </button>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div
        className={`messaging-layout ${
          selectedConversation ? 'has-selection' : ''
        }`}
      >
        <aside className="conversations-panel">
          <h3>Conversations ({conversations.length})</h3>

          {loadingList && conversations.length === 0 ? (
            <p className="chat-empty">Chargement...</p>
          ) : conversations.length === 0 ? (
            <p className="chat-empty">
              Aucune conversation pour le moment. Cliquez sur « Contacter le
              vendeur » sur une annonce pour démarrer un échange.
            </p>
          ) : (
            <div className="conversations-list">
              {conversations.map((conv) => {
                const participant = nomInterlocuteur(
                  conv,
                  currentUser.matricule
                )
                const roleLabel =
                  conv.idVendeur === currentUser.matricule
                    ? 'Acheteur'
                    : 'Vendeur'

                return (
                  <button
                    key={conv.idConversation}
                    type="button"
                    className={`conversation-item ${
                      selectedId === conv.idConversation ? 'selected' : ''
                    }`}
                    onClick={() => {
                      setSelectedId(conv.idConversation)
                      setDraft('')
                    }}
                  >
                    <div className="conversation-avatar">
                      <User size={22} />
                    </div>

                    <div className="conversation-info">
                      <div className="conversation-top-row">
                        <strong>{participant}</strong>
                        <span className="conversation-role">{roleLabel}</span>
                      </div>
                      <small>{conv.titreOffre}</small>
                      <p>{conv.dernierMessage || 'Nouvelle conversation'}</p>
                    </div>

                    {conv.nonLus > 0 && (
                      <span className="unread-badge">{conv.nonLus}</span>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </aside>

        <div className="chat-panel">
          {selectedConversation ? (
            <>
              <div className="chat-header">
                <button
                  type="button"
                  className="chat-mobile-back"
                  aria-label="Retour aux conversations"
                  onClick={() => setSelectedId(null)}
                >
                  <ArrowLeft size={20} />
                </button>

                <div className="conversation-avatar">
                  <User size={22} />
                </div>

                <div>
                  <h3>
                    {nomInterlocuteur(
                      selectedConversation,
                      currentUser.matricule
                    )}
                  </h3>
                  <small>
                    {selectedConversation.idVendeur === currentUser.matricule
                      ? 'Acheteur intéressé'
                      : 'Vendeur ECAM'}
                  </small>
                </div>
              </div>

              <button
                type="button"
                className="chat-product"
                onClick={() => onViewProduct(selectedConversation.idOffre)}
              >
                <img
                  src={
                    selectedConversation.imageOffre
                      ? resolveOffreImageUrl(selectedConversation.imageOffre)
                      : getOffreFallback(selectedConversation.titreOffre).image
                  }
                  alt={selectedConversation.titreOffre}
                />

                <div className="chat-product-info">
                  <small>Annonce concernée</small>
                  <strong>{selectedConversation.titreOffre}</strong>
                </div>
              </button>

              <div className="chat-messages">
                {loadingMessages && messages.length === 0 ? (
                  <p className="chat-empty">Chargement des messages...</p>
                ) : messages.length === 0 ? (
                  <p className="chat-empty">
                    Envoyez un premier message pour convenir d'un rendez-vous ou
                    poser une question.
                  </p>
                ) : (
                  messages.map((item) => {
                    const isMe = item.idExpediteur === currentUser.matricule
                    return (
                      <div
                        key={item.idMessage}
                        className={`message-row ${isMe ? 'me' : 'other'}`}
                      >
                        <div className="message-bubble">
                          <p>{item.contenu}</p>
                          <small>{formatDateFr(item.dateEnvoi)}</small>
                        </div>
                      </div>
                    )
                  })
                )}
                <div ref={chatEndRef} />
              </div>

              <form className="chat-input" onSubmit={handleSend}>
                <input
                  type="text"
                  aria-label="Votre message"
                  placeholder="Écrivez votre message..."
                  maxLength={1000}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                />

                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  aria-label="Envoyer le message"
                >
                  <Send size={20} />
                </button>
              </form>
            </>
          ) : (
            <div className="chat-placeholder">
              <MessageCircle size={56} />
              <h3>Vos conversations</h3>
              <p>
                Sélectionnez une conversation à gauche pour afficher vos
                messages.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export default Messages
