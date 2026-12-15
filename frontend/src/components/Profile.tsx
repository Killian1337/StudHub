
import { useCallback, useEffect, useState } from 'react'
import {
  LogOut,
  ShoppingBag,
  Star,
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
} from 'lucide-react'
import {
  ApiError,
  apiRequest,
  formatDateFr,
  getOffreFallback,
  resolveOffreImageUrl,
  type BackendOffre,
  type BackendSoldeResponse,
  type BackendTransactionMarketplace,
  type BackendUtilisateur,
} from '../api/client'
import type { LoggedUser } from './Auth'

type ProfileProps = {
  currentUser: LoggedUser | null
  balanceHidden: boolean
  onRequireAuth: () => void
  onUnauthorized: () => void
  onLogout: () => void
  onMarketplaceChanged: () => void
  onContactOffer: (idOffre: number, idAcheteur?: number) => Promise<void>
  onEditOffer: (offre: BackendOffre) => void
}

function libelleStatutTransaction(statut: string, role: 'buyer' | 'seller'): string {
  switch (statut) {
    case 'EN_SEQUESTRE':
      return 'En séquestre (attente rencontre)'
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

function Profile({
  currentUser,
  balanceHidden,
  onRequireAuth,
  onUnauthorized,
  onLogout,
  onMarketplaceChanged,
  onContactOffer,
  onEditOffer,
}: ProfileProps) {
  const [profil, setProfil] = useState<BackendUtilisateur | null>(null)
  const [solde, setSolde] = useState<number | null>(null)
  const [achats, setAchats] = useState<BackendTransactionMarketplace[]>([])
  const [ventes, setVentes] = useState<BackendTransactionMarketplace[]>([])
  const [mesOffres, setMesOffres] = useState<BackendOffre[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [actionMessage, setActionMessage] = useState('')
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [ratingTxId, setRatingTxId] = useState<number | null>(null)
  const [busyTxId, setBusyTxId] = useState<number | null>(null)

  const [search, setSearch] = useState('')
  const [offerFilter, setOfferFilter] = useState('all')
  const [purchaseFilter, setPurchaseFilter] = useState('all')

  const [hoverRating, setHoverRating] = useState<{
    txId: number
    note: number
  } | null>(null)

  const chargerDonnees = useCallback(async () => {
    if (!currentUser?.token) {
      setProfil(null)
      setSolde(null)
      setAchats([])
      setVentes([])
      setMesOffres([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')
    try {
      const [user, soldeRes, achatsList, ventesList, offres] =
        await Promise.all([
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
        ])
      setProfil(user)
      setSolde(soldeRes.solde)
      setAchats(achatsList)
      setVentes(ventesList)
      setMesOffres(offres)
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
    setSearch('')
    setOfferFilter('all')
    setPurchaseFilter('all')
  }, [currentUser?.matricule])

  async function handleDeleteOffer(
    idOffre: number,
    titre: string
  ) {
    if (!currentUser?.token || deletingId !== null) return

    const confirmed = window.confirm(
      `Voulez-vous vraiment retirer l'annonce « ${titre} » de la marketplace ?`
    )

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

      setActionMessage(`Annonce « ${titre} » retirée avec succès.`)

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
      setActionMessage(
        typeof msg === 'string' && msg
          ? msg
          : 'Validation enregistrée.'
      )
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
    const confirmed = window.confirm(
      `Annuler la transaction pour « ${titre} » ? Les STK en séquestre seront remboursés à l'acheteur et l'annonce remise en ligne.`
    )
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
      setActionMessage(
        typeof msg === 'string' && msg
          ? msg
          : 'Transaction annulée et STK remboursés.'
      )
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
    note: number
  ) {
    if (!currentUser?.token || ratingTxId !== null) return

    if (
      !window.confirm(
        `Confirmez-vous votre note de ${note}/5 pour ce vendeur ?`
      )
    ) {
      return
    }

    setError('')
    setActionMessage('')
    setRatingTxId(idTransaction)

    try {
      await apiRequest(
        `/marketplace/transactions/${idTransaction}/noter`,
        {
          method: 'POST',
          token: currentUser.token,
          body: { note, commentaire: null },
        }
      )

      setAchats((prev) =>
        prev.map((a) =>
          a.idTransaction === idTransaction
            ? { ...a, noteDonnee: note }
            : a
        )
      )

      setActionMessage(
        `Merci ! Votre note de ${note}/5 a été enregistrée.`
      )

      onMarketplaceChanged()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }

      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer votre note."
      )
    } finally {
      setRatingTxId(null)
      setHoverRating(null)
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

  const pendingSalesCount = ventes.filter(
    (v) => v.statut === 'EN_SEQUESTRE'
  ).length
  const pendingPurchasesCount = achats.filter(
    (a) => a.statut === 'EN_SEQUESTRE'
  ).length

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

          {/* MES ANNONCES */}

          <h3 className="transactions-heading profile-purchases-heading">
            <Tag size={24} />
            Mes annonces ({mesOffres.length})
          </h3>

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
                          offre.disponible
                            ? 'status-open'
                            : 'status-closed'
                        }`}
                      >
                        {offre.disponible
                          ? 'En ligne'
                          : 'Indisponible'}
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
                            handleDeleteOffer(
                              offre.idOffre,
                              offre.titre
                            )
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

          {/* MES VENTES (SÉQUESTRE & FINALISÉES) */}

          {ventes.length > 0 && (
            <>
              <h3 className="transactions-heading profile-purchases-heading">
                <ShieldCheck size={24} />
                Mes ventes marketplace ({ventes.length}
                {pendingSalesCount > 0
                  ? ` · ${pendingSalesCount} en séquestre`
                  : ''}
                )
              </h3>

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
                                  handleValidateTransaction(vente.idTransaction)
                                }
                              >
                                <CheckCircle2 size={15} />
                                {busy ? 'Validation...' : 'Confirmer la remise'}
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
            </>
          )}

          {/* MES ACHATS */}

          <h3 className="transactions-heading profile-purchases-heading">
            <ShoppingBag size={24} />
            Mes achats marketplace ({achats.length})
          </h3>

          <div className="profile-section-filters">
            <div className="category-buttons">
              {[
                ['all', 'Tous les achats'],
                [
                  'escrow',
                  `En séquestre (${pendingPurchasesCount})`,
                ],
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
                const activeHover =
                  hoverRating?.txId === achat.idTransaction
                    ? hoverRating.note
                    : 0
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
                        <div className="purchase-rating">
                          {achat.noteDonnee !== null ? (
                            <span className="rated-badge">
                              <Star
                                size={14}
                                className="star-filled"
                              />

                              Noté {achat.noteDonnee}/5
                            </span>
                          ) : (
                            <div
                              className="star-picker"
                              onMouseLeave={() =>
                                setHoverRating(null)
                              }
                            >
                              <span>Noter le vendeur :</span>

                              {[1, 2, 3, 4, 5].map((value) => (
                                <button
                                  key={value}
                                  type="button"
                                  className="star-button"
                                  aria-label={`Donner ${value} sur 5`}
                                  disabled={ratingTxId !== null}
                                  onMouseEnter={() =>
                                    setHoverRating({
                                      txId: achat.idTransaction,
                                      note: value,
                                    })
                                  }
                                  onFocus={() =>
                                    setHoverRating({
                                      txId: achat.idTransaction,
                                      note: value,
                                    })
                                  }
                                  onBlur={() => setHoverRating(null)}
                                  onClick={() =>
                                    handleRateTransaction(
                                      achat.idTransaction,
                                      value
                                    )
                                  }
                                >
                                  <Star
                                    size={20}
                                    className={
                                      value <= activeHover
                                        ? 'star-filled'
                                        : 'star-empty'
                                    }
                                  />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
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
                                handleValidateTransaction(achat.idTransaction)
                              }
                            >
                              <CheckCircle2 size={15} />
                              {busy ? 'Validation...' : 'Confirmer la remise'}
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
        </>
      )}
    </section>
  )
}

export default Profile
