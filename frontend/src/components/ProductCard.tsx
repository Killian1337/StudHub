import { Coins, ArrowRight, Star, User } from 'lucide-react'
import ImageCarousel from './ImageCarousel'

type ProductCardProps = {
  id: number
  name: string
  price: number
  images: string[]
  category?: string
  condition?: string
  seller?: string
  sellerRating?: number | null
  sellerReviewCount?: number
  isOwnOffer?: boolean
  onView: (id: number) => void
}

function ProductCard({
  id,
  name,
  price,
  images,
  category,
  condition,
  seller,
  sellerRating,
  sellerReviewCount = 0,
  isOwnOffer = false,
  onView,
}: ProductCardProps) {
  return (
    <article
      className="product-card product-card-clickable"
      onClick={() => onView(id)}
    >
      <div className="product-image">
        <ImageCarousel images={images} alt={name} variant="card" />
        {category && <span className="product-category-badge">{category}</span>}
        {isOwnOffer && (
          <span className="product-own-badge">Votre annonce</span>
        )}
      </div>

      <div className="product-info">
        <div className="product-meta-row">
          {condition && <span className="product-condition">{condition}</span>}
          {seller && (
            <span className="product-seller-inline">
              <User size={13} />
              {seller}
              {sellerRating !== null &&
                sellerRating !== undefined &&
                sellerReviewCount > 0 && (
                  <span className="product-rating-inline">
                    <Star size={12} className="star-filled" />
                    {sellerRating.toFixed(1)}
                  </span>
                )}
            </span>
          )}
        </div>

        <h3 className="product-title">{name}</h3>

        <div className="product-footer">
          <p className="product-price">
            <Coins size={20} />
            {price} STK
          </p>

          <button
            type="button"
            className="product-view-button"
            onClick={(event) => {
              event.stopPropagation()
              onView(id)
            }}
          >
            {isOwnOffer ? 'Gérer' : 'Voir'}
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </article>
  )
}

export default ProductCard