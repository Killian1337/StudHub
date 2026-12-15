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
  Search,
  CheckCircle2,
} from 'lucide-react'
import {
  ApiError,
  apiDownloadFile,
  apiFormData,
  apiRequest,
  formatDateFr,
  type BackendCours,
  type BackendMatiere,
} from '../api/client'
import type { LoggedUser } from './Auth'
import { useUiFeedback } from '../context/UiFeedbackContext'

type CoursProps = {
  currentUser: LoggedUser | null
  onRequireAuth: () => void
  onUnauthorized: () => void
  onBalanceChanged: () => void
}

type CourseVotes = Record<number, boolean>

function readPurchasedCourses(matricule?: number): number[] {
  if (matricule === undefined) return []

  try {
    const saved = localStorage.getItem(
      `studhub_purchased_courses_${matricule}`
    )

    if (!saved) return []

    const parsed: unknown = JSON.parse(saved)

    return Array.isArray(parsed)
      ? parsed.filter(
          (id): id is number =>
            typeof id === 'number' && Number.isSafeInteger(id)
        )
      : []
  } catch {
    return []
  }
}

function readCourseVotes(matricule?: number): CourseVotes {
  if (matricule === undefined) return {}

  try {
    const saved = localStorage.getItem(
      `studhub_course_votes_${matricule}`
    )

    if (!saved) return {}

    const parsed: unknown = JSON.parse(saved)

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }

    const votes: CourseVotes = {}

    for (const [id, vote] of Object.entries(parsed)) {
      if (Number.isSafeInteger(Number(id)) && typeof vote === 'boolean') {
        votes[Number(id)] = vote
      }
    }

    return votes
  } catch {
    return {}
  }
}

