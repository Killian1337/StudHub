import { useState } from 'react'
import { ArrowLeft, Coins, User, Tag, ShoppingCart, Star } from 'lucide-react'
import type { Product } from '../types/Product'
import type { LoggedUser } from './Auth'
import ImageCarousel from './ImageCarousel'

type ProductDetailProps = {
  product: Product
  currentUser: LoggedUser | null
  onBack: () => void
  onBuy: (productId: number) => Promise<void>
  onRequireAuth: () => void
}

function ProductDetail({
  product,
  currentUser,
  onBack,
  onBuy,
  onRequireAuth,
}: ProductDetailProps) {
  const [buying, setBuying] = useState(false)
  const [error, setError] = useState('')

  const isOwnOffer =
    currentUser !== null &&
    product.sellerMatricule !== undefined &&
    product.sellerMatricule === currentUser.matricule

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
            {product.price} tokens
          </p>

          <div className="detail-attributes">
            <div className="detail-attribute">
              <Tag size={22} />
              <div>
                <small>État du produit</small>
                <strong>{product.condition}</strong>
              </div>
            </div>

            <div className="detail-attribute detail-seller-card">
              <User size={22} />
              <div>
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
            </div>
          </div>

          <h3>Description</h3>
          <p>{product.description}</p>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          {isOwnOffer ? (
            <button type="button" className="buy-button" disabled>
              <ShoppingCart size={22} />
              C'est votre annonce
            </button>
          ) : (
            <button
              type="button"
              className="buy-button"
              disabled={buying}
              onClick={handleBuyClick}
            >
              <ShoppingCart size={22} />
              {!currentUser
                ? 'Se connecter pour acheter'
                : buying
                  ? 'Achat en cours...'
                  : `Acheter pour ${product.price} tokens`}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}

export default ProductDetail