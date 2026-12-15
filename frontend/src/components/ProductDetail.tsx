import { useState } from 'react'
import {
  ArrowLeft,
  ChevronRight,
  Coins,
  MessageCircle,
  User,
  Tag,
  ShoppingCart,
  ShieldCheck,
  Star,
  Pencil,
} from 'lucide-react'
import type { Product } from '../types/Product'
import type { LoggedUser } from './Auth'
import ImageCarousel from './ImageCarousel'

type ProductDetailProps = {
  product: Product
  currentUser: LoggedUser | null
  userBalance: number | null
  balanceHidden: boolean
  onBack: () => void
  onBuy: (productId: number) => Promise<void>
  onContact: (productId: number) => Promise<void>
  onRequireAuth: () => void
  onViewSeller: (sellerMatricule: number) => void
  onEdit?: (product: Product) => void
}

function ProductDetail({
  product,
  currentUser,
  userBalance,
  balanceHidden,
  onBack,
  onBuy,
  onContact,
  onRequireAuth,
  onViewSeller,
  onEdit,
}: ProductDetailProps) {
  const [buying, setBuying] = useState(false)
  const [contacting, setContacting] = useState(false)
  const [error, setError] = useState('')

  const isOwnOffer =
    currentUser !== null &&
    product.sellerMatricule !== undefined &&
    product.sellerMatricule === currentUser.matricule

  const insufficientBalance =
    currentUser !== null &&
    !isOwnOffer &&
    userBalance !== null &&
    userBalance < product.price
  const missingStk =
    insufficientBalance && userBalance !== null
      ? product.price - userBalance
      : 0

  async function handleBuyClick() {
    if (!currentUser) {
      onRequireAuth()
      return
    }
    setError('')
    setBuying(true)
    try {
      await onBuy(product.id)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de finaliser l'achat."
      )
    } finally {
      setBuying(false)
    }
  }

  async function handleContactClick() {
    if (!currentUser) {
      onRequireAuth()
      return
    }
    setError('')
    setContacting(true)
    try {
      await onContact(product.id)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'ouvrir la conversation."
      )
    } finally {
      setContacting(false)
    }
  }

  return (
    <section className="product-detail">
      <button
        type="button"
        className="back-button"
        onClick={onBack}
      >
        <ArrowLeft size={20} />
        Retour aux annonces
      </button>

      <div className="detail-layout">
        <div className="detail-gallery">
          <ImageCarousel
            key={product.id}
            images={product.images}
            alt={product.name}
            variant="detail"
          />
        </div>

        <div className="detail-info">
          <p className="detail-category">{product.category}</p>
          <h2>{product.name}</h2>

          <p className="detail-price">
            <Coins size={30} />
            {product.price} STK
          </p>

          <div className="detail-attributes">
            <div className="detail-attribute">
              <Tag size={22} />
              <div>
                <small>État du produit</small>
                <strong>{product.condition}</strong>
              </div>
            </div>

            {product.sellerMatricule !== undefined ? (
              <button
                type="button"
                className="detail-attribute detail-seller-card detail-seller-clickable"
                aria-label={
                  currentUser
                    ? `Voir le profil de ${product.seller}`
                    : 'Se connecter pour voir le profil du vendeur'
                }
                onClick={() => {
                  if (!currentUser) {
                    onRequireAuth()
                    return
                  }
                  onViewSeller(product.sellerMatricule!)
                }}
              >
                <User size={22} />
                <div className="detail-seller-content">
                  <small>Vendeur</small>
                  <strong>{product.seller}</strong>
                  <div className="seller-rating">
                    <Star
                      size={15}
                      className={
                        product.sellerRating !== null &&
                        product.sellerReviewCount > 0
                          ? 'star-filled'
                          : 'star-empty'
                      }
                    />
                    {product.sellerRating !== null &&
                    product.sellerReviewCount > 0 ? (
                      <span>
                        {product.sellerRating.toFixed(1)} / 5 (
                        {product.sellerReviewCount} avis)
                      </span>
                    ) : (
                      <span>Nouveau vendeur · Aucun avis</span>
                    )}
                  </div>
                </div>
                <ChevronRight size={18} className="detail-seller-chevron" />
              </button>
            ) : (
              <div className="detail-attribute detail-seller-card">
                <User size={22} />
                <div>
                  <small>Vendeur</small>
                  <strong>{product.seller}</strong>
                </div>
              </div>
            )}
          </div>

          <h3>Description</h3>
          <p>{product.description}</p>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          {isOwnOffer ? (
            onEdit ? (
              <button
                type="button"
                className="buy-button"
                onClick={() => onEdit(product)}
              >
                <Pencil size={20} />
                Modifier mon annonce
              </button>
            ) : (
              <button type="button" className="buy-button" disabled>
                <ShoppingCart size={22} />
                C'est votre annonce
              </button>
            )
          ) : (
            <div className="detail-cta-group">
              <button
                type="button"
                className="buy-button"
                disabled={buying || contacting || insufficientBalance}
                onClick={handleBuyClick}
              >
                <ShoppingCart size={22} />
                {!currentUser
                  ? 'Se connecter pour acheter'
                  : insufficientBalance
                    ? balanceHidden
                      ? 'Solde insuffisant'
                      : `Solde insuffisant (manque ${missingStk} STK)`
                    : buying
                      ? 'Réservation...'
                      : `Réserver pour ${product.price} STK`}
              </button>

              {currentUser && (
                <button
                  type="button"
                  className="contact-seller-button"
                  disabled={buying || contacting}
                  onClick={handleContactClick}
                >
                  <MessageCircle size={20} />
                  {contacting ? 'Ouverture...' : 'Contacter le vendeur'}
                </button>
              )}
            </div>
          )}

          {!isOwnOffer && (
            <div className="escrow-info-box">
              <ShieldCheck size={18} />
              <p>
                <strong>Paiement protégé :</strong> vos STK sont mis de côté
                lors de la réservation et versés au vendeur uniquement lorsque{' '}
                <strong>vous et le vendeur</strong> confirmez la remise lors de
                la rencontre (depuis <em>Mon profil</em>).
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export default ProductDetail