function Cours({
  currentUser,
  onRequireAuth,
  onUnauthorized,
  onBalanceChanged,
}: CoursProps) {
  const { confirm, showToast } = useUiFeedback()
  const [matieres, setMatieres] = useState<BackendMatiere[]>([])
  const [coursList, setCoursList] = useState<BackendCours[]>([])
  const [filterMatiere, setFilterMatiere] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('recent')

  const [purchasedIds, setPurchasedIds] = useState<number[]>(() =>
    readPurchasedCourses(currentUser?.matricule)
  )

  const [votes, setVotes] = useState<CourseVotes>(() =>
    readCourseVotes(currentUser?.matricule)
  )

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

  useEffect(() => {
    if (currentUser?.matricule === undefined) return

    try {
      localStorage.setItem(
        `studhub_purchased_courses_${currentUser.matricule}`,
        JSON.stringify(purchasedIds)
      )
    } catch {
      // Le stockage local peut être indisponible.
    }
  }, [purchasedIds, currentUser?.matricule])

  useEffect(() => {
    if (currentUser?.matricule === undefined) return

    try {
      localStorage.setItem(
        `studhub_course_votes_${currentUser.matricule}`,
        JSON.stringify(votes)
      )
    } catch {
      // Le stockage local peut être indisponible.
    }
  }, [votes, currentUser?.matricule])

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
    matieres.find((m) => m.idMatiere === id)?.nomMatiere ??
    `Matière #${id}`

  async function handleUploadCours(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!currentUser?.token) return

    setError('')
    setStatusMessage('')

    if (!titre.trim()) {
      setError('Veuillez renseigner un titre.')
      return
    }

    if (!fichier) {
      setError('Veuillez sélectionner un fichier PDF.')
      return
    }

    if (!fichier.name.toLowerCase().endsWith('.pdf')) {
      setError('Seuls les fichiers PDF sont acceptés.')
      return
    }

    if (fichier.size > 10 * 1024 * 1024) {
      setError('Le fichier PDF ne doit pas dépasser 10 Mo.')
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
        err instanceof Error
          ? err.message
          : 'Impossible de déposer ce cours.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  async function handleAcheter(cours: BackendCours) {
    if (!currentUser?.token || busyId !== null) return

    if (
      purchasedIds.includes(cours.idCours) ||
      cours.idAuteur === currentUser.matricule
    ) {
      return
    }

    if (cours.prix > 0) {
      const confirmed = await confirm({
        title: 'Acheter ce cours',
        message: `Voulez-vous acheter « ${cours.titre} » pour ${cours.prix} STK ?`,
        confirmLabel: `Acheter (${cours.prix} STK)`,
      })

      if (!confirmed) return
    }

    setError('')
    setStatusMessage('')
    setBusyId(cours.idCours)

    try {
      await apiRequest<string>(`/cours/${cours.idCours}/acheter`, {
        method: 'POST',
        token: currentUser.token,
      })

      setPurchasedIds((prev) =>
        prev.includes(cours.idCours)
          ? prev
          : [...prev, cours.idCours]
      )

      const msg = `Accès acquis pour « ${cours.titre} » ! Vous pouvez maintenant télécharger le PDF.`
      setStatusMessage(msg)
      showToast(msg, 'success')

      onBalanceChanged()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }

      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'acheter ce cours."
      )
    } finally {
      setBusyId(null)
    }
  }

  async function handleTelecharger(cours: BackendCours) {
    if (!currentUser?.token || busyId !== null) return

    const estAuteur = cours.idAuteur === currentUser.matricule
    const estAchete = purchasedIds.includes(cours.idCours)

    if (!estAuteur && !estAchete) {
      setError('Vous devez acheter ce cours avant de le télécharger.')
      return
    }

    setError('')
    setStatusMessage('')
    setBusyId(cours.idCours)

    try {
      await apiDownloadFile(
        `/cours/${cours.idCours}/fichier`,
        currentUser.token,
        cours.nomOriginal || `cours-${cours.idCours}.pdf`
      )

      setStatusMessage(
        `Téléchargement de « ${cours.titre} » lancé.`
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
    if (!currentUser?.token || busyId !== null) return

    if (cours.idAuteur === currentUser.matricule) {
      setError('Vous ne pouvez pas voter pour votre propre cours.')
      return
    }

    if (!purchasedIds.includes(cours.idCours)) {
      setError('Vous devez acheter ce cours avant de voter.')
      return
    }

    if (votes[cours.idCours] !== undefined) {
      setError('Vous avez déjà voté pour ce cours.')
      return
    }

    setError('')
    setStatusMessage('')
    setBusyId(cours.idCours)

    try {
      const msg = await apiRequest<string>(
        `/cours/${cours.idCours}/voter?pour=${pour}`,
        {
          method: 'POST',
          token: currentUser.token,
        }
      )

      setVotes((prev) => ({
        ...prev,
        [cours.idCours]: pour,
      }))

      setStatusMessage(
        typeof msg === 'string' && msg
          ? msg
          : pour
            ? 'Votre vote positif a bien été enregistré !'
            : 'Votre vote négatif a bien été enregistré.'
      )

      onBalanceChanged()

      await chargerCours()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }

      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de voter sur ce cours.'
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
            Connectez-vous pour consulter, télécharger ou partager
            vos synthèses et fiches de révision en PDF.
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

  const filteredCours = coursList
    .filter((c) => {
      const query = search.trim().toLowerCase()

      const matchesSearch =
        c.titre.toLowerCase().includes(query) ||
        (c.description ?? '').toLowerCase().includes(query) ||
        nomMatiere(c.idMatiere).toLowerCase().includes(query)

      const matchesMatiere =
        !filterMatiere ||
        String(c.idMatiere) === filterMatiere

      const matchesFilter =
        filter === 'all' ||
        (filter === 'free' && c.prix === 0) ||
        (filter === 'mine' && c.idAuteur === currentUser.matricule) ||
        (filter === 'purchased' && purchasedIds.includes(c.idCours))

      return matchesSearch && matchesMatiere && matchesFilter
    })
    .sort((a, b) => {
      if (sort === 'price-asc') {
        return a.prix - b.prix
      }

      if (sort === 'price-desc') {
        return b.prix - a.prix
      }

      return (
        new Date(b.dateDepot).getTime() -
        new Date(a.dateDepot).getTime()
      )
    })

  return (
    <section className="module-page">
      <div className="module-header">
        <div>
          <h2>Cours & Fiches PDF</h2>

          <p>
            Partagez vos synthèses PDF : à 3 votes positifs,
            l'auteur reçoit +10 STK de récompense.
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
          <label htmlFor="cours-titre">
            Titre du cours *
          </label>

          <input
            id="cours-titre"
            value={titre}
            onChange={(event) => setTitre(event.target.value)}
            placeholder="Ex. Synthèse complète Thermodynamique"
            required
          />

          <div className="module-form-row">
            <div>
              <label htmlFor="cours-matiere">
                Matière *
              </label>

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
              <label htmlFor="cours-prix">
                Prix (STK, 0 = gratuit) *
              </label>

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

          <label htmlFor="cours-desc">
            Description
          </label>

          <textarea
            id="cours-desc"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Chapitres couverts, exercices corrigés..."
          />

          <label htmlFor="cours-pdf">
            Fichier PDF (max 10 Mo) *
          </label>

          <input
            id="cours-pdf"
            type="file"
            accept="application/pdf,.pdf"
            onChange={(event) =>
              setFichier(event.target.files?.[0] ?? null)
            }
            required
          />

          {fichier && (
            <p className="results-count">
              {fichier.name} —{' '}
              {(fichier.size / (1024 * 1024)).toFixed(2)} Mo
            </p>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="cancel-button"
              disabled={submitting}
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

      <div className="forum-filters">
        <div className="search-bar">
          <Search size={22} />

          <input
            type="search"
            aria-label="Rechercher un cours"
            placeholder="Rechercher un cours, une matière..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div className="category-buttons">
          <button
            type="button"
            className={`category-button ${filter === 'all' ? 'selected' : ''}`}
            aria-pressed={filter === 'all'}
            onClick={() => setFilter('all')}
          >
            Tous les cours
          </button>

          <button
            type="button"
            className={`category-button ${filter === 'free' ? 'selected' : ''}`}
            aria-pressed={filter === 'free'}
            onClick={() => setFilter('free')}
          >
            Gratuits
          </button>

          <button
            type="button"
            className={`category-button ${filter === 'purchased' ? 'selected' : ''}`}
            aria-pressed={filter === 'purchased'}
            onClick={() => setFilter('purchased')}
          >
            Mes achats
          </button>

          <button
            type="button"
            className={`category-button ${filter === 'mine' ? 'selected' : ''}`}
            aria-pressed={filter === 'mine'}
            onClick={() => setFilter('mine')}
          >
            Mes publications
          </button>
        </div>

        <div className="module-toolbar">
          <select
            aria-label="Filtrer par matière"
            className="module-select"
            value={filterMatiere}
            onChange={(event) =>
              setFilterMatiere(event.target.value)
            }
          >
            <option value="">Toutes les matières</option>

            {matieres.map((m) => (
              <option key={m.idMatiere} value={m.idMatiere}>
                {m.nomMatiere}
              </option>
            ))}
          </select>

          <select
            aria-label="Trier les cours"
            className="module-select"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
          >
            <option value="recent">Plus récents</option>
            <option value="price-asc">Prix croissant</option>
            <option value="price-desc">Prix décroissant</option>
          </select>
        </div>

        <p className="results-count">
          {filteredCours.length} cours disponible
          {filteredCours.length > 1 ? 's' : ''}
        </p>
      </div>

      {loading ? (
        <p className="no-results">
          Chargement des cours...
        </p>
      ) : filteredCours.length === 0 ? (
        <p className="no-results">
          Aucun cours ne correspond à votre recherche.
        </p>
      ) : (
        <div className="module-list">
          {filteredCours.map((c) => {
            const estAuteur =
              c.idAuteur === currentUser.matricule

            const estAchete =
              purchasedIds.includes(c.idCours)

            const peutTelecharger = estAuteur || estAchete

            const voteUtilisateur = votes[c.idCours]

            const aDejaVote = voteUtilisateur !== undefined

            const busy = busyId !== null

            return (
              <article
                className="module-card"
                key={c.idCours}
              >
                <div className="module-card-meta">
                  <span className="status-pill status-info">
                    {nomMatiere(c.idMatiere)}
                  </span>

                  <span>
                    {estAuteur
                      ? 'Votre cours'
                      : `Auteur #${c.idAuteur}`}
                  </span>

                  <span>
                    {formatDateFr(c.dateDepot)}
                  </span>

                  {estAchete && (
                    <span className="course-acquired">
                      <CheckCircle2 size={15} />
                      Accès acquis
                    </span>
                  )}
                </div>

                <div className="course-title">
                  <div className="course-pdf-icon">
                    <FileText size={28} />
                    <span>PDF</span>
                  </div>

                  <div>
                    <h3>{c.titre}</h3>

                    <p className="results-count">
                      Document PDF
                    </p>
                  </div>
                </div>

                {c.description && (
                  <p className="module-description">
                    {c.description}
                  </p>
                )}

                <div className="module-facts">
                  <span
                    className={`fact-price ${c.prix === 0 ? 'course-free' : ''}`}
                  >
                    <Coins size={16} />

                    {c.prix === 0
                      ? 'Gratuit'
                      : `${c.prix} STK`}
                  </span>

                  <span>{c.nomOriginal}</span>
                </div>

                <div className="module-actions">
                  {!estAuteur && !estAchete && (
                    <button
                      type="button"
                      className="submit-button inline-action-btn"
                      disabled={busy}
                      onClick={() => handleAcheter(c)}
                    >
                      <ShoppingCart size={16} />

                      {busyId === c.idCours
                        ? 'Traitement...'
                        : c.prix === 0
                          ? "Obtenir l'accès"
                          : `Acheter (${c.prix} STK)`}
                    </button>
                  )}

                  {peutTelecharger && (
                    <button
                      type="button"
                      className="submit-button inline-action-btn"
                      disabled={busy}
                      onClick={() => handleTelecharger(c)}
                    >
                      <Download size={16} />
                      Télécharger PDF
                    </button>
                  )}

                  {!estAuteur && estAchete && (
                    <div className="vote-buttons">
                      <button
                        type="button"
                        className="vote-btn up"
                        aria-label="Voter positivement"
                        aria-pressed={voteUtilisateur === true}
                        disabled={busy || aDejaVote}
                        onClick={() => handleVoter(c, true)}
                        style={
                          voteUtilisateur === true
                            ? {
                                backgroundColor: '#dcfce7',
                                color: '#15803d',
                                borderColor: '#16a34a',
                                opacity: 1,
                              }
                            : undefined
                        }
                      >
                        <ThumbsUp
                          size={15}
                          fill={
                            voteUtilisateur === true
                              ? 'currentColor'
                              : 'none'
                          }
                        />

                        {voteUtilisateur === true
                          ? 'Vote enregistré'
                          : 'Utile'}
                      </button>

                      <button
                        type="button"
                        className="vote-btn down"
                        aria-label="Voter négativement"
                        aria-pressed={voteUtilisateur === false}
                        disabled={busy || aDejaVote}
                        onClick={() => handleVoter(c, false)}
                        style={
                          voteUtilisateur === false
                            ? {
                                backgroundColor: '#fee2e2',
                                color: '#b91c1c',
                                borderColor: '#dc2626',
                                opacity: 1,
                              }
                            : undefined
                        }
                      >
                        <ThumbsDown
                          size={15}
                          fill={
                            voteUtilisateur === false
                              ? 'currentColor'
                              : 'none'
                          }
                        />

                        {voteUtilisateur === false
                          ? 'Vote enregistré'
                          : 'Pas utile'}
                      </button>
                    </div>
                  )}
                </div>

                {!estAuteur && !estAchete && (
                  <p
                    className="results-count"
                    style={{ marginTop: '12px' }}
                  >
                    Obtenez ce cours pour accéder au PDF et donner votre avis.
                  </p>
                )}

                {aDejaVote && !estAuteur && estAchete && (
                  <p
                    className="results-count"
                    role="status"
                    style={{ marginTop: '12px' }}
                  >
                    <CheckCircle2
                      size={15}
                      style={{
                        verticalAlign: 'middle',
                        marginRight: '6px',
                        color: '#16a34a',
                      }}
                    />
                    Merci, votre avis a été enregistré.
                  </p>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

export default Cours