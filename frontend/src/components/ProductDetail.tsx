import {
  ArrowLeft,
  Coins,
  User,
  Tag,
  ShoppingCart,
  MessageCircle
} from 'lucide-react'
import { reviews } from '../data/reviews'

type ProductDetailProps = {
  product: {
    id: number
    name: string
    price: number
    image: string
    category: string
    description: string
    seller: string
    condition: string
  }
  onBack: () => void
  onContactSeller: () => void
  onSellerClick: (seller: string) => void
}

function ProductDetail({
  product,
  onBack,
  onContactSeller,
  onSellerClick
}: ProductDetailProps) {

  const sellerReviews = reviews.filter(
    (review) => review.seller === product.seller
  )

  const averageRating = sellerReviews.length > 0
    ? sellerReviews.reduce(
        (total, review) => total + review.rating, 0
      ) / sellerReviews.length
    : 0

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
        <div className="detail-image">
          {product.image.startsWith('/') ||
          product.image.startsWith('http') ||
          product.image.startsWith('data:image/') ? (
            <img
              src={product.image}
              alt={product.name}
            />
          ) : (
            <span>{product.image}</span>
          )}
        </div>

        <div className="detail-info">
          <p className="detail-category">
            {product.category}
          </p>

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

            <div className="detail-attribute">
              <User size={22} />

              <div>
                <small>Vendeur</small>

                <button
                  type="button"
                  className="seller-link"
                  onClick={() => onSellerClick(product.seller)}
                >
                  {product.seller}
                </button>

                <p className="product-seller-rating">
                  {sellerReviews.length > 0
                    ? `★ ${averageRating.toFixed(1)}/5 (${sellerReviews.length} avis)`
                    : 'Aucun avis pour le moment'}
                </p>
              </div>
            </div>
          </div>

          <h3>Description</h3>
          <p>{product.description}</p>

          <button
            type="button"
            className="buy-button"
            disabled
          >
            <ShoppingCart size={22} />
            Acheter (bientôt disponible)
          </button>

          <button
            type="button"
            className="contact-seller-button"
            onClick={onContactSeller}
          >
            <MessageCircle size={22} />
            Contacter le vendeur
          </button>
        </div>
      </div>
    </section>
  )
}

export default ProductDetail