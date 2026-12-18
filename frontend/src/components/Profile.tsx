
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  LogOut,
  ShoppingBag,
  Tag,
  Trash2,
  Wallet,
  CheckCircle2,
  Clock,
  MessageCircle,
  ShieldCheck,
  XCircle,
  Search,
  Package,
  Calendar,
  Pencil,
  GraduationCap,
  ChevronDown,
  ChevronRight,
} from 'lucide-react'
import {
  ApiError,
  apiRequest,
  formatDateFr,
  getOffreFallback,
  resolveOffreImageUrl,
  type BackendMatiere,
  type BackendOffre,
  type BackendSeanceTutorat,
  type BackendSoldeResponse,
  type BackendTransactionMarketplace,
  type BackendUtilisateur,
} from '../api/client'
import {
  actionRequiseTutorat,
  confirmOptionsTutorat,
  formatDateSeanceHumaine,
  isSeanceEnAttente,
  libelleStatutTutorat,
  type TutoratAction,
} from '../utils/tutorat'
import { useUiFeedback } from '../context/UiFeedbackContext'
import type { LoggedUser } from './Auth'
import StarRatingEditor from './StarRatingEditor'

type ProfileProps = {
  currentUser: LoggedUser | null
  balanceHidden: boolean
  onRequireAuth: () => void
  onUnauthorized: () => void
  onLogout: () => void
  onMarketplaceChanged: () => void
  onContactOffer: (idOffre: number, idAcheteur?: number) => Promise<void>
  onEditOffer: (offre: BackendOffre) => void
  onViewTutor: (tutorMatricule: number) => void
}

function libelleStatutTransaction(statut: string, role: 'buyer' | 'seller'): string {
  switch (statut) {
    case 'EN_SEQUESTRE':
      return 'En attente de remise'
    case 'VALIDE':
      return role === 'buyer' ? 'Achat validé' : 'Vente validée'
    case 'ANNULEE':
      return 'Annulée (remboursée)'
    default:
      return statut
  }
}

function OfferImage({
  image,
  title,
}: {
  image?: string | null
  title: string
}) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [image])

  const src =
    image && !failed
      ? resolveOffreImageUrl(image)
      : getOffreFallback(title).image

  return (
    <div className="profile-offer-image">
      <img
        src={src}
        alt={title}
        loading="lazy"
        onError={() => {
          if (!failed) {
            setFailed(true)
          }
        }}
      />
    </div>
  )
}

type SectionKey = 'tutorat' | 'ventes' | 'achats' | 'annonces'

type ProfileSectionProps = {
  icon: ReactNode
  title: string
  count: number
  pendingCount?: number
  pendingLabel?: string
  open: boolean
  onToggle: () => void
  children: ReactNode
}

function ProfileSection({
  icon,
  title,
  count,
  pendingCount = 0,
  pendingLabel = 'en attente',
  open,
  onToggle,
  children,
}: ProfileSectionProps) {
  return (
    <div className={`profile-accordion ${open ? 'is-open' : ''}`}>
      <button
        type="button"
        className="profile-accordion-header"
        aria-expanded={open}
        onClick={onToggle}
      >
        <span className="profile-accordion-title">
          {icon}
          <span>{title}</span>
          <span className="profile-accordion-count">{count}</span>
        </span>

        <span className="profile-accordion-right">
          {pendingCount > 0 && (
            <span className="profile-accordion-pending">
              {pendingCount} {pendingLabel}
            </span>
          )}
          <ChevronDown size={20} className="profile-accordion-chevron" />
        </span>
      </button>

      {open && <div className="profile-accordion-body">{children}</div>}
    </div>
  )
}

