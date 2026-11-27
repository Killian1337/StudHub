import { reviews } from '../data/reviews'
import { ArrowLeft, User, Package, Star } from 'lucide-react'
import type { Product } from '../types/Product'
import ProductCard from './ProductCard'

type SellerProfileProps = {
  seller: string
  products: Product[]
  onBack: () => void
  onViewProduct: (id: number) => void
}

function SellerProfile({
  seller,
  products,
  onBack,
  onViewProduct,
}: SellerProfileProps) {
  const sellerProducts = products.filter(
    (product) => product.seller === seller
  )

  const sellerReviews = reviews.filter(
    (review) => review.seller === seller
  )

  const averageRating = sellerReviews.length > 0
    ? sellerReviews.reduce(
        (total, review) => total + review.rating, 0
      ) / sellerReviews.length
    : 0

  return (
    <section className="seller-profile">
      <button className="back-button" onClick={onBack}>
        <ArrowLeft size={20} />
        Retour
      </button>

      <div className="seller-header">
        <div className="seller-avatar">
          <User size={48} />
        </div>

        <div>
          <h2>{seller}</h2>
          <p>Vendeur StudHub</p>

          <div className="seller-rating">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                size={20}
                fill={star <= Math.round(averageRating) ? '#F5C518' : 'none'}
              />
            ))}

            <span>
              {sellerReviews.length > 0
                ? `${averageRating.toFixed(1)}/5 (${sellerReviews.length} avis)`
                : 'Aucun avis pour le moment'}
            </span>
          </div>

          <p>
            <Package size={18} />
            {sellerProducts.length} annonce{sellerProducts.length > 1 ? 's' : ''}
          </p>
        </div>
      </div>

      <h3>Avis des acheteurs</h3>

      <div className="seller-reviews">
        {sellerReviews.length === 0 ? (
          <p>Aucun avis pour le moment.</p>
        ) : (
          sellerReviews.map((review) => (
            <div className="review-card" key={review.id}>
              <div className="review-header">
                <strong>{review.buyer}</strong>
                <small>{review.date}</small>
              </div>

              <div className="seller-rating">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    size={18}
                    fill={star <= review.rating ? '#F5C518' : 'none'}
                  />
                ))}
              </div>

              <p>{review.comment}</p>
            </div>
          ))
        )}
      </div>

      <h3>Annonces du vendeur</h3>

      <div className="products-grid">
        {sellerProducts.map((product) => (
          <ProductCard
            key={product.id}
            id={product.id}
            name={product.name}
            price={product.price}
            image={product.image}
            onView={onViewProduct}
          />
        ))}
      </div>
    </section>
  )
}

export default SellerProfile