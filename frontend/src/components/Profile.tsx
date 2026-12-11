
import { useEffect, useState } from 'react'
import {
  LogOut,
  ShoppingBag,
  Star,
  Tag,
  Trash2,
  Wallet,
  CheckCircle2,
  Search,
  ImageOff,
  Package,
  Calendar,
} from 'lucide-react'
import {
  ApiError,
  apiRequest,
  formatDateFr,
  resolveOffreImageUrl,
  type BackendOffre,
  type BackendSoldeResponse,
  type BackendTransactionMarketplace,
  type BackendUtilisateur,
} from '../api/client'
import type { LoggedUser } from './Auth'

type ProfileProps = {
  currentUser: LoggedUser | null
  onRequireAuth: () => void
  onUnauthorized: () => void
  onLogout: () => void
  onMarketplaceChanged: () => void
}

type AchatAvecTitre = BackendTransactionMarketplace & {
  titreOffre: string
  vendeurNom: string
  imageOffre: string | null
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

  return (
    <div className="profile-offer-image">
      {image && !failed ? (
        <img
          src={resolveOffreImageUrl(image)}
          alt={title}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <ImageOff size={28} />
      )}
    </div>
  )
}

function Profile({
  currentUser,
  onRequireAuth,
  onUnauthorized,
  onLogout,
  onMarketplaceChanged,
}: ProfileProps) {
  const [profil, setProfil] = useState<BackendUtilisateur | null>(null)
  const [solde, setSolde] = useState<number | null>(null)
  const [achats, setAchats] = useState<AchatAvecTitre[]>([])
  const [mesOffres, setMesOffres] = useState<BackendOffre[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [actionMessage, setActionMessage] = useState('')
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [ratingTxId, setRatingTxId] = useState<number | null>(null)

  const [search, setSearch] = useState('')
  const [offerFilter, setOfferFilter] = useState('all')
  const [purchaseFilter, setPurchaseFilter] = useState('all')

  const [hoverRating, setHoverRating] = useState<{
    txId: number
    note: number
  } | null>(null)

  useEffect(() => {
    setProfil(null)
    setSolde(null)
    setAchats([])
    setMesOffres([])
    setError('')
    setActionMessage('')

    if (!currentUser?.token) {
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)

    Promise.all([
      apiRequest<BackendUtilisateur>('/utilisateurs/moi', {
        token: currentUser.token,
      }),
      apiRequest<BackendSoldeResponse>('/tokens/solde', {
        token: currentUser.token,
      }),
      apiRequest<BackendTransactionMarketplace[]>('/marketplace/achats', {
        token: currentUser.token,
      }),
      apiRequest<BackendOffre[]>('/marketplace/mes-offres', {
        token: currentUser.token,
      }),
    ])
      .then(async ([user, soldeRes, transactions, offres]) => {
        if (cancelled) return

        setProfil(user)
        setSolde(soldeRes.solde)
        setMesOffres(offres)

        const idsUniques = Array.from(
          new Set(transactions.map((t) => t.idOffre))
        )

        const infosParId = new Map<
          number,
          {
            titre: string
            vendeur: string
            image: string | null
          }
        >()

        await Promise.all(
          idsUniques.map(async (idOffre) => {
            try {
              const offre = await apiRequest<BackendOffre>(
                `/marketplace/offres/${idOffre}`,
                { token: currentUser.token }
              )

              infosParId.set(idOffre, {
                titre: offre.titre,
                vendeur:
                  offre.vendeurNomAffiche ||
                  `Étudiant #${offre.idMatriculeEcam}`,
                image: offre.images?.[0] ?? null,
              })
            } catch {
              infosParId.set(idOffre, {
                titre: `Offre #${idOffre}`,
                vendeur: 'Vendeur',
                image: null,
              })
            }
          })
        )

        if (cancelled) return

        setAchats(
          transactions.map((t) => {
            const info = infosParId.get(t.idOffre)

            return {
              ...t,
              titreOffre: info?.titre ?? `Offre #${t.idOffre}`,
              vendeurNom: info?.vendeur ?? 'Vendeur',
              imageOffre: info?.image ?? null,
            }
          })
        )
      })
      .catch((err) => {
        if (cancelled) return

        if (err instanceof ApiError && err.status === 401) {
          onUnauthorized()
          return
        }

        setError(
          err instanceof Error
            ? err.message
            : 'Impossible de charger votre profil.'
        )
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [currentUser?.token, onUnauthorized])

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
                <p>{solde !== null ? `${solde} tokens` : '—'}</p>
              </div>
            </div>
          </div>

          <div className="profile-stats">
            <div className="profile-stat">
              <Wallet size={26} />
              <strong>{solde ?? '—'}</strong>
              <span>Tokens disponibles</span>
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
                    )}
                  </div>
                </article>
              ))}
            </div>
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
                ['rated', 'Déjà notés'],
                ['unrated', 'À noter'],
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
                              : 'status-info'
                          }`}
                        >
                          {achat.statut === 'VALIDE'
                            ? 'Achat validé'
                            : achat.statut}
                        </span>
                      </div>

                      <h3>{achat.titreOffre}</h3>

                      <p className="profile-offer-meta">
                        Vendeur : {achat.vendeurNom}
                      </p>

                      <p className="profile-offer-meta">
                        <Calendar size={14} />
                        {formatDateFr(achat.dateTransaction)}
                      </p>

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
