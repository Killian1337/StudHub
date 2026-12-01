import { useState } from 'react'
import { MessageCircle, Send, User, Package } from 'lucide-react'
import type { Conversation } from '../types/Message'

type MessagesProps = {
  conversations: Conversation[]
  selectedId: number | null
  onSelect: (id: number) => void
  onSend: (conversationId: number, content: string) => void
}

function Messages({
  conversations,
  selectedId,
  onSelect,
  onSend,
}: MessagesProps) {
  const [message, setMessage] = useState('')

  const selectedConversation = conversations.find(
    (conversation) => conversation.id === selectedId
  )

  function handleSend() {
    if (!message.trim() || !selectedConversation) return

    onSend(selectedConversation.id, message.trim())
    setMessage('')
  }

  return (
    <section className="messages-page">
      <h2>Mes messages</h2>
      <p>Échangez avec les acheteurs et les vendeurs de StudHub.</p>

      <div className="messaging-layout">

        <aside className="conversations-panel">
          <h3>Conversations</h3>

          {conversations.length === 0 && (
            <p>Aucune conversation pour le moment.</p>
          )}

          {conversations.map((conversation) => {
            const lastMessage =
              conversation.messages[conversation.messages.length - 1]

            const unreadCount = conversation.messages.filter(
              (item) => item.sender === 'other' && !item.read
            ).length

            return (
              <button
                key={conversation.id}
                type="button"
                className={`conversation-item ${
                  selectedId === conversation.id ? 'selected' : ''
                }`}
                onClick={() => {
                  onSelect(conversation.id)
                  setMessage('')
                }}
              >
                <div className="conversation-avatar">
                  <User size={24} />
                </div>

                <div className="conversation-info">
                  <strong>{conversation.participant}</strong>
                  <small>{conversation.productName}</small>
                  <p>
                    {lastMessage?.content || 'Nouvelle conversation'}
                  </p>
                </div>

                {unreadCount > 0 && (
                  <span className="unread-badge">
                    {unreadCount}
                  </span>
                )}
              </button>
            )
          })}
        </aside>

        <div className="chat-panel">
          {selectedConversation ? (
            <>
              <div className="chat-header">
                <div className="conversation-avatar">
                  <User size={24} />
                </div>

                <div>
                  <h3>{selectedConversation.participant}</h3>
                  <small>Conversation StudHub</small>
                </div>
              </div>

              <div className="chat-product">
                {selectedConversation.productImage.startsWith('/') ||
                selectedConversation.productImage.startsWith('http') ||
                selectedConversation.productImage.startsWith('data:image') ? (
                  <img
                    src={selectedConversation.productImage}
                    alt={selectedConversation.productName}
                  />
                ) : (
                  <Package size={32} />
                )}

                <div>
                  <small>Article concerné</small>
                  <strong>
                    {selectedConversation.productName}
                  </strong>
                </div>
              </div>

              <div className="chat-messages">
                {selectedConversation.messages.length === 0 && (
                  <p className="chat-empty">
                    Envoyez un premier message pour commencer
                    la conversation.
                  </p>
                )}

                {selectedConversation.messages.map((item) => (
                  <div
                    key={item.id}
                    className={`message-row ${item.sender}`}
                  >
                    <div className="message-bubble">
                      <p>{item.content}</p>
                      <small>{item.timestamp}</small>
                    </div>
                  </div>
                ))}
              </div>

              <form
                className="chat-input"
                onSubmit={(event) => {
                  event.preventDefault()
                  handleSend()
                }}
              >
                <input
                  type="text"
                  aria-label="Votre message"
                  placeholder="Écrivez votre message..."
                  value={message}
                  onChange={(event) =>
                    setMessage(event.target.value)
                  }
                />

                <button
                  type="submit"
                  disabled={!message.trim()}
                  aria-label="Envoyer le message"
                >
                  <Send size={22} />
                </button>
              </form>
            </>
          ) : (
            <div className="chat-placeholder">
              <MessageCircle size={64} />
              <h3>Vos conversations</h3>
              <p>
                Sélectionnez une conversation pour afficher
                vos messages.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export default Messages