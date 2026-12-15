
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
  Search,
  GraduationCap,
  Users,
  Star,
  ChevronRight,
  Pencil,
  Save,
} from 'lucide-react'
import {
  ApiError,
  apiRequest,
  type BackendMatiere,
  type BackendSeanceTutorat,
} from '../api/client'
import {
  confirmOptionsTutorat,
  formatDateSeanceHumaine,
  libelleStatutTutorat,
  type TutoratAction,
} from '../utils/tutorat'
import { useUiFeedback } from '../context/UiFeedbackContext'
import type { LoggedUser } from './Auth'
import StarRatingEditor from './StarRatingEditor'

type TutoratProps = {
  currentUser: LoggedUser | null
  userBalance: number | null
  balanceHidden: boolean
  onRequireAuth: () => void
  onUnauthorized: () => void
  onBalanceChanged: () => void
  onViewTutor: (tutorMatricule: number) => void
}

function toDatetimeLocalValue(isoDate: string): string {
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) return isoDate.slice(0, 16)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}T${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`
}

function Tutorat({
  currentUser,
  userBalance,
  balanceHidden,
  onRequireAuth,
  onUnauthorized,
  onBalanceChanged,
  onViewTutor,
}: TutoratProps) {
  const { confirm, showToast } = useUiFeedback()
  const [tab, setTab] = useState<'disponibles' | 'mes-seances'>('disponibles')
  const [matieres, setMatieres] = useState<BackendMatiere[]>([])
  const [filterMatiere, setFilterMatiere] = useState('')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('date')
  const [roleFilter, setRoleFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('')
  const [seances, setSeances] = useState<BackendSeanceTutorat[]>([])
  const [mesSeances, setMesSeances] = useState<BackendSeanceTutorat[]>([])
  const [loading, setLoading] = useState(false)
  const [showNewForm, setShowNewForm] = useState(false)
  const [editingSeanceId, setEditingSeanceId] = useState<number | null>(null)
  const [description, setDescription] = useState('')
  const [prixSeance, setPrixSeance] = useState('25')
  const [dureeSeance, setDureeSeance] = useState('60')
  const [dateHeure, setDateHeure] = useState('')
  const [idMatiere, setIdMatiere] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [ratingSeanceId, setRatingSeanceId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  const chargerTout = useCallback(async () => {
    if (!currentUser?.token) return

    setLoading(true)
    setError('')

    try {
      const [mats, disp, mine] = await Promise.all([
        apiRequest<BackendMatiere[]>('/matieres', {
          token: currentUser.token,
        }),
        apiRequest<BackendSeanceTutorat[]>('/tutorat/seances', {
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
  }, [currentUser?.token, onUnauthorized])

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
    matieres.find((m) => m.idMatiere === id)?.nomMatiere ??
    `Matière #${id}`

  async function handlePublish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!currentUser?.token || submitting) return

    setError('')
    setStatusMessage('')

    const prix = Number(prixSeance)
    const duree = Number(dureeSeance)
    const matId = Number(idMatiere)
    const selectedDate = new Date(dateHeure).getTime()

    if (!description.trim()) {
      setError('Veuillez renseigner une description.')
      return
    }

    if (
      !dateHeure ||
      !Number.isFinite(selectedDate) ||
      selectedDate <= Date.now()
    ) {
      setError('Veuillez sélectionner une date future.')
      return
    }

    if (!Number.isSafeInteger(prix) || prix <= 0) {
      setError('Le prix doit être un entier strictement positif.')
      return
    }

    if (
      !Number.isSafeInteger(duree) ||
      duree < 15 ||
      duree % 15 !== 0
    ) {
      setError('La durée doit être un multiple de 15 minutes.')
      return
    }

    if (!matieres.some((m) => m.idMatiere === matId)) {
      setError('Veuillez sélectionner une matière valide.')
      return
    }

    const isoDate =
      dateHeure.length === 16 ? `${dateHeure}:00` : dateHeure

    setSubmitting(true)

    try {
      const isEditing = editingSeanceId !== null
      await apiRequest(
        isEditing ? `/tutorat/seances/${editingSeanceId}` : '/tutorat/seances',
        {
          method: isEditing ? 'PUT' : 'POST',
          token: currentUser.token,
          body: {
            description: description.trim(),
            prixSeance: prix,
            dateHeure: isoDate,
            dureeSeance: duree,
            idMatiere: matId,
          },
        }
      )

      setDescription('')
      setDateHeure('')
      setPrixSeance('25')
      setDureeSeance('60')
      setEditingSeanceId(null)
      setShowNewForm(false)
      setTab('mes-seances')
      setSearch('')
      setFilterMatiere('')
      setRoleFilter('all')
      setStatusFilter('')
      const successMsg = isEditing
        ? 'Séance de tutorat modifiée avec succès !'
        : 'Séance de tutorat publiée avec succès !'
      setStatusMessage(successMsg)
      showToast(successMsg, 'success')

      await chargerTout()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }

      setError(
        err instanceof Error
          ? err.message
          : editingSeanceId !== null
            ? 'Impossible de modifier la séance.'
            : 'Impossible de publier la séance.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  function startEditSeance(seance: BackendSeanceTutorat) {
    setEditingSeanceId(seance.idSeance)
    setDescription(seance.description ?? '')
    setPrixSeance(String(seance.prixSeance))
    setDureeSeance(String(seance.dureeSeance))
    setDateHeure(toDatetimeLocalValue(seance.dateHeure))
    setIdMatiere(String(seance.idMatiere))
    setError('')
    setStatusMessage('')
    setShowNewForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function closeForm() {
    setShowNewForm(false)
    setEditingSeanceId(null)
    setDescription('')
    setDateHeure('')
    setPrixSeance('25')
    setDureeSeance('60')
    setError('')
  }

  async function runAction(
    seance: BackendSeanceTutorat,
    action: TutoratAction
  ) {
    if (!currentUser?.token || busyId !== null) return

    const ok = await confirm(confirmOptionsTutorat(seance, action))
    if (!ok) return

    setError('')
    setStatusMessage('')
    setBusyId(seance.idSeance)

    try {
      const msg = await apiRequest<string>(
        `/tutorat/seances/${seance.idSeance}/${action}`,
        {
          method: 'POST',
          token: currentUser.token,
        }
      )

      const finalMsg =
        typeof msg === 'string' && msg ? msg : 'Action réussie.'
      setStatusMessage(finalMsg)
      showToast(finalMsg, 'success')

      if (action === 'reserver') {
        setTab('mes-seances')
        setSearch('')
        setFilterMatiere('')
        setRoleFilter('all')
        setStatusFilter('')
      }

      onBalanceChanged()
      await chargerTout()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }

      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'exécuter l'action."
      )
    } finally {
      setBusyId(null)
    }
  }

  async function handleRateSeance(
    idSeance: number,
    note: number,
    commentaire: string
  ) {
    if (!currentUser?.token || ratingSeanceId !== null) return
    const commNettoye = commentaire.trim()
    setError('')
    setStatusMessage('')
    setRatingSeanceId(idSeance)

    try {
      await apiRequest(`/tutorat/seances/${idSeance}/noter`, {
        method: 'POST',
        token: currentUser.token,
        body: {
          note,
          commentaire: commNettoye ? commNettoye : null,
        },
      })
      const msg = `Merci ! Votre avis (${note}/5) a été enregistré.`
      setStatusMessage(msg)
      showToast(msg, 'success')
      await chargerTout()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer votre avis."
      )
    } finally {
      setRatingSeanceId(null)
    }
  }

  if (!currentUser) {
    return (
      <section className="module-page">
        <h2>Tutorat entre étudiants</h2>

        <div className="auth-required-card">
          <p>
            Connectez-vous pour réserver une séance de tutorat
            ou proposer votre aide aux autres étudiants.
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

  const listeAffichee = (
    tab === 'disponibles' ? seances : mesSeances
  )
    .filter((s) => {
      const query = search.trim().toLowerCase()

      const matchesSearch =
        (s.description ?? '').toLowerCase().includes(query) ||
        nomMatiere(s.idMatiere).toLowerCase().includes(query) ||
        (s.tuteurNomAffiche ?? '').toLowerCase().includes(query) ||
        (s.etudiantNomAffiche ?? '').toLowerCase().includes(query)

      const matchesMatiere =
        !filterMatiere ||
        String(s.idMatiere) === filterMatiere

      const matchesRole =
        tab === 'disponibles' ||
        roleFilter === 'all' ||
        (roleFilter === 'tuteur' &&
          s.idTuteur === currentUser.matricule) ||
        (roleFilter === 'etudiant' &&
          s.idEtudiant === currentUser.matricule)

      const matchesStatus =
        tab === 'disponibles' ||
        !statusFilter ||
        s.statutSeance === statusFilter

      return (
        matchesSearch &&
        matchesMatiere &&
        matchesRole &&
        matchesStatus
      )
    })
    .sort((a, b) => {
      if (sort === 'price-asc') {
        return a.prixSeance - b.prixSeance
      }

      if (sort === 'price-desc') {
        return b.prixSeance - a.prixSeance
      }

      if (sort === 'duration') {
        return a.dureeSeance - b.dureeSeance
      }

      return (
        new Date(a.dateHeure).getTime() -
        new Date(b.dateHeure).getTime()
      )
    })

  return (
    <section className="module-page">
      <div className="module-header">
        <div>
          <h2>Tutorat entre étudiants</h2>

          <p>
            Trouvez un tuteur, révisez ensemble ou partagez
            vos connaissances en échange de STK.
          </p>
        </div>

        <button
          type="button"
          className="submit-button"
          disabled={submitting}
          onClick={() => {
            if (showNewForm) {
              closeForm()
            } else {
              setEditingSeanceId(null)
              setShowNewForm(true)
              setError('')
              setStatusMessage('')
            }
          }}
        >
          <Plus size={18} />
          {showNewForm ? 'Fermer' : 'Proposer une séance'}
        </button>
      </div>

      <div className="tutorat-compact-bar">
        <div className="tutorat-security-inline">
          <ShieldCheck size={18} />
          <span>
            <strong>Paiement protégé :</strong> vos STK sont versés au tuteur
            uniquement après votre confirmation.
          </span>
        </div>

        <div className="tutorat-mini-stats">
          <span className="tutorat-mini-stat">
            <GraduationCap size={15} />
            <strong>{seances.length}</strong> disponible
            {seances.length > 1 ? 's' : ''}
          </span>
          <span className="tutorat-mini-stat">
            <Users size={15} />
            <strong>
              {
                mesSeances.filter(
                  (s) => s.idTuteur === currentUser.matricule
                ).length
              }
            </strong>{' '}
            comme tuteur
          </span>
          <span className="tutorat-mini-stat">
            <Calendar size={15} />
            <strong>
              {
                mesSeances.filter(
                  (s) => s.idEtudiant === currentUser.matricule
                ).length
              }
            </strong>{' '}
            comme étudiant
          </span>
        </div>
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
          <h3>
            {editingSeanceId !== null
              ? 'Modifier la séance de tutorat'
              : 'Proposer une séance de tutorat'}
          </h3>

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

          <label htmlFor="tut-desc">
            Sujet / Description *
          </label>

          <textarea
            id="tut-desc"
            rows={3}
            placeholder="Ex. Révision des équations différentielles..."
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            required
          />

          <div className="module-form-row">
            <div>
              <label htmlFor="tut-date">
                Date et heure *
              </label>

              <input
                id="tut-date"
                type="datetime-local"
                value={dateHeure}
                onChange={(event) => setDateHeure(event.target.value)}
                required
              />
            </div>

            <div>
              <label htmlFor="tut-duree">
                Durée (min) *
              </label>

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
              <label htmlFor="tut-prix">
                Prix (STK) *
              </label>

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
              disabled={submitting}
              onClick={closeForm}
            >
              Annuler
            </button>

            <button
              type="submit"
              className="submit-button"
              disabled={submitting}
            >
              {editingSeanceId !== null ? (
                <Save size={16} />
              ) : (
                <Send size={16} />
              )}
              {submitting
                ? editingSeanceId !== null
                  ? 'Enregistrement...'
                  : 'Publication...'
                : editingSeanceId !== null
                  ? 'Enregistrer les modifications'
                  : 'Publier la séance'}
            </button>
          </div>
        </form>
      )}

      <div className="forum-filters">
        <div className="search-bar">
          <Search size={22} />

          <input
            type="search"
            aria-label="Rechercher une séance"
            placeholder="Rechercher une séance, une matière..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div className="category-buttons">
          <button
            type="button"
            className={`category-button ${
              tab === 'disponibles' ? 'selected' : ''
            }`}
            aria-pressed={tab === 'disponibles'}
            onClick={() => {
              setTab('disponibles')
              setRoleFilter('all')
              setStatusFilter('')
            }}
          >
            Séances disponibles ({seances.length})
          </button>

          <button
            type="button"
            className={`category-button ${
              tab === 'mes-seances' ? 'selected' : ''
            }`}
            aria-pressed={tab === 'mes-seances'}
            onClick={() => setTab('mes-seances')}
          >
            Mes séances ({mesSeances.length})
          </button>
        </div>

        {tab === 'mes-seances' && (
          <div className="category-buttons">
            {[
              ['all', 'Toutes'],
              ['tuteur', 'Comme tuteur'],
              ['etudiant', 'Comme étudiant'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`category-button ${
                  roleFilter === value ? 'selected' : ''
                }`}
                aria-pressed={roleFilter === value}
                onClick={() => setRoleFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <div className="module-toolbar">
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

          {tab === 'mes-seances' && (
            <select
              aria-label="Filtrer par statut"
              className="module-select"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">Tous les statuts</option>
              <option value="DISPONIBLE">Disponibles</option>
              <option value="RESERVEE">Réservées</option>
              <option value="TERMINEE">À valider</option>
              <option value="VALIDEE">Validées</option>
              <option value="ANNULEE">Annulées</option>
            </select>
          )}

          <select
            aria-label="Trier les séances"
            className="module-select"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
          >
            <option value="date">Date croissante</option>
            <option value="price-asc">Prix croissant</option>
            <option value="price-desc">Prix décroissant</option>
            <option value="duration">Durée croissante</option>
          </select>
        </div>

        <p className="results-count">
          {listeAffichee.length} séance
          {listeAffichee.length > 1 ? 's' : ''}
        </p>
      </div>

      {loading ? (
        <p className="no-results">
          Chargement des séances...
        </p>
      ) : listeAffichee.length === 0 ? (
        <div className="tutorat-empty">
          <Calendar size={36} />

          <h3>Aucune séance trouvée</h3>

          <p>
            {tab === 'disponibles'
              ? 'Essayez de modifier vos critères de recherche.'
              : 'Aucune séance personnelle ne correspond à vos filtres.'}
          </p>

          <button
            type="button"
            className="secondary-action-btn"
            onClick={() => {
              setSearch('')
              setFilterMatiere('')
              setRoleFilter('all')
              setStatusFilter('')
            }}
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : (
        <div className="module-list tutorat-grid">
          {listeAffichee.map((s) => {
            const estTuteur =
              s.idTuteur === currentUser.matricule

            const estEtudiant =
              s.idEtudiant === currentUser.matricule

            const busy = busyId !== null
            const actionEnCours = busyId === s.idSeance
            const { label: dateLabel, isSoon } = formatDateSeanceHumaine(
              s.dateHeure
            )
            const insufficientBalance =
              s.statutSeance === 'DISPONIBLE' &&
              !estTuteur &&
              userBalance !== null &&
              userBalance < s.prixSeance
            const missingStk =
              insufficientBalance && userBalance !== null
                ? s.prixSeance - userBalance
                : 0

            const tuteurNom =
              s.tuteurNomAffiche || `Étudiant #${s.idTuteur}`
            const etudiantNom =
              s.etudiantNomAffiche ||
              (s.idEtudiant !== null ? `Étudiant #${s.idEtudiant}` : null)

            return (
              <article
                className="module-card tutorat-card"
                key={s.idSeance}
              >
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
                    {libelleStatutTutorat(s.statutSeance)}
                  </span>

                  {isSoon &&
                    (s.statutSeance === 'DISPONIBLE' ||
                      s.statutSeance === 'RESERVEE') && (
                      <span className="status-pill status-soon">Bientôt</span>
                    )}
                </div>

                <div className="tutorat-title">
                  <div className="tutorat-card-icon">
                    <GraduationCap size={30} />
                  </div>

                  <div>
                    <h3>
                      {s.description || 'Séance de tutorat'}
                    </h3>

                    <div className="tutorat-author-row">
                      {estTuteur ? (
                        <p>
                          {etudiantNom
                            ? `Vous êtes le tuteur · Étudiant : ${etudiantNom}`
                            : 'Vous êtes le tuteur'}
                        </p>
                      ) : (
                        <button
                          type="button"
                          className="tutor-link-btn"
                          onClick={() => onViewTutor(s.idTuteur)}
                        >
                          <span>
                            {estEtudiant
                              ? `Inscrit · Tuteur : ${tuteurNom}`
                              : `Tuteur : ${tuteurNom}`}
                          </span>
                          <span className="tutor-link-rating">
                            <Star
                              size={13}
                              className={
                                s.noteTuteur !== null &&
                                s.noteTuteur !== undefined &&
                                (s.nbAvisTuteur ?? 0) > 0
                                  ? 'star-filled'
                                  : 'star-empty'
                              }
                            />
                            {s.noteTuteur !== null &&
                            s.noteTuteur !== undefined &&
                            (s.nbAvisTuteur ?? 0) > 0
                              ? `${s.noteTuteur.toFixed(1)} (${s.nbAvisTuteur})`
                              : 'Nouveau'}
                          </span>
                          <ChevronRight size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="tutorat-facts">
                  <div>
                    <Calendar size={20} />
                    <span>Date et heure</span>
                    <strong>{dateLabel}</strong>
                  </div>

                  <div>
                    <Clock size={20} />
                    <span>Durée</span>
                    <strong>{s.dureeSeance} min</strong>
                  </div>

                  <div>
                    <Coins size={20} />
                    <span>Prix</span>
                    <strong className="tutorat-price">
                      {s.prixSeance} STK
                    </strong>
                  </div>
                </div>

                {s.statutSeance === 'RESERVEE' && (
                  <div className="tutorat-notice">
                    <ShieldCheck size={18} />
                    Paiement mis de côté jusqu'à la fin de la séance.
                  </div>
                )}

                {s.statutSeance === 'TERMINEE' && (
                  <div className="tutorat-notice">
                    <Clock size={18} />
                    En attente de validation par l'étudiant.
                  </div>
                )}

                {s.statutSeance === 'VALIDEE' && (
                  <div className="tutorat-notice tutorat-success">
                    <CheckCircle2 size={18} />
                    Séance validée et paiement effectué.
                  </div>
                )}

                {s.statutSeance === 'VALIDEE' && estEtudiant && (
                  <StarRatingEditor
                    label="Noter le tuteur :"
                    placeholder="Ajouter un commentaire sur la séance (optionnel)..."
                    noteDonnee={s.noteDonnee}
                    commentaireDonne={s.commentaireDonne}
                    disabled={ratingSeanceId !== null}
                    submitting={ratingSeanceId === s.idSeance}
                    onSubmit={(note, commentaire) =>
                      handleRateSeance(s.idSeance, note, commentaire)
                    }
                  />
                )}

                <div className="module-actions">
                  {s.statutSeance === 'DISPONIBLE' &&
                    !estTuteur && (
                      <button
                        type="button"
                        className="submit-button inline-action-btn"
                        disabled={busy || insufficientBalance}
                        onClick={() => runAction(s, 'reserver')}
                      >
                        <ShieldCheck size={16} />

                        {insufficientBalance
                          ? balanceHidden
                            ? 'Solde insuffisant'
                            : `Solde insuffisant (manque ${missingStk} STK)`
                          : actionEnCours
                            ? 'Réservation...'
                            : `Réserver (${s.prixSeance} STK)`}
                      </button>
                    )}

                  {s.statutSeance === 'DISPONIBLE' && estTuteur && (
                    <button
                      type="button"
                      className="secondary-action-btn"
                      disabled={busy}
                      onClick={() => startEditSeance(s)}
                    >
                      <Pencil size={15} />
                      Modifier
                    </button>
                  )}

                  {s.statutSeance === 'RESERVEE' &&
                    estTuteur && (
                      <button
                        type="button"
                        className="submit-button inline-action-btn"
                        disabled={busy}
                        onClick={() => runAction(s, 'terminer')}
                      >
                        <CheckCircle2 size={16} />

                        {actionEnCours
                          ? 'Mise à jour...'
                          : 'Marquer comme terminée'}
                      </button>
                    )}

                  {s.statutSeance === 'TERMINEE' &&
                    estEtudiant && (
                      <button
                        type="button"
                        className="submit-button inline-action-btn"
                        disabled={busy}
                        onClick={() => runAction(s, 'valider')}
                      >
                        <CheckCircle2 size={16} />

                        {actionEnCours
                          ? 'Validation...'
                          : 'Valider et payer le tuteur'}
                      </button>
                    )}

                  {((s.statutSeance === 'DISPONIBLE' &&
                    estTuteur) ||
                    (s.statutSeance === 'RESERVEE' &&
                      (estTuteur || estEtudiant))) && (
                    <button
                      type="button"
                      className="danger-button"
                      disabled={busy}
                      onClick={() => runAction(s, 'annuler')}
                    >
                      <XCircle size={16} />

                      {s.statutSeance === 'RESERVEE'
                        ? 'Annuler la réservation'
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
