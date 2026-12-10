import { useEffect, useState } from 'react'
import { LogOut, ShoppingBag, Star, Tag, Trash2 } from 'lucide-react'
import {
  ApiError,
  apiRequest,
  formatDateFr,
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
  const [hoverRating, setHoverRating] = useState<{
    txId: number
    note: number
  } | null>(null)

  useEffect(() => {
    if (!currentUser?.token) {
      setProfil(null)
      setSolde(null)
      setAchats([])
      setMesOffres([])
      setError('')
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setError('')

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
          { titre: string; vendeur: string }
        >()

        await Promise.all(
          idsUniques.map(async (idOffre) => {
            try {
              const offre = await apiRequest<BackendOffre>(
                `/marketplace/offres/${idOffre}`
              )
              infosParId.set(idOffre, {
                titre: offre.titre,
                vendeur:
                  offre.vendeurNomAffiche ||
                  `Étudiant #${offre.idMatriculeEcam}`,
              })
            } catch {
              infosParId.set(idOffre, {
                titre: `Offre #${idOffre}`,
                vendeur: 'Vendeur',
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

  async function handleDeleteOffer(idOffre: number, titre: string) {
    if (!currentUser?.token) return
    setError('')
    setActionMessage('')
    setDeletingId(idOffre)
    try {
      await apiRequest(`/marketplace/offres/${idOffre}`, {
        method: 'DELETE',
        token: currentUser.token,
      })
      setMesOffres((prev) => prev.filter((o) => o.idOffre !== idOffre))
      setActionMessage(`Annonce « ${titre} » retirée.`)
      onMarketplaceChanged()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer l'annonce."
      )
    } finally {
      setDeletingId(null)
    }
  }

  async function handleRateTransaction(idTransaction: number, note: number) {
    if (!currentUser?.token) return
    setError('')
    setActionMessage('')
    setRatingTxId(idTransaction)
    try {
      await apiRequest(`/marketplace/transactions/${idTransaction}/noter`, {
        method: 'POST',
        token: currentUser.token,
        body: { note, commentaire: null },
      })
      setAchats((prev) =>
        prev.map((a) =>
          a.idTransaction === idTransaction ? { ...a, noteDonnee: note } : a
        )
      )
      setActionMessage(`Merci ! Votre note de ${note}/5 a été enregistrée.`)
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
          <p>Connectez-vous pour consulter vos informations étudiantes.</p>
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

  return (
    <section className="profile-page">
      <h2>Mon profil</h2>
      <p>Retrouvez vos informations étudiantes, vos annonces et vos achats.</p>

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
                <p>
                  {profil?.adresseMailEcam ?? `${currentUser.matricule}@ecam.be`}
                </p>
              </div>

              <div>
                <strong>Matricule ECAM</strong>
                <p>{profil?.idMatriculeEcam ?? currentUser.matricule}</p>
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

          <h3 className="transactions-heading profile-purchases-heading">
            <Tag size={24} />
            Mes annonces ({mesOffres.length})
          </h3>

          {mesOffres.length === 0 ? (
            <p className="no-results">
              Vous n'avez publié aucune annonce sur la marketplace.
            </p>
          ) : (
            <div className="transactions-list">
              {mesOffres.map((offre) => (
                <div className="transaction-item" key={offre.idOffre}>
                  <div>
                    <strong>{offre.titre}</strong>
                    <p>
                      {offre.prix} tokens ·{' '}
                      {formatDateFr(offre.datePublication)} ·{' '}
                      <span
                        className={`status-pill ${
                          offre.disponible ? 'status-open' : 'status-closed'
                        }`}
                      >
                        {offre.disponible ? 'En ligne' : 'Vendue'}
                      </span>
                    </p>
                  </div>

                  {offre.disponible && (
                    <button
                      type="button"
                      className="danger-button"
                      disabled={deletingId === offre.idOffre}
                      onClick={() =>
                        handleDeleteOffer(offre.idOffre, offre.titre)
                      }
                    >
                      <Trash2 size={16} />
                      {deletingId === offre.idOffre
                        ? 'Suppression...'
                        : 'Retirer'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <h3 className="transactions-heading profile-purchases-heading">
            <ShoppingBag size={24} />
            Mes achats marketplace ({achats.length})
          </h3>

          {achats.length === 0 ? (
            <p className="no-results">
              Vous n'avez pas encore effectué d'achat sur la marketplace.
            </p>
          ) : (
            <div className="transactions-list">
              {achats.map((achat) => {
                const activeHover =
                  hoverRating?.txId === achat.idTransaction
                    ? hoverRating.note
                    : 0

                return (
                  <div
                    className="transaction-item purchase-row"
                    key={achat.idTransaction}
                  >
                    <div>
                      <strong>{achat.titreOffre}</strong>
                      <p>
                        Vendeur : {achat.vendeurNom} ·{' '}
                        {formatDateFr(achat.dateTransaction)} — {achat.statut}
                      </p>

                      {achat.statut === 'VALIDE' && (
                        <div className="purchase-rating">
                          {achat.noteDonnee !== null ? (
                            <span className="rated-badge">
                              <Star size={14} className="star-filled" />
                              Noté {achat.noteDonnee} / 5
                            </span>
                          ) : (
                            <div
                              className="star-picker"
                              onMouseLeave={() => setHoverRating(null)}
                            >
                              <span>Noter le vendeur :</span>
                              {[1, 2, 3, 4, 5].map((value) => (
                                <button
                                  key={value}
                                  type="button"
                                  className="star-button"
                                  aria-label={`Donner ${value} étoile${value > 1 ? 's' : ''}`}
                                  disabled={ratingTxId === achat.idTransaction}
                                  onMouseEnter={() =>
                                    setHoverRating({
                                      txId: achat.idTransaction,
                                      note: value,
                                    })
                                  }
                                  onClick={() =>
                                    handleRateTransaction(
                                      achat.idTransaction,
                                      value
                                    )
                                  }
                                >
                                  <Star
                                    size={18}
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

                    <span className="transaction-negative">
                      -{achat.montant} tokens
                    </span>
                  </div>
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