function Profile({
  currentUser,
  balanceHidden,
  onRequireAuth,
  onUnauthorized,
  onLogout,
  onMarketplaceChanged,
  onContactOffer,
  onEditOffer,
  onViewTutor,
}: ProfileProps) {
  const { confirm, showToast } = useUiFeedback()
  const [profil, setProfil] = useState<BackendUtilisateur | null>(null)
  const [solde, setSolde] = useState<number | null>(null)
  const [achats, setAchats] = useState<BackendTransactionMarketplace[]>([])
  const [ventes, setVentes] = useState<BackendTransactionMarketplace[]>([])
  const [mesOffres, setMesOffres] = useState<BackendOffre[]>([])
  const [seancesTutorat, setSeancesTutorat] = useState<BackendSeanceTutorat[]>(
    []
  )
  const [matieres, setMatieres] = useState<BackendMatiere[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [actionMessage, setActionMessage] = useState('')
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [ratingTxId, setRatingTxId] = useState<number | null>(null)
  const [ratingSeanceId, setRatingSeanceId] = useState<number | null>(null)
  const [busyTxId, setBusyTxId] = useState<number | null>(null)
  const [busySeanceId, setBusySeanceId] = useState<number | null>(null)

  const [search, setSearch] = useState('')
  const [offerFilter, setOfferFilter] = useState('all')
  const [purchaseFilter, setPurchaseFilter] = useState('all')
  const [tutoratFilter, setTutoratFilter] = useState('all')
  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>(
    {
      tutorat: false,
      ventes: false,
      achats: false,
      annonces: false,
    }
  )
  const initializedOpenRef = useRef(false)

  const chargerDonnees = useCallback(async () => {
    if (!currentUser?.token) {
      setProfil(null)
      setSolde(null)
      setAchats([])
      setVentes([])
      setMesOffres([])
      setSeancesTutorat([])
      setMatieres([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')
    try {
      const [
        user,
        soldeRes,
        achatsList,
        ventesList,
        offres,
        seancesList,
        matieresList,
      ] = await Promise.all([
        apiRequest<BackendUtilisateur>('/utilisateurs/moi', {
          token: currentUser.token,
        }),
        apiRequest<BackendSoldeResponse>('/tokens/solde', {
          token: currentUser.token,
        }),
        apiRequest<BackendTransactionMarketplace[]>('/marketplace/achats', {
          token: currentUser.token,
        }),
        apiRequest<BackendTransactionMarketplace[]>('/marketplace/ventes', {
          token: currentUser.token,
        }),
        apiRequest<BackendOffre[]>('/marketplace/mes-offres', {
          token: currentUser.token,
        }),
        apiRequest<BackendSeanceTutorat[]>('/tutorat/mes-seances', {
          token: currentUser.token,
        }),
        apiRequest<BackendMatiere[]>('/matieres', {
          token: currentUser.token,
        }),
      ])
      setProfil(user)
      setSolde(soldeRes.solde)
      setAchats(achatsList)
      setVentes(ventesList)
      setMesOffres(offres)
      setSeancesTutorat(seancesList)
      setMatieres(matieresList)

      if (!initializedOpenRef.current) {
        initializedOpenRef.current = true
        setOpenSections({
          tutorat: seancesList.some(isSeanceEnAttente),
          ventes: ventesList.some((v) => v.statut === 'EN_SEQUESTRE'),
          achats: achatsList.some((a) => a.statut === 'EN_SEQUESTRE'),
          annonces: false,
        })
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger votre profil.'
      )
    } finally {
      setLoading(false)
    }
  }, [currentUser?.token, onUnauthorized])

  useEffect(() => {
    setActionMessage('')
    chargerDonnees()
  }, [chargerDonnees])

  useEffect(() => {
    initializedOpenRef.current = false
    setSearch('')
    setOfferFilter('all')
    setPurchaseFilter('all')
    setTutoratFilter('all')
    setOpenSections({
      tutorat: false,
      ventes: false,
      achats: false,
      annonces: false,
    })
  }, [currentUser?.matricule])

  function toggleSection(key: SectionKey) {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  async function handleTutoratAction(
    seance: BackendSeanceTutorat,
    action: Exclude<TutoratAction, 'reserver'>
  ) {
    if (!currentUser?.token || busySeanceId !== null) return
    const ok = await confirm(confirmOptionsTutorat(seance, action))
    if (!ok) return

    setError('')
    setActionMessage('')
    setBusySeanceId(seance.idSeance)

    try {
      const msg = await apiRequest<string>(
        `/tutorat/seances/${seance.idSeance}/${action}`,
        {
          method: 'POST',
          token: currentUser.token,
        }
      )
      const finalMsg =
        typeof msg === 'string' && msg ? msg : 'Séance mise à jour.'
      setActionMessage(finalMsg)
      showToast(finalMsg, 'success')
      await chargerDonnees()
      onMarketplaceChanged()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de mettre à jour la séance de tutorat."
      )
    } finally {
      setBusySeanceId(null)
    }
  }

  async function handleDeleteOffer(
    idOffre: number,
    titre: string
  ) {
    if (!currentUser?.token || deletingId !== null) return

    const confirmed = await confirm({
      title: "Retirer l'annonce",
      message: `Voulez-vous vraiment retirer l'annonce « ${titre} » de la marketplace ?`,
      confirmLabel: 'Retirer',
      danger: true,
    })

    if (!confirmed) return

    setError('')
    setActionMessage('')
    setDeletingId(idOffre)

    try {
      await apiRequest(`/marketplace/offres/${idOffre}`, {
        method: 'DELETE',
        token: currentUser.token,
      })

      setMesOffres((prev) =>
        prev.filter((o) => o.idOffre !== idOffre)
      )

      const msg = `Annonce « ${titre} » retirée avec succès.`
      setActionMessage(msg)
      showToast(msg, 'success')

      onMarketplaceChanged()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de retirer l'annonce."
      )
    } finally {
      setDeletingId(null)
    }
  }

  async function handleValidateTransaction(idTransaction: number) {
    if (!currentUser?.token || busyTxId !== null) return
    setError('')
    setActionMessage('')
    setBusyTxId(idTransaction)
    try {
      const msg = await apiRequest<string>(
        `/marketplace/transactions/${idTransaction}/valider`,
        {
          method: 'POST',
          token: currentUser.token,
        }
      )
      const finalMsg =
        typeof msg === 'string' && msg ? msg : 'Validation enregistrée.'
      setActionMessage(finalMsg)
      showToast(finalMsg, 'success')
      await chargerDonnees()
      onMarketplaceChanged()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de valider cette remise.'
      )
    } finally {
      setBusyTxId(null)
    }
  }

  async function handleCancelTransaction(
    idTransaction: number,
    titre: string
  ) {
    if (!currentUser?.token || busyTxId !== null) return
    const confirmed = await confirm({
      title: 'Annuler la transaction',
      message: `Annuler l'achat de « ${titre} » ? L'acheteur sera remboursé et l'annonce remise en ligne.`,
      confirmLabel: 'Oui, annuler',
      danger: true,
    })
    if (!confirmed) return

    setError('')
    setActionMessage('')
    setBusyTxId(idTransaction)
    try {
      const msg = await apiRequest<string>(
        `/marketplace/transactions/${idTransaction}/annuler`,
        {
          method: 'POST',
          token: currentUser.token,
        }
      )
      const finalMsg =
        typeof msg === 'string' && msg
          ? msg
          : 'Transaction annulée et STK remboursés.'
      setActionMessage(finalMsg)
      showToast(finalMsg, 'success')
      await chargerDonnees()
      onMarketplaceChanged()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'annuler cette transaction."
      )
    } finally {
      setBusyTxId(null)
    }
  }

  async function handleRateTransaction(
    idTransaction: number,
    note: number,
    commentaire: string
  ) {
    if (!currentUser?.token || ratingTxId !== null) return

    const commNettoye = commentaire.trim()

    setError('')
    setActionMessage('')
    setRatingTxId(idTransaction)

    try {
      await apiRequest(
        `/marketplace/transactions/${idTransaction}/noter`,
        {
          method: 'POST',
          token: currentUser.token,
          body: {
            note,
            commentaire: commNettoye ? commNettoye : null,
          },
        }
      )

      setAchats((prev) =>
        prev.map((a) =>
          a.idTransaction === idTransaction
            ? {
                ...a,
                noteDonnee: note,
                commentaireDonne: commNettoye || null,
              }
            : a
        )
      )

      const msg = `Merci ! Votre avis (${note}/5) a été enregistré.`
      setActionMessage(msg)
      showToast(msg, 'success')

      onMarketplaceChanged()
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
      setRatingTxId(null)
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
    setActionMessage('')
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

      setSeancesTutorat((prev) =>
        prev.map((s) =>
          s.idSeance === idSeance
            ? {
                ...s,
                noteDonnee: note,
                commentaireDonne: commNettoye || null,
              }
            : s
        )
      )

      const msg = `Merci ! Votre avis tuteur (${note}/5) a été enregistré.`
      setActionMessage(msg)
      showToast(msg, 'success')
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
      <section className="profile-page">
        <h2>Mon profil</h2>

        <div className="auth-required-card">
          <p>
            Connectez-vous pour consulter vos informations étudiantes.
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

  const prenom = profil?.prenom ?? currentUser.prenom
  const nom = profil?.nom ?? currentUser.nom

  const activeOffers = mesOffres.filter((o) => o.disponible).length
  const inactiveOffers = mesOffres.filter((o) => !o.disponible).length

  const filteredOffers = mesOffres
    .filter((offre) => {
      const query = search.trim().toLowerCase()

      const matchesSearch =
        offre.titre.toLowerCase().includes(query) ||
        (offre.description ?? '').toLowerCase().includes(query) ||
        (offre.categorie ?? '').toLowerCase().includes(query)

      const matchesFilter =
        offerFilter === 'all' ||
        (offerFilter === 'active' && offre.disponible) ||
        (offerFilter === 'inactive' && !offre.disponible)

      return matchesSearch && matchesFilter
    })
    .sort(
      (a, b) =>
        new Date(b.datePublication).getTime() -
        new Date(a.datePublication).getTime()
    )

  const filteredPurchases = achats
    .filter((achat) => {
      return (
        purchaseFilter === 'all' ||
        (purchaseFilter === 'escrow' && achat.statut === 'EN_SEQUESTRE') ||
        (purchaseFilter === 'rated' && achat.noteDonnee !== null) ||
        (purchaseFilter === 'unrated' &&
          achat.noteDonnee === null &&
          achat.statut === 'VALIDE')
      )
    })
    .sort(
      (a, b) =>
        new Date(b.dateTransaction).getTime() -
        new Date(a.dateTransaction).getTime()
    )

  const nomMatiere = (id: number) =>
    matieres.find((m) => m.idMatiere === id)?.nomMatiere ?? `Matière #${id}`

  const pendingTutoratCount = seancesTutorat.filter(isSeanceEnAttente).length
  const pendingSalesCount = ventes.filter(
    (v) => v.statut === 'EN_SEQUESTRE'
  ).length
  const pendingPurchasesCount = achats.filter(
    (a) => a.statut === 'EN_SEQUESTRE'
  ).length

  const filteredTutorat = seancesTutorat
    .filter((seance) => {
      if (tutoratFilter === 'pending') return isSeanceEnAttente(seance)
      if (tutoratFilter === 'validated') return seance.statutSeance === 'VALIDEE'
      if (tutoratFilter === 'available')
        return seance.statutSeance === 'DISPONIBLE'
      if (tutoratFilter === 'cancelled') return seance.statutSeance === 'ANNULEE'
      return true
    })
    .sort((a, b) => {
      const aAction = actionRequiseTutorat(a, currentUser.matricule) ? 0 : 1
      const bAction = actionRequiseTutorat(b, currentUser.matricule) ? 0 : 1
      if (aAction !== bAction) return aAction - bAction

      const aPending = isSeanceEnAttente(a) ? 0 : 1
      const bPending = isSeanceEnAttente(b) ? 0 : 1
      if (aPending !== bPending) return aPending - bPending

      return new Date(b.dateHeure).getTime() - new Date(a.dateHeure).getTime()
    })

  return (
    <section className="profile-page">
      <h2>Mon profil</h2>

      <p>
        Retrouvez vos informations étudiantes, vos annonces et vos achats.
      </p>

      {actionMessage && (
        <p className="status-banner" role="status">
          {actionMessage}
        </p>
      )}

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="no-results">Chargement du profil...</p>
      ) : !profil ? (
        <p className="no-results">
          Impossible d'afficher les informations du profil.
        </p>
      ) : (
        <>
          <div className="profile-card">
            <div className="profile-header">
              <div className="profile-avatar">
                {prenom.charAt(0).toUpperCase()}
                {nom.charAt(0).toUpperCase()}
              </div>

              <div className="profile-identity">
                <h3>
                  {prenom} {nom}
                </h3>

                <p>Étudiant ECAM</p>
              </div>

              <button
                type="button"
                className="cancel-button profile-logout-button"
                onClick={onLogout}
              >
                <LogOut size={18} />
                Se déconnecter
              </button>
            </div>

            <div className="profile-details">
              <div>
                <strong>Adresse e-mail</strong>
                <p>{profil.adresseMailEcam}</p>
              </div>

              <div>
                <strong>Matricule ECAM</strong>
                <p>{profil.idMatriculeEcam}</p>
              </div>

              <div>
                <strong>Établissement</strong>
                <p>ECAM</p>
              </div>

              <div>
                <strong>Solde disponible</strong>
                <p>
                  {balanceHidden
                    ? '•••• STK'
                    : solde !== null
                      ? `${solde} STK`
                      : '—'}
                </p>
              </div>
            </div>
          </div>

          <div className="profile-stats">
            <div className="profile-stat">
              <Wallet size={26} />
              <strong>{balanceHidden ? '••••' : solde ?? '—'}</strong>
              <span>STK disponibles</span>
            </div>

            <div className="profile-stat">
              <Tag size={26} />
              <strong>{activeOffers}</strong>
              <span>Annonces actives</span>
            </div>

            <div className="profile-stat">
              <CheckCircle2 size={26} />
              <strong>{inactiveOffers}</strong>
              <span>Annonces indisponibles</span>
            </div>

            <div className="profile-stat">
              <ShoppingBag size={26} />
              <strong>{achats.length}</strong>
              <span>Achats effectués</span>
            </div>
          </div>

          <div className="profile-accordions">
            {/* MES SÉANCES DE TUTORAT */}
            <ProfileSection
              icon={<GraduationCap size={22} />}
              title="Mes séances de tutorat"
              count={seancesTutorat.length}
              pendingCount={pendingTutoratCount}
              pendingLabel="en attente"
              open={openSections.tutorat}
              onToggle={() => toggleSection('tutorat')}
            >
              <div className="profile-section-filters">
                <div className="category-buttons">
                  {[
                    ['all', `Toutes (${seancesTutorat.length})`],
                    ['pending', `En attente (${pendingTutoratCount})`],
                    ['validated', 'Validées'],
                    ['available', 'Disponibles'],
                    ['cancelled', 'Annulées'],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className={`category-button ${
                        tutoratFilter === value ? 'selected' : ''
                      }`}
                      aria-pressed={tutoratFilter === value}
                      onClick={() => setTutoratFilter(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredTutorat.length === 0 ? (
                <div className="profile-empty">
                  <GraduationCap size={36} />
                  <h3>Aucune séance trouvée</h3>
                  <p>
                    {seancesTutorat.length === 0
                      ? "Vous n'avez encore aucune séance de tutorat."
                      : 'Aucune séance ne correspond à ce filtre.'}
                  </p>
                </div>
              ) : (
                <div className="profile-offers-list">
                  {filteredTutorat.map((seance) => {
                    const estTuteur = seance.idTuteur === currentUser.matricule
                    const estEtudiant =
                      seance.idEtudiant === currentUser.matricule
                    const tuteurNom =
                      seance.tuteurNomAffiche || `Étudiant #${seance.idTuteur}`
                    const etudiantNom =
                      seance.etudiantNomAffiche ||
                      (seance.idEtudiant !== null
                        ? `Étudiant #${seance.idEtudiant}`
                        : null)
                    const busy = busySeanceId === seance.idSeance
                    const needsMyAction = actionRequiseTutorat(
                      seance,
                      currentUser.matricule
                    )

                    return (
                      <article
                        className="profile-offer-card"
                        key={`tutorat-${seance.idSeance}`}
                      >
                        <div className="profile-offer-image profile-tutorat-icon">
                          <GraduationCap size={32} />
                        </div>

                        <div className="profile-offer-content">
                          <div className="profile-offer-badges">
                            <span className="status-pill status-info">
                              {nomMatiere(seance.idMatiere)}
                            </span>

                            <span
                              className={`status-pill ${
                                seance.statutSeance === 'DISPONIBLE' ||
                                seance.statutSeance === 'VALIDEE'
                                  ? 'status-open'
                                  : seance.statutSeance === 'ANNULEE'
                                    ? 'status-closed'
                                    : 'status-escrow'
                              }`}
                            >
                              {libelleStatutTutorat(seance.statutSeance)}
                            </span>

                            {needsMyAction && (
                              <span className="status-pill status-escrow">
                                Confirmation requise
                              </span>
                            )}
                          </div>

                          <h3>{seance.description || 'Séance de tutorat'}</h3>

                          <p className="profile-offer-meta">
                            {estTuteur ? (
                              etudiantNom
                                ? `Rôle : Tuteur · Étudiant : ${etudiantNom}`
                                : 'Rôle : Tuteur (en attente de réservation)'
                            ) : (
                              <>
                                Rôle : Étudiant ·{' '}
                                <button
                                  type="button"
                                  className="tutor-link-inline"
                                  onClick={() => onViewTutor(seance.idTuteur)}
                                >
                                  Tuteur : {tuteurNom}
                                  <ChevronRight size={13} />
                                </button>
                              </>
                            )}
                          </p>

                          <p className="profile-offer-meta">
                            <Calendar size={14} />
                            {formatDateSeanceHumaine(seance.dateHeure).label} ·{' '}
                            {seance.dureeSeance} min
                          </p>

                          {seance.statutSeance === 'VALIDEE' && estEtudiant && (
                            <StarRatingEditor
                              label="Noter le tuteur :"
                              placeholder="Ajouter un commentaire sur la séance (optionnel)..."
                              noteDonnee={seance.noteDonnee}
                              commentaireDonne={seance.commentaireDonne}
                              disabled={ratingSeanceId !== null}
                              submitting={ratingSeanceId === seance.idSeance}
                              onSubmit={(note, commentaire) =>
                                handleRateSeance(
                                  seance.idSeance,
                                  note,
                                  commentaire
                                )
                              }
                            />
                          )}
                        </div>

                        <div className="profile-offer-actions">
                          <strong
                            className={
                              estTuteur
                                ? 'profile-offer-price'
                                : 'profile-purchase-price'
                            }
                          >
                            {estTuteur ? '+' : '-'}
                            {seance.prixSeance} STK
                          </strong>

                          <div className="escrow-actions">
                            {seance.statutSeance === 'RESERVEE' &&
                              estTuteur && (
                                <button
                                  type="button"
                                  className="submit-button inline-action-btn"
                                  disabled={busySeanceId !== null}
                                  onClick={() =>
                                    handleTutoratAction(seance, 'terminer')
                                  }
                                >
                                  <CheckCircle2 size={15} />
                                  {busy
                                    ? 'Mise à jour...'
                                    : 'Marquer terminée'}
                                </button>
                              )}

                            {seance.statutSeance === 'TERMINEE' &&
                              estEtudiant && (
                                <button
                                  type="button"
                                  className="submit-button inline-action-btn"
                                  disabled={busySeanceId !== null}
                                  onClick={() =>
                                    handleTutoratAction(seance, 'valider')
                                  }
                                >
                                  <CheckCircle2 size={15} />
                                  {busy
                                    ? 'Validation...'
                                    : 'Valider et payer'}
                                </button>
                              )}

                            {((seance.statutSeance === 'DISPONIBLE' &&
                              estTuteur) ||
                              (seance.statutSeance === 'RESERVEE' &&
                                (estTuteur || estEtudiant))) && (
                              <button
                                type="button"
                                className="danger-button"
                                disabled={busySeanceId !== null}
                                onClick={() =>
                                  handleTutoratAction(seance, 'annuler')
                                }
                              >
                                <XCircle size={15} />
                                Annuler
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </ProfileSection>

            {/* MES VENTES (SÉQUESTRE & FINALISÉES) */}
            <ProfileSection
              icon={<ShieldCheck size={22} />}
              title="Mes ventes marketplace"
              count={ventes.length}
              pendingCount={pendingSalesCount}
              pendingLabel="à confirmer"
              open={openSections.ventes}
              onToggle={() => toggleSection('ventes')}
            >
              {ventes.length === 0 ? (
                <div className="profile-empty">
                  <ShieldCheck size={36} />
                  <h3>Aucune vente pour le moment</h3>
                  <p>
                    Vos ventes marketplace et remises en cours apparaîtront ici.
                  </p>
                </div>
              ) : (
                <div className="profile-offers-list">
                  {ventes.map((vente) => {
                    const isEscrow = vente.statut === 'EN_SEQUESTRE'
                    const busy = busyTxId === vente.idTransaction

                    return (
                      <article
                        className="profile-offer-card"
                        key={`vente-${vente.idTransaction}`}
                      >
                        <OfferImage
                          image={vente.imageOffre}
                          title={vente.titreOffre}
                        />

                        <div className="profile-offer-content">
                          <div className="profile-offer-badges">
                            <span
                              className={`status-pill ${
                                vente.statut === 'VALIDE'
                                  ? 'status-open'
                                  : isEscrow
                                    ? 'status-escrow'
                                    : 'status-closed'
                              }`}
                            >
                              {libelleStatutTransaction(vente.statut, 'seller')}
                            </span>
                          </div>

                          <h3>{vente.titreOffre}</h3>

                          <p className="profile-offer-meta">
                            Acheteur : {vente.acheteurNomAffiche}
                          </p>

                          <p className="profile-offer-meta">
                            <Calendar size={14} />
                            {formatDateFr(vente.dateTransaction)}
                          </p>

                          {isEscrow && (
                            <div className="escrow-checks">
                              <span
                                className={`escrow-check ${
                                  vente.valideVendeur ? 'done' : 'pending'
                                }`}
                              >
                                {vente.valideVendeur ? (
                                  <CheckCircle2 size={14} />
                                ) : (
                                  <Clock size={14} />
                                )}
                                Vous (vendeur) :{' '}
                                {vente.valideVendeur ? 'Validé' : 'En attente'}
                              </span>

                              <span
                                className={`escrow-check ${
                                  vente.valideAcheteur ? 'done' : 'pending'
                                }`}
                              >
                                {vente.valideAcheteur ? (
                                  <CheckCircle2 size={14} />
                                ) : (
                                  <Clock size={14} />
                                )}
                                Acheteur :{' '}
                                {vente.valideAcheteur ? 'Validé' : 'En attente'}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="profile-offer-actions">
                          <strong className="profile-offer-price">
                            +{vente.montant} STK
                          </strong>

                          {isEscrow && (
                            <div className="escrow-actions">
                              {!vente.valideVendeur && (
                                <button
                                  type="button"
                                  className="submit-button inline-action-btn"
                                  disabled={busyTxId !== null}
                                  onClick={() =>
                                    handleValidateTransaction(
                                      vente.idTransaction
                                    )
                                  }
                                >
                                  <CheckCircle2 size={15} />
                                  {busy
                                    ? 'Validation...'
                                    : 'Confirmer la remise'}
                                </button>
                              )}

                              <button
                                type="button"
                                className="secondary-action-btn"
                                disabled={busyTxId !== null}
                                onClick={() =>
                                  onContactOffer(
                                    vente.idOffre,
                                    vente.idMatriculeEcam
                                  ).catch((err) =>
                                    setError(
                                      err instanceof Error
                                        ? err.message
                                        : "Impossible d'ouvrir la discussion."
                                    )
                                  )
                                }
                              >
                                <MessageCircle size={15} />
                                Discuter
                              </button>

                              <button
                                type="button"
                                className="danger-button"
                                disabled={busyTxId !== null}
                                onClick={() =>
                                  handleCancelTransaction(
                                    vente.idTransaction,
                                    vente.titreOffre
                                  )
                                }
                              >
                                <XCircle size={15} />
                                Annuler
                              </button>
                            </div>
                          )}
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </ProfileSection>

            {/* MES ACHATS */}
            <ProfileSection
              icon={<ShoppingBag size={22} />}
              title="Mes achats marketplace"
              count={achats.length}
              pendingCount={pendingPurchasesCount}
              pendingLabel="à confirmer"
              open={openSections.achats}
              onToggle={() => toggleSection('achats')}
            >
              <div className="profile-section-filters">
                <div className="category-buttons">
                  {[
                    ['all', 'Tous les achats'],
                    ['escrow', `En attente (${pendingPurchasesCount})`],
                    ['unrated', 'À noter'],
                    ['rated', 'Déjà notés'],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className={`category-button ${
                        purchaseFilter === value ? 'selected' : ''
                      }`}
                      aria-pressed={purchaseFilter === value}
                      onClick={() => setPurchaseFilter(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredPurchases.length === 0 ? (
                <div className="profile-empty">
                  <ShoppingBag size={36} />

                  <h3>Aucun achat trouvé</h3>

                  <p>
                    {achats.length === 0
                      ? "Vous n'avez pas encore effectué d'achat sur la marketplace."
                      : 'Aucun achat ne correspond à ce filtre.'}
                  </p>
                </div>
              ) : (
                <div className="profile-offers-list">
                  {filteredPurchases.map((achat) => {
                    const isEscrow = achat.statut === 'EN_SEQUESTRE'
                    const busy = busyTxId === achat.idTransaction

                    return (
                      <article
                        className="profile-offer-card"
                        key={achat.idTransaction}
                      >
                        <OfferImage
                          image={achat.imageOffre}
                          title={achat.titreOffre}
                        />

                        <div className="profile-offer-content">
                          <div className="profile-offer-badges">
                            <span
                              className={`status-pill ${
                                achat.statut === 'VALIDE'
                                  ? 'status-open'
                                  : isEscrow
                                    ? 'status-escrow'
                                    : 'status-closed'
                              }`}
                            >
                              {libelleStatutTransaction(achat.statut, 'buyer')}
                            </span>
                          </div>

                          <h3>{achat.titreOffre}</h3>

                          <p className="profile-offer-meta">
                            Vendeur : {achat.vendeurNomAffiche}
                          </p>

                          <p className="profile-offer-meta">
                            <Calendar size={14} />
                            {formatDateFr(achat.dateTransaction)}
                          </p>

                          {isEscrow && (
                            <div className="escrow-checks">
                              <span
                                className={`escrow-check ${
                                  achat.valideAcheteur ? 'done' : 'pending'
                                }`}
                              >
                                {achat.valideAcheteur ? (
                                  <CheckCircle2 size={14} />
                                ) : (
                                  <Clock size={14} />
                                )}
                                Vous (acheteur) :{' '}
                                {achat.valideAcheteur ? 'Validé' : 'En attente'}
                              </span>

                              <span
                                className={`escrow-check ${
                                  achat.valideVendeur ? 'done' : 'pending'
                                }`}
                              >
                                {achat.valideVendeur ? (
                                  <CheckCircle2 size={14} />
                                ) : (
                                  <Clock size={14} />
                                )}
                                Vendeur :{' '}
                                {achat.valideVendeur ? 'Validé' : 'En attente'}
                              </span>
                            </div>
                          )}

                          {achat.statut === 'VALIDE' && (
                            <StarRatingEditor
                              label="Noter le vendeur :"
                              placeholder="Ajouter un commentaire sur la vente (optionnel)..."
                              noteDonnee={achat.noteDonnee}
                              commentaireDonne={achat.commentaireDonne}
                              disabled={ratingTxId !== null}
                              submitting={ratingTxId === achat.idTransaction}
                              onSubmit={(note, commentaire) =>
                                handleRateTransaction(
                                  achat.idTransaction,
                                  note,
                                  commentaire
                                )
                              }
                            />
                          )}
                        </div>

                        <div className="profile-offer-actions">
                          <strong className="profile-purchase-price">
                            -{achat.montant} STK
                          </strong>

                          {isEscrow && (
                            <div className="escrow-actions">
                              {!achat.valideAcheteur && (
                                <button
                                  type="button"
                                  className="submit-button inline-action-btn"
                                  disabled={busyTxId !== null}
                                  onClick={() =>
                                    handleValidateTransaction(
                                      achat.idTransaction
                                    )
                                  }
                                >
                                  <CheckCircle2 size={15} />
                                  {busy
                                    ? 'Validation...'
                                    : 'Confirmer la remise'}
                                </button>
                              )}

                              <button
                                type="button"
                                className="secondary-action-btn"
                                disabled={busyTxId !== null}
                                onClick={() =>
                                  onContactOffer(achat.idOffre).catch((err) =>
                                    setError(
                                      err instanceof Error
                                        ? err.message
                                        : "Impossible d'ouvrir la discussion."
                                    )
                                  )
                                }
                              >
                                <MessageCircle size={15} />
                                Discuter
                              </button>

                              <button
                                type="button"
                                className="danger-button"
                                disabled={busyTxId !== null}
                                onClick={() =>
                                  handleCancelTransaction(
                                    achat.idTransaction,
                                    achat.titreOffre
                                  )
                                }
                              >
                                <XCircle size={15} />
                                Annuler
                              </button>
                            </div>
                          )}
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </ProfileSection>

            {/* MES ANNONCES */}
            <ProfileSection
              icon={<Tag size={22} />}
              title="Mes annonces"
              count={mesOffres.length}
              open={openSections.annonces}
              onToggle={() => toggleSection('annonces')}
            >
              <div className="profile-section-filters">
                <div className="search-bar">
                  <Search size={22} />

                  <input
                    type="search"
                    aria-label="Rechercher mes annonces"
                    placeholder="Rechercher dans mes annonces..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>

                <div className="category-buttons">
                  {[
                    ['all', `Toutes (${mesOffres.length})`],
                    ['active', `Actives (${activeOffers})`],
                    ['inactive', `Indisponibles (${inactiveOffers})`],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className={`category-button ${
                        offerFilter === value ? 'selected' : ''
                      }`}
                      aria-pressed={offerFilter === value}
                      onClick={() => setOfferFilter(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredOffers.length === 0 ? (
                <div className="profile-empty">
                  <Package size={36} />

                  <h3>Aucune annonce trouvée</h3>

                  <p>
                    {mesOffres.length === 0
                      ? "Vous n'avez pas encore publié d'annonce sur la marketplace."
                      : 'Aucune annonce ne correspond à vos critères.'}
                  </p>

                  {mesOffres.length > 0 && (
                    <button
                      type="button"
                      className="secondary-action-btn"
                      onClick={() => {
                        setSearch('')
                        setOfferFilter('all')
                      }}
                    >
                      Réinitialiser les filtres
                    </button>
                  )}
                </div>
              ) : (
                <div className="profile-offers-list">
                  {filteredOffers.map((offre) => (
                    <article
                      className="profile-offer-card"
                      key={offre.idOffre}
                    >
                      <OfferImage
                        image={offre.images?.[0]}
                        title={offre.titre}
                      />

                      <div className="profile-offer-content">
                        <div className="profile-offer-badges">
                          <span
                            className={`status-pill ${
                              offre.disponible ? 'status-open' : 'status-closed'
                            }`}
                          >
                            {offre.disponible ? 'En ligne' : 'Indisponible'}
                          </span>

                          {offre.categorie && (
                            <span className="status-pill status-info">
                              {offre.categorie}
                            </span>
                          )}
                        </div>

                        <h3>{offre.titre}</h3>

                        {offre.description && (
                          <p className="profile-offer-description">
                            {offre.description}
                          </p>
                        )}

                        {offre.etat && (
                          <p className="profile-offer-meta">
                            État : {offre.etat}
                          </p>
                        )}

                        <p className="profile-offer-meta">
                          <Calendar size={14} />
                          {formatDateFr(offre.datePublication)}
                        </p>
                      </div>

                      <div className="profile-offer-actions">
                        <strong className="profile-offer-price">
                          {offre.prix} STK
                        </strong>

                        {offre.disponible && (
                          <div className="profile-offer-action-buttons">
                            <button
                              type="button"
                              className="secondary-action-btn"
                              disabled={deletingId !== null}
                              onClick={() => onEditOffer(offre)}
                            >
                              <Pencil size={16} />
                              Modifier
                            </button>

                            <button
                              type="button"
                              className="danger-button"
                              disabled={deletingId !== null}
                              onClick={() =>
                                handleDeleteOffer(offre.idOffre, offre.titre)
                              }
                            >
                              <Trash2 size={16} />

                              {deletingId === offre.idOffre
                                ? 'Retrait...'
                                : 'Retirer'}
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </ProfileSection>
          </div>
        </>
      )}
    </section>
  )
}

export default Profile
