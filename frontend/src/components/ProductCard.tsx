import { Coins, ArrowRight } from 'lucide-react'
import ImageCarousel from './ImageCarousel'

type ProductCardProps = {
  id: number
  name: string
  price: number
  images: string[]
  onView: (id: number) => void
}

function ProductCard({
  id,
  name,
  price,
  images,
  onView,
}: ProductCardProps) {
  return (
    <article className="product-card">
      <div className="product-image">
        <ImageCarousel images={images} alt={name} variant="card" />
      </div>

      <div className="product-info">
        <h3>{name}</h3>

        <p className="product-price">
          <Coins size={22} />
          {price} tokens
        </p>

        <button
          type="button"
          onClick={() => onView(id)}
        >
          Voir l'annonce
          <ArrowRight size={18} />
        </button>
      </div>
    </article>
  )
}

export default ProductCard