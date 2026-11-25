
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
}

function ProductDetail({ product, onBack }: ProductDetailProps) {
  return (
    <section className="product-detail">
      <button
        type="button"
        className="back-button"
        onClick={onBack}
      >
        ← Retour aux annonces
      </button>

      <div className="detail-layout">
        <div className="detail-image">
          {product.image}
        </div>

        <div className="detail-info">
          <p className="detail-category">{product.category}</p>
          <h2>{product.name}</h2>

          <p className="detail-price">
            {product.price} tokens
          </p>

          <p><strong>État :</strong> {product.condition}</p>
          <p><strong>Vendeur :</strong> {product.seller}</p>

          <h3>Description</h3>
          <p>{product.description}</p>

          <button type="button" className="buy-button" disabled>
            Acheter (bientôt disponible)
          </button>
        </div>
      </div>
    </section>
  )
}

export default ProductDetail
