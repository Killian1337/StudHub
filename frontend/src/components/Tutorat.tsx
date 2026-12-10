import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Plus,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import {
  ApiError,
  apiRequest,
  formatDateFr,
  type BackendMatiere,
  type BackendSeanceTutorat,
} from '../api/client'
import type { LoggedUser } from './Auth'

type TutoratProps = {
  currentUser: LoggedUser | null
  onRequireAuth: () => void
  onUnauthorized: () => void
  onBalanceChanged: () => void
}

function libelleStatut(statut: string): string {
  switch (statut) {
    case 'DISPONIBLE':
      return 'Disponible'
    case 'RESERVEE':
      return 'Réservée (séquestre)'
    case 'TERMINEE':
      return 'Terminée (à valider)'
    case 'VALIDEE':
      return 'Validée (payée)'
    case 'ANNULEE':
      return 'Annulée'
    default:
      return statut
  }
}

function Tutorat({
  currentUser,
  onRequireAuth,
  onUnauthorized,
  onBalanceChanged,
}: TutoratProps) {
  const [tab, setTab] = useState<'disponibles' | 'mes-seances'>('disponibles')
  const [matieres, setMatieres] = useState<BackendMatiere[]>([])
  const [filterMatiere, setFilterMatiere] = useState<string>('')
  const [seances, setSeances] = useState<BackendSeanceTutorat[]>([])
  const [mesSeances, setMesSeances] = useState<BackendSeanceTutorat[]>([])
  const [loading, setLoading] = useState(false)
  const [showNewForm, setShowNewForm] = useState(false)
  const [description, setDescription] = useState('')
  const [prixSeance, setPrixSeance] = useState('25')
  const [dureeSeance, setDureeSeance] = useState('60')
  const [dateHeure, setDateHeure] = useState('')
  const [idMatiere, setIdMatiere] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  const chargerTout = useCallback(async () => {
    if (!currentUser?.token) return
    setLoading(true)
    setError('')
    try {
      const query = filterMatiere ? `?matiere=${filterMatiere}` : ''
      const [mats, disp, mine] = await Promise.all([
        apiRequest<BackendMatiere[]>('/matieres', {
          token: currentUser.token,
        }),
        apiRequest<BackendSeanceTutorat[]>(`/tutorat/seances${query}`, {
          token: currentUser.token,
        }),
        apiRequest<BackendSeanceTutorat[]>('/tutorat/mes-seances', {
          token: currentUser.token,
        }),
      ])
      setMatieres(mats)
      if (mats.length > 0) {
        setIdMatiere((prev) => prev || String(mats[0].idMatiere))
      }
      setSeances(disp)
      setMesSeances(mine)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger les séances de tutorat.'
      )
    } finally {
      setLoading(false)
    }
  }, [currentUser?.token, filterMatiere, onUnauthorized])

  useEffect(() => {
    if (!currentUser?.token) {
      setSeances([])
      setMesSeances([])
      setMatieres([])
      return
    }
    chargerTout()
  }, [currentUser?.token, chargerTout])

  const nomMatiere = (id: number) =>
    matieres.find((m) => m.idMatiere === id)?.nomMatiere ?? `Matière #${id}`

  async function handlePublish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!currentUser?.token) return
    setError('')
    setStatusMessage('')

    const prix = Number(prixSeance)
    const duree = Number(dureeSeance)
    const matId = Number(idMatiere)
    if (!dateHeure || !Number.isSafeInteger(prix) || prix <= 0) {
      setError('Veuillez renseigner une date future et un prix valide.')
      return
    }

    const isoDate = dateHeure.length === 16 ? `${dateHeure}:00` : dateHeure
    setSubmitting(true)
    try {
      await apiRequest<number>('/tutorat/seances', {
        method: 'POST',
        token: currentUser.token,
        body: {
          description: description.trim(),
          prixSeance: prix,
          dateHeure: isoDate,
          dureeSeance: duree,
          idMatiere: matId,
        },
      })
      setDescription('')
      setDateHeure('')
      setShowNewForm(false)
      setStatusMessage('Séance de tutorat publiée !')
      await chargerTout()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de publier la séance.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  async function runAction(
    idSeance: number,
    action: 'reserver' | 'terminer' | 'valider' | 'annuler'
  ) {
    if (!currentUser?.token) return
    setError('')
    setStatusMessage('')
    setBusyId(idSeance)
    try {
      const msg = await apiRequest<string>(
        `/tutorat/seances/${idSeance}/${action}`,
        { method: 'POST', token: currentUser.token }
      )
      setStatusMessage(typeof msg === 'string' && msg ? msg : 'Action réussie.')
      onBalanceChanged()
      await chargerTout()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error ? err.message : "Impossible d'exécuter l'action."
      )
    } finally {
      setBusyId(null)
    }
  }

  if (!currentUser) {
    return (
      <section className="module-page">
        <h2>Tutorat entre étudiants</h2>
        <div className="auth-required-card">
          <p>
            Connectez-vous pour réserver une séance de tutorat sécurisée par
            séquestre (escrow) ou proposer votre aide.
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

  const listeAffichee = tab === 'disponibles' ? seances : mesSeances

  return (
    <section className="module-page">
      <div className="module-header">
        <div>
          <h2>Tutorat & Séquestre</h2>
          <p>
            Réservez une séance : vos tokens sont placés en séquestre et versés
            au tuteur uniquement après votre validation.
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
          {showNewForm ? 'Fermer' : 'Proposer une séance'}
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
          onSubmit={handlePublish}
        >
          <label htmlFor="tut-matiere">Matière *</label>
          <select
            id="tut-matiere"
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

          <label htmlFor="tut-desc">Sujet / Description *</label>
          <textarea
            id="tut-desc"
            rows={3}
            placeholder="Ex. Révision complète sur les équations différentielles..."
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            required
          />

          <div className="module-form-row">
            <div>
              <label htmlFor="tut-date">Date et heure *</label>
              <input
                id="tut-date"
                type="datetime-local"
                value={dateHeure}
                onChange={(event) => setDateHeure(event.target.value)}
                required
              />
            </div>

            <div>
              <label htmlFor="tut-duree">Durée (min) *</label>
              <input
                id="tut-duree"
                type="number"
                min="15"
                step="15"
                value={dureeSeance}
                onChange={(event) => setDureeSeance(event.target.value)}
                required
              />
            </div>

            <div>
              <label htmlFor="tut-prix">Prix (tokens) *</label>
              <input
                id="tut-prix"
                type="number"
                min="1"
                step="1"
                value={prixSeance}
                onChange={(event) => setPrixSeance(event.target.value)}
                required
              />
            </div>
          </div>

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
              {submitting ? 'Publication...' : 'Publier la séance'}
            </button>
          </div>
        </form>
      )}

      <div className="module-toolbar">
        <div className="category-buttons">
          <button
            type="button"
            className={`category-button ${tab === 'disponibles' ? 'selected' : ''}`}
            onClick={() => setTab('disponibles')}
          >
            Séances disponibles ({seances.length})
          </button>
          <button
            type="button"
            className={`category-button ${tab === 'mes-seances' ? 'selected' : ''}`}
            onClick={() => setTab('mes-seances')}
          >
            Mes séances ({mesSeances.length})
          </button>
        </div>

        {tab === 'disponibles' && (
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
        )}
      </div>

      {loading ? (
        <p className="no-results">Chargement des séances...</p>
      ) : listeAffichee.length === 0 ? (
        <p className="no-results">
          {tab === 'disponibles'
            ? 'Aucune séance disponible pour cette matière.'
            : "Vous n'avez aucune séance en tant que tuteur ou étudiant."}
        </p>
      ) : (
        <div className="module-list">
          {listeAffichee.map((s) => {
            const estTuteur = s.idTuteur === currentUser.matricule
            const estEtudiant = s.idEtudiant === currentUser.matricule
            const busy = busyId === s.idSeance

            return (
              <article className="module-card" key={s.idSeance}>
                <div className="module-card-meta">
                  <span className="status-pill status-info">
                    {nomMatiere(s.idMatiere)}
                  </span>
                  <span
                    className={`status-pill ${
                      s.statutSeance === 'DISPONIBLE' ||
                      s.statutSeance === 'VALIDEE'
                        ? 'status-open'
                        : s.statutSeance === 'ANNULEE'
                          ? 'status-closed'
                          : 'status-escrow'
                    }`}
                  >
                    {libelleStatut(s.statutSeance)}
                  </span>
                  <span>
                    {estTuteur
                      ? 'Vous êtes tuteur'
                      : estEtudiant
                        ? 'Vous êtes inscrit'
                        : `Tuteur #${s.idTuteur}`}
                  </span>
                </div>

                <h3>{s.description || 'Séance de tutorat'}</h3>

                <div className="module-facts">
                  <span>
                    <Calendar size={16} />
                    {formatDateFr(s.dateHeure)}
                  </span>
                  <span>
                    <Clock size={16} />
                    {s.dureeSeance} min
                  </span>
                  <span className="fact-price">
                    <Coins size={16} />
                    {s.prixSeance} tokens
                  </span>
                </div>

                <div className="module-actions">
                  {s.statutSeance === 'DISPONIBLE' && !estTuteur && (
                    <button
                      type="button"
                      className="submit-button inline-action-btn"
                      disabled={busy}
                      onClick={() => runAction(s.idSeance, 'reserver')}
                    >
                      <ShieldCheck size={16} />
                      {busy
                        ? 'Réservation...'
                        : `Réserver (${s.prixSeance} STK en séquestre)`}
                    </button>
                  )}

                  {s.statutSeance === 'RESERVEE' && estTuteur && (
                    <button
                      type="button"
                      className="submit-button inline-action-btn"
                      disabled={busy}
                      onClick={() => runAction(s.idSeance, 'terminer')}
                    >
                      <CheckCircle2 size={16} />
                      {busy ? 'Mise à jour...' : 'Marquer comme terminée'}
                    </button>
                  )}

                  {s.statutSeance === 'TERMINEE' && estEtudiant && (
                    <button
                      type="button"
                      className="submit-button inline-action-btn"
                      disabled={busy}
                      onClick={() => runAction(s.idSeance, 'valider')}
                    >
                      <CheckCircle2 size={16} />
                      {busy ? 'Validation...' : 'Valider et payer le tuteur'}
                    </button>
                  )}

                  {((s.statutSeance === 'DISPONIBLE' && estTuteur) ||
                    (s.statutSeance === 'RESERVEE' &&
                      (estTuteur || estEtudiant))) && (
                    <button
                      type="button"
                      className="danger-button"
                      disabled={busy}
                      onClick={() => runAction(s.idSeance, 'annuler')}
                    >
                      <XCircle size={16} />
                      {s.statutSeance === 'RESERVEE'
                        ? 'Annuler (rembourser séquestre)'
                        : 'Annuler la séance'}
                    </button>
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

export default Tutorat
