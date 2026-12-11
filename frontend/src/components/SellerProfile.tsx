import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Award,
  ShoppingBag,
  Star,
  Store,
  User,
} from 'lucide-react'
import {
  ApiError,
  apiRequest,
  formatDateFr,
  type BackendOffre,
  type BackendVendeurProfile,
} from '../api/client'
import type { Product } from '../types/Product'
import type { LoggedUser } from './Auth'
import ProductCard from './ProductCard'

type SellerProfileProps = {
  sellerMatricule: number
  currentUser: LoggedUser | null
  mapOffre: (offre: BackendOffre) => Product
  backLabel: string
  onBack: () => void
  onViewProduct: (productId: number) => void
  onOpenMyProfile: () => void
  onRequireAuth: () => void
  onUnauthorized: () => void
}

function extraireInitiales(nomAffiche: string): string {
  const parts = nomAffiche.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'EC'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (
    parts[0].charAt(0).toUpperCase() + parts[1].charAt(0).toUpperCase()
  )
}

function SellerProfile({
  sellerMatricule,
  currentUser,
  mapOffre,
  backLabel,
  onBack,
  onViewProduct,
  onOpenMyProfile,
  onRequireAuth,
  onUnauthorized,
}: SellerProfileProps) {
  const [profile, setProfile] = useState<BackendVendeurProfile | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!currentUser?.token) {
      setProfile(null)
      setError('')
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setError('')

    apiRequest<BackendVendeurProfile>(
      `/marketplace/vendeurs/${sellerMatricule}`,
      { token: currentUser.token }
    )
      .then((data) => {
        if (!cancelled) {
          setProfile(data)
        }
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
            : 'Impossible de charger le profil du vendeur.'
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
  }, [sellerMatricule, currentUser?.token, onUnauthorized])

  if (!currentUser) {
    return (
      <section className="seller-profile-page">
        <button type="button" className="back-button" onClick={onBack}>
          <ArrowLeft size={20} />
          {backLabel}
        </button>

        <h2>Profil vendeur</h2>
        <div className="auth-required-card">
          <p>
            Connectez-vous pour consulter le profil d'un vendeur, ses annonces
            et ses avis.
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

  const isOwnProfile =
    currentUser !== null && currentUser.matricule === sellerMatricule

  const products: Product[] = profile
    ? profile.offresDisponibles.map(mapOffre)
    : []

  return (
    <section className="seller-profile-page">
      <button type="button" className="back-button" onClick={onBack}>
        <ArrowLeft size={20} />
        {backLabel}
      </button>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="no-results">Chargement du profil vendeur...</p>
      ) : !profile ? (
        <p className="no-results">Profil vendeur introuvable.</p>
      ) : (
        <>
          <div className="seller-profile-hero">
            <div className="seller-profile-top">
              <div className="profile-avatar seller-avatar">
                {extraireInitiales(profile.nomAffiche)}
              </div>

              <div className="seller-profile-heading">
                <div className="seller-name-row">
                  <h2>{profile.nomAffiche}</h2>
                  {isOwnProfile && (
                    <span className="status-pill status-info">C'est vous</span>
                  )}
                </div>
                <p>Étudiant ECAM · Vendeur StudHub</p>

                <div className="seller-hero-rating">
                  <Star
                    size={18}
                    className={
                      profile.noteMoyenne !== null && profile.nbAvis > 0
                        ? 'star-filled'
                        : 'star-empty'
                    }
                  />
                  {profile.noteMoyenne !== null && profile.nbAvis > 0 ? (
                    <span>
                      <strong>{profile.noteMoyenne.toFixed(1)} / 5</strong> ·{' '}
                      {profile.nbAvis} avis vérifié
                      {profile.nbAvis > 1 ? 's' : ''}
                    </span>
                  ) : (
                    <span>Nouveau vendeur · Aucun avis pour le moment</span>
                  )}
                </div>
              </div>

              {isOwnProfile && (
                <button
                  type="button"
                  className="secondary-action-btn"
                  onClick={onOpenMyProfile}
                >
                  <User size={16} />
                  Gérer mes annonces
                </button>
              )}
            </div>

            <div className="seller-stats-grid">
              <div className="seller-stat-box">
                <Store size={20} />
                <div>
                  <strong>{products.length}</strong>
                  <span>
                    Annonce{products.length > 1 ? 's' : ''} en ligne
                  </span>
                </div>
              </div>

              <div className="seller-stat-box">
                <ShoppingBag size={20} />
                <div>
                  <strong>{profile.nbVentes}</strong>
                  <span>
                    Vente{profile.nbVentes > 1 ? 's' : ''} réalisée
                    {profile.nbVentes > 1 ? 's' : ''}
                  </span>
                </div>
              </div>

              <div className="seller-stat-box">
                <Award size={20} />
                <div>
                  <strong>
                    {profile.noteMoyenne !== null
                      ? `${profile.noteMoyenne.toFixed(1)} / 5`
                      : '—'}
                  </strong>
                  <span>
                    {profile.nbAvis} avis reçu{profile.nbAvis > 1 ? 's' : ''}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="seller-section">
            <h3 className="transactions-heading">
              <Store size={22} />
              Annonces de {profile.nomAffiche} ({products.length})
            </h3>

            {products.length === 0 ? (
              <p className="no-results">
                Ce vendeur n'a aucune annonce disponible en ce moment.
              </p>
            ) : (
              <div className="products-grid">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    id={product.id}
                    name={product.name}
                    price={product.price}
                    images={product.images}
                    category={product.category}
                    condition={product.condition}
                    onView={onViewProduct}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="seller-section">
            <h3 className="transactions-heading">
              <Star size={22} />
              Avis des acheteurs ({profile.avis.length})
            </h3>

            {profile.avis.length === 0 ? (
              <p className="no-results">
                Aucun avis n'a encore été publié pour ce vendeur.
              </p>
            ) : (
              <div className="seller-reviews-list">
                {profile.avis.map((avis) => (
                  <article
                    className="seller-review-card"
                    key={avis.idTransaction}
                  >
                    <div className="seller-review-header">
                      <div>
                        <strong>{avis.acheteurNomAffiche}</strong>
                        <p className="seller-review-item">
                          Achat : {avis.titreOffre} ·{' '}
                          {formatDateFr(avis.dateAvis)}
                        </p>
                      </div>

                      <div
                        className="seller-review-stars"
                        aria-label={`Note ${avis.note} sur 5`}
                      >
                        {[1, 2, 3, 4, 5].map((value) => (
                          <Star
                            key={value}
                            size={16}
                            className={
                              value <= avis.note ? 'star-filled' : 'star-empty'
                            }
                          />
                        ))}
                        <span>{avis.note}/5</span>
                      </div>
                    </div>

                    {avis.commentaire && (
                      <p className="seller-review-comment">
                        {avis.commentaire}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  )
}

export default SellerProfile
