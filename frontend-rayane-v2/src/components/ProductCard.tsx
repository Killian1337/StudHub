import { Coins, ArrowRight } from 'lucide-react'

type ProductCardProps = {
  id: number
  name: string
  price: number
  image: string
  onView: (id: number) => void
}

function ProductCard({
  id,
  name,
  price,
  image,
  onView,
}: ProductCardProps) {
  return (
    <article className="product-card">
      <div className="product-image">
  {image.startsWith('/') || image.startsWith('http') || image.startsWith('data:image/') ? (
    <img src={image} alt={name} />
  ) : (
    <span>{image}</span>
  )}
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