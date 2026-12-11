import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  MessageSquare,
  Plus,
  Send,
  Search,
} from 'lucide-react'
import {
  ApiError,
  apiRequest,
  formatDateFr,
  type BackendPostForum,
  type BackendReponseForum,
} from '../api/client'
import type { LoggedUser } from './Auth'

type ForumProps = {
  currentUser: LoggedUser | null
  onRequireAuth: () => void
  onUnauthorized: () => void
  onBalanceChanged: () => void
}

function Forum({
  currentUser,
  onRequireAuth,
  onUnauthorized,
  onBalanceChanged,
}: ForumProps) {
  const [posts, setPosts] = useState<BackendPostForum[]>([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('recent')
  const [selectedPost, setSelectedPost] = useState<BackendPostForum | null>(
    null
  )
  const [reponses, setReponses] = useState<BackendReponseForum[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingReponses, setLoadingReponses] = useState(false)
  const [showNewForm, setShowNewForm] = useState(false)
  const [titre, setTitre] = useState('')
  const [descriptionPoste, setDescriptionPoste] = useState('')
  const [contenuReponse, setContenuReponse] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [acceptingId, setAcceptingId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  const chargerPosts = useCallback(async () => {
    if (!currentUser?.token) return
    setLoading(true)
    setError('')
    try {
      const data = await apiRequest<BackendPostForum[]>('/forum/posts', {
        token: currentUser.token,
      })
      setPosts(data)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger les discussions du forum.'
      )
    } finally {
      setLoading(false)
    }
  }, [currentUser?.token, onUnauthorized])

  useEffect(() => {
    if (!currentUser?.token) {
      setPosts([])
      setSelectedPost(null)
      setReponses([])
      return
    }
    chargerPosts()
  }, [currentUser?.token, chargerPosts])

  async function ouvrirPost(post: BackendPostForum) {
    if (!currentUser?.token) return
    setSelectedPost(post)
    setShowNewForm(false)
    setStatusMessage('')
    setError('')
    setLoadingReponses(true)
    try {
      const list = await apiRequest<BackendReponseForum[]>(
        `/forum/posts/${post.idPoste}/reponses`,
        { token: currentUser.token }
      )
      setReponses(list)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger les réponses.'
      )
    } finally {
      setLoadingReponses(false)
    }
  }

  async function handleCreatePost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!currentUser?.token) return
    setError('')
    setStatusMessage('')
    setSubmitting(true)
    try {
      await apiRequest<number>('/forum/posts', {
        method: 'POST',
        token: currentUser.token,
        body: {
          titre: titre.trim(),
          descriptionPoste: descriptionPoste.trim(),
        },
      })
      setTitre('')
      setDescriptionPoste('')
      setShowNewForm(false)
      setStatusMessage('Question publiée sur le forum !')
      await chargerPosts()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error ? err.message : 'Impossible de publier le sujet.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCreateReponse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!currentUser?.token || !selectedPost) return
    setError('')
    setStatusMessage('')
    setSubmitting(true)
    try {
      await apiRequest<number>(
        `/forum/posts/${selectedPost.idPoste}/reponses`,
        {
          method: 'POST',
          token: currentUser.token,
          body: { contenu: contenuReponse.trim() },
        }
      )
      setContenuReponse('')
      setStatusMessage('Réponse envoyée !')
      await ouvrirPost(selectedPost)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error ? err.message : "Impossible d'envoyer la réponse."
      )
    } finally {
      setSubmitting(false)
    }
  }

  async function handleAccepter(idReponse: number) {
    if (!currentUser?.token || !selectedPost) return
    setError('')
    setStatusMessage('')
    setAcceptingId(idReponse)
    try {
      await apiRequest<string>(`/forum/reponses/${idReponse}/accepter`, {
        method: 'POST',
        token: currentUser.token,
      })
      setStatusMessage(
        "Réponse acceptée ! L'auteur a reçu +5 tokens de récompense."
      )
      onBalanceChanged()
      await ouvrirPost(selectedPost)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'accepter cette réponse."
      )
    } finally {
      setAcceptingId(null)
    }
  }

  const filteredPosts = posts
  .filter((post) => {
    const query = search.trim().toLowerCase()

    const matchesSearch =
      post.titre.toLowerCase().includes(query) ||
      post.descriptionPoste.toLowerCase().includes(query)

    const matchesFilter =
      filter === 'all' ||
      post.idMatriculeEcam === currentUser?.matricule

    return matchesSearch && matchesFilter
  })
  .sort((a, b) => {
    const dateA = new Date(a.dateCreation).getTime()
    const dateB = new Date(b.dateCreation).getTime()

    return sort === 'recent'
      ? dateB - dateA
      : dateA - dateB
  })

  if (!currentUser) {
    return (
      <section className="module-page">
        <h2>Forum d'entraide</h2>
        <div className="auth-required-card">
          <p>
            Connectez-vous pour poser des questions, aider d'autres étudiants et
            gagner +5 tokens par réponse acceptée.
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

  if (selectedPost) {
    const dejaAcceptee = reponses.some((r) => r.estAcceptee)
    const estAuteurPost = selectedPost.idMatriculeEcam === currentUser.matricule

    return (
      <section className="module-page">
        <button
          type="button"
          className="back-button"
          onClick={() => {
            setSelectedPost(null)
            setReponses([])
            setStatusMessage('')
            setError('')
          }}
        >
          <ArrowLeft size={20} />
          Retour au forum
        </button>

        {statusMessage && (
          <p className="status-banner" role="status">
            {statusMessage}
          </p>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <article className="module-card forum-post-detail">
          <div className="module-card-meta">
            <span>Étudiant #{selectedPost.idMatriculeEcam}</span>
            <span>{formatDateFr(selectedPost.dateCreation)}</span>
          </div>
          <h2>{selectedPost.titre}</h2>
          <p className="module-description">{selectedPost.descriptionPoste}</p>
        </article>

        <h3 className="transactions-heading profile-purchases-heading">
          <MessageSquare size={22} />
          Réponses ({reponses.length})
        </h3>

        {loadingReponses ? (
          <p className="no-results">Chargement des réponses...</p>
        ) : reponses.length === 0 ? (
          <p className="no-results">Aucune réponse pour le moment.</p>
        ) : (
          <div className="module-list">
            {reponses.map((rep) => {
              const peutAccepter =
                estAuteurPost &&
                !dejaAcceptee &&
                rep.idMatriculeEcam !== currentUser.matricule

              return (
                <article
                  key={rep.idReponse}
                  className={`module-card ${
                    rep.estAcceptee ? 'forum-accepted-card' : ''
                  }`}
                >
                  <div className="module-card-meta">
                    <span>Étudiant #{rep.idMatriculeEcam}</span>
                    <span>{formatDateFr(rep.dateReponse)}</span>
                    {rep.estAcceptee && (
                      <span className="status-pill status-open">
                        <CheckCircle2 size={14} /> Réponse acceptée (+5 STK)
                      </span>
                    )}
                  </div>
                  <p className="module-description">{rep.contenu}</p>

                  {peutAccepter && (
                    <button
                      type="button"
                      className="submit-button inline-action-btn"
                      disabled={acceptingId === rep.idReponse}
                      onClick={() => handleAccepter(rep.idReponse)}
                    >
                      <CheckCircle2 size={16} />
                      {acceptingId === rep.idReponse
                        ? 'Validation...'
                        : 'Accepter cette réponse (+5 STK)'}
                    </button>
                  )}
                </article>
              )
            })}
          </div>
        )}

        <form
          className="sell-form module-inline-form"
          onSubmit={handleCreateReponse}
        >
          <label htmlFor="forum-reply">Votre réponse</label>
          <textarea
            id="forum-reply"
            rows={4}
            placeholder="Partagez votre explication ou solution..."
            value={contenuReponse}
            onChange={(event) => setContenuReponse(event.target.value)}
            maxLength={5000}
            required
          />
          <div className="form-actions">
            <button
              type="submit"
              className="submit-button"
              disabled={submitting}
            >
              <Send size={16} />
              {submitting ? 'Envoi...' : 'Répondre'}
            </button>
          </div>
        </form>
      </section>
    )
  }

  return (
    <section className="module-page">
      <div className="module-header">
        <div>
          <h2>Forum d'entraide</h2>
          <p>
            Posez vos questions de cours et gagnez +5 tokens lorsqu'une de vos
            réponses est acceptée.
          </p>
        </div>
        <button
          type="button"
          className="submit-button"
          onClick={() => {
            setShowNewForm((prev) => !prev)
            setError('')
            setStatusMessage('')
          }}
        >
          <Plus size={18} />
          {showNewForm ? 'Fermer' : 'Poser une question'}
        </button>
      </div>

      {statusMessage && (
        <p className="status-banner" role="status">
          {statusMessage}
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {showNewForm && (
        <form
          className="sell-form module-inline-form"
          onSubmit={handleCreatePost}
        >
          <label htmlFor="forum-title">Titre de la question *</label>
          <input
            id="forum-title"
            value={titre}
            onChange={(event) => setTitre(event.target.value)}
            placeholder="Ex. Comment résoudre une équation différentielle ?"
            maxLength={150}
            required
          />

          <label htmlFor="forum-desc">Détails *</label>
          <textarea
            id="forum-desc"
            rows={4}
            value={descriptionPoste}
            onChange={(event) => setDescriptionPoste(event.target.value)}
            placeholder="Expliquez où vous bloquez..."
            maxLength={5000}
            required
          />

          <div className="form-actions">
            <button
              type="button"
              className="cancel-button"
              onClick={() => setShowNewForm(false)}
            >
              Annuler
            </button>
            <button
              type="submit"
              className="submit-button"
              disabled={submitting}
            >
              <Send size={16} />
              {submitting ? 'Publication...' : 'Publier'}
            </button>
          </div>
        </form>
      )}

      <div className="forum-filters">
  <div className="search-bar">
    <Search size={22} />
    <input
      type="search"
      aria-label="Rechercher une question"
      placeholder="Rechercher une question..."
      value={search}
      onChange={(event) => setSearch(event.target.value)}
    />
  </div>

  <div className="category-buttons">
    <button
      type="button"
      className={`category-button ${filter === 'all' ? 'selected' : ''}`}
      onClick={() => setFilter('all')}
      aria-pressed={filter === 'all'}
    >
      Toutes les questions
    </button>

    <button
      type="button"
      className={`category-button ${filter === 'mine' ? 'selected' : ''}`}
      onClick={() => setFilter('mine')}
      aria-pressed={filter === 'mine'}
    >
      Mes questions
    </button>
  </div>

  <div className="results-toolbar">
    <p className="results-count">
      {filteredPosts.length} question
      {filteredPosts.length > 1 ? 's' : ''}
    </p>

    <select
      aria-label="Trier les questions"
      value={sort}
      onChange={(event) => setSort(event.target.value)}
    >
      <option value="recent">Plus récentes</option>
      <option value="oldest">Plus anciennes</option>
    </select>
  </div>
</div>

      {loading ? (
        <p className="no-results">Chargement des discussions...</p>
      ) : filteredPosts.length === 0 ? (
  <p className="no-results">
    Aucune question ne correspond à votre recherche.
  </p>
) : (
  <div className="module-list">
    {filteredPosts.map((post) => (
            <article className="module-card" key={post.idPoste}>
              <div className="module-card-meta">
                <span>Étudiant #{post.idMatriculeEcam}</span>
                <span>{formatDateFr(post.dateCreation)}</span>
              </div>
              <h3>{post.titre}</h3>
              <p className="module-description">{post.descriptionPoste}</p>
              <button
                type="button"
                className="secondary-action-btn"
                onClick={() => ouvrirPost(post)}
              >
                <MessageSquare size={16} />
                Voir les réponses
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default Forum
