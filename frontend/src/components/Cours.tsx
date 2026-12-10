import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Coins,
  Download,
  FileText,
  Plus,
  ShoppingCart,
  ThumbsDown,
  ThumbsUp,
  Upload,
} from 'lucide-react'
import {
  ApiError,
  apiDownloadFile,
  apiFormData,
  apiRequest,
  type BackendCours,
  type BackendMatiere,
} from '../api/client'
import type { LoggedUser } from './Auth'

type CoursProps = {
  currentUser: LoggedUser | null
  onRequireAuth: () => void
  onUnauthorized: () => void
  onBalanceChanged: () => void
}

function Cours({
  currentUser,
  onRequireAuth,
  onUnauthorized,
  onBalanceChanged,
}: CoursProps) {
  const [matieres, setMatieres] = useState<BackendMatiere[]>([])
  const [coursList, setCoursList] = useState<BackendCours[]>([])
  const [filterMatiere, setFilterMatiere] = useState('')
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [titre, setTitre] = useState('')
  const [description, setDescription] = useState('')
  const [prix, setPrix] = useState('10')
  const [idMatiere, setIdMatiere] = useState('')
  const [fichier, setFichier] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  const chargerCours = useCallback(async () => {
    if (!currentUser?.token) return
    setLoading(true)
    setError('')
    try {
      const [mats, list] = await Promise.all([
        apiRequest<BackendMatiere[]>('/matieres', {
          token: currentUser.token,
        }),
        apiRequest<BackendCours[]>('/cours', {
          token: currentUser.token,
        }),
      ])
      setMatieres(mats)
      if (mats.length > 0) {
        setIdMatiere((prev) => prev || String(mats[0].idMatiere))
      }
      setCoursList(list)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger les fiches de cours.'
      )
    } finally {
      setLoading(false)
    }
  }, [currentUser?.token, onUnauthorized])

  useEffect(() => {
    if (!currentUser?.token) {
      setCoursList([])
      setMatieres([])
      return
    }
    chargerCours()
  }, [currentUser?.token, chargerCours])

  const nomMatiere = (id: number) =>
    matieres.find((m) => m.idMatiere === id)?.nomMatiere ?? `Matière #${id}`

  async function handleUploadCours(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!currentUser?.token) return
    setError('')
    setStatusMessage('')

    if (!fichier) {
      setError('Veuillez sélectionner un fichier PDF.')
      return
    }

    const numericPrice = Number(prix)
    if (!Number.isSafeInteger(numericPrice) || numericPrice < 0) {
      setError('Le prix doit être un entier positif ou nul.')
      return
    }

    const formData = new FormData()
    formData.append('titre', titre.trim())
    formData.append('description', description.trim())
    formData.append('prix', String(numericPrice))
    formData.append('idMatiere', idMatiere)
    formData.append('fichier', fichier)

    setSubmitting(true)
    try {
      await apiFormData<number>('/cours', formData, currentUser.token)
      setTitre('')
      setDescription('')
      setPrix('10')
      setFichier(null)
      setShowForm(false)
      setStatusMessage('Cours PDF publié avec succès !')
      await chargerCours()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error ? err.message : 'Impossible de déposer ce cours.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  async function handleAcheter(cours: BackendCours) {
    if (!currentUser?.token) return
    setError('')
    setStatusMessage('')
    setBusyId(cours.idCours)
    try {
      await apiRequest<string>(`/cours/${cours.idCours}/acheter`, {
        method: 'POST',
        token: currentUser.token,
      })
      setStatusMessage(
        `Accès acquis pour « ${cours.titre} » ! Vous pouvez maintenant télécharger le PDF.`
      )
      onBalanceChanged()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error ? err.message : "Impossible d'acheter ce cours."
      )
    } finally {
      setBusyId(null)
    }
  }

  async function handleTelecharger(cours: BackendCours) {
    if (!currentUser?.token) return
    setError('')
    setStatusMessage('')
    setBusyId(cours.idCours)
    try {
      await apiDownloadFile(
        `/cours/${cours.idCours}/fichier`,
        currentUser.token,
        cours.nomOriginal || `cours-${cours.idCours}.pdf`
      )
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de télécharger ce PDF.'
      )
    } finally {
      setBusyId(null)
    }
  }

  async function handleVoter(cours: BackendCours, pour: boolean) {
    if (!currentUser?.token) return
    setError('')
    setStatusMessage('')
    setBusyId(cours.idCours)
    try {
      const msg = await apiRequest<string>(
        `/cours/${cours.idCours}/voter?pour=${pour}`,
        { method: 'POST', token: currentUser.token }
      )
      setStatusMessage(typeof msg === 'string' && msg ? msg : 'Vote enregistré')
      onBalanceChanged()
      await chargerCours()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error ? err.message : 'Impossible de voter sur ce cours.'
      )
    } finally {
      setBusyId(null)
    }
  }

  if (!currentUser) {
    return (
      <section className="module-page">
        <h2>Cours & Fiches PDF</h2>
        <div className="auth-required-card">
          <p>
            Connectez-vous pour consulter, télécharger ou partager vos synthèses
            et fiches de révision en PDF.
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

  const filteredCours = filterMatiere
    ? coursList.filter((c) => String(c.idMatiere) === filterMatiere)
    : coursList

  return (
    <section className="module-page">
      <div className="module-header">
        <div>
          <h2>Cours & Fiches PDF</h2>
          <p>
            Partagez vos synthèses PDF : à 3 votes positifs, l'auteur reçoit +10
            tokens de récompense.
          </p>
        </div>
        <button
          type="button"
          className="submit-button"
          onClick={() => {
            setShowForm((prev) => !prev)
            setError('')
            setStatusMessage('')
          }}
        >
          <Plus size={18} />
          {showForm ? 'Fermer' : 'Déposer un PDF'}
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

      {showForm && (
        <form
          className="sell-form module-inline-form"
          onSubmit={handleUploadCours}
        >
          <label htmlFor="cours-titre">Titre du cours *</label>
          <input
            id="cours-titre"
            value={titre}
            onChange={(event) => setTitre(event.target.value)}
            placeholder="Ex. Synthèse complète Thermodynamique"
            required
          />

          <div className="module-form-row">
            <div>
              <label htmlFor="cours-matiere">Matière *</label>
              <select
                id="cours-matiere"
                value={idMatiere}
                onChange={(event) => setIdMatiere(event.target.value)}
                required
              >
                {matieres.map((m) => (
                  <option key={m.idMatiere} value={m.idMatiere}>
                    {m.nomMatiere}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cours-prix">Prix (tokens, 0 = gratuit) *</label>
              <input
                id="cours-prix"
                type="number"
                min="0"
                step="1"
                value={prix}
                onChange={(event) => setPrix(event.target.value)}
                required
              />
            </div>
          </div>

          <label htmlFor="cours-desc">Description</label>
          <textarea
            id="cours-desc"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Chapitres couverts, exercices corrigés..."
          />

          <label htmlFor="cours-pdf">Fichier PDF (max 10 Mo) *</label>
          <input
            id="cours-pdf"
            type="file"
            accept="application/pdf,.pdf"
            onChange={(event) => setFichier(event.target.files?.[0] ?? null)}
            required
          />

          <div className="form-actions">
            <button
              type="button"
              className="cancel-button"
              onClick={() => setShowForm(false)}
            >
              Annuler
            </button>
            <button
              type="submit"
              className="submit-button"
              disabled={submitting}
            >
              <Upload size={16} />
              {submitting ? 'Envoi...' : 'Publier le cours'}
            </button>
          </div>
        </form>
      )}

      <div className="module-toolbar">
        <p className="results-count">
          {filteredCours.length} cours disponible
          {filteredCours.length > 1 ? 's' : ''}
        </p>

        <select
          aria-label="Filtrer par matière"
          className="module-select"
          value={filterMatiere}
          onChange={(event) => setFilterMatiere(event.target.value)}
        >
          <option value="">Toutes les matières</option>
          {matieres.map((m) => (
            <option key={m.idMatiere} value={m.idMatiere}>
              {m.nomMatiere}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="no-results">Chargement des cours...</p>
      ) : filteredCours.length === 0 ? (
        <p className="no-results">Aucun cours disponible dans cette matière.</p>
      ) : (
        <div className="module-list">
          {filteredCours.map((c) => {
            const estAuteur = c.idAuteur === currentUser.matricule
            const busy = busyId === c.idCours

            return (
              <article className="module-card" key={c.idCours}>
                <div className="module-card-meta">
                  <span className="status-pill status-info">
                    {nomMatiere(c.idMatiere)}
                  </span>
                  <span>
                    {estAuteur ? 'Votre cours' : `Auteur #${c.idAuteur}`}
                  </span>
                  <span>{c.dateDepot}</span>
                </div>

                <h3>
                  <FileText size={18} className="inline-icon" /> {c.titre}
                </h3>

                {c.description && (
                  <p className="module-description">{c.description}</p>
                )}

                <div className="module-facts">
                  <span className="fact-price">
                    <Coins size={16} />
                    {c.prix === 0 ? 'Gratuit' : `${c.prix} tokens`}
                  </span>
                  <span>{c.nomOriginal}</span>
                </div>

                <div className="module-actions">
                  {!estAuteur && (
                    <button
                      type="button"
                      className="submit-button inline-action-btn"
                      disabled={busy}
                      onClick={() => handleAcheter(c)}
                    >
                      <ShoppingCart size={16} />
                      {c.prix === 0
                        ? "Obtenir l'accès"
                        : `Acheter (${c.prix} STK)`}
                    </button>
                  )}

                  <button
                    type="button"
                    className="secondary-action-btn"
                    disabled={busy}
                    onClick={() => handleTelecharger(c)}
                  >
                    <Download size={16} />
                    Télécharger PDF
                  </button>

                  {!estAuteur && (
                    <div className="vote-buttons">
                      <button
                        type="button"
                        className="vote-btn up"
                        aria-label="Voter positivement"
                        disabled={busy}
                        onClick={() => handleVoter(c, true)}
                      >
                        <ThumbsUp size={15} /> Utile
                      </button>
                      <button
                        type="button"
                        className="vote-btn down"
                        aria-label="Signaler / voter négativement"
                        disabled={busy}
                        onClick={() => handleVoter(c, false)}
                      >
                        <ThumbsDown size={15} />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

export default Cours
