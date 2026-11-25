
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
        <span>{image}</span>
      </div>

      <div className="product-info">
        <h3>{name}</h3>
        <p className="product-price">{price} tokens</p>

        <button
          type="button"
          onClick={() => onView(id)}
        >
          Voir l'annonce
        </button>
      </div>
    </article>
  )
}

export default ProductCard
