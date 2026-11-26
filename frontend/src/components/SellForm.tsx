
import { ImagePlus, Coins, Send, X } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Product } from '../types/Product'

type SellFormProps = {
  onSubmit: (product: Product) => void
  onCancel: () => void
}

function SellForm({ onSubmit, onCancel }: SellFormProps) {
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [category, setCategory] = useState('Électronique')
  const [condition, setCondition] = useState('Bon état')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [image, setImage] = useState('')

function handleImageUpload(file: File | undefined) {
  if (!file) return

  if (!file.type.startsWith('image/')) {
    setError('Veuillez sélectionner une image.')
    return
  }

  if (file.size > 5 * 1024 * 1024) {
    setError('La photo ne doit pas dépasser 5 Mo.')
    return
  }

  const reader = new FileReader()

  reader.onload = () => {
    setImage(reader.result as string)
    setError('')
  }

  reader.readAsDataURL(file)
}

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    const numericPrice = Number(price)

    if (!name.trim() || !description.trim()) {
      setError('Veuillez remplir tous les champs obligatoires.')
      return
    }

    if (!Number.isSafeInteger(numericPrice) || numericPrice <= 0) {
      setError('Le prix doit être un nombre entier positif.')
      return
    }

    const newProduct: Product = {
      id: Date.now(),
      name: name.trim(),
      price: numericPrice,
      image: image || '📦',
      category,
      condition,
      description: description.trim(),
      seller: 'Étudiant ECAM',
    }

    onSubmit(newProduct)
  }

  return (
    <section className="sell-page">
      <h2>Vendre un article</h2>
      <p>Publiez une annonce sur StudHub.</p>

      <form className="sell-form" onSubmit={handleSubmit}>
      <label>Photo de l'article</label>

<div className="upload-zone">
  {image ? (
    <div className="upload-preview">
      <img src={image} alt="Aperçu de l'article" />

      <button
        type="button"
        className="remove-image"
        aria-label="Supprimer la photo"
        onClick={() => setImage('')}
      >
        <X size={20} />
      </button>
    </div>
  ) : (
    <label className="upload-label">
      <ImagePlus size={42} />
      <strong>Ajouter une photo</strong>
      <small>JPG, PNG, WEBP — Maximum 5 Mo</small>

      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) =>
          handleImageUpload(event.target.files?.[0])
        }
      />
    </label>
  )}
</div>
        <label htmlFor="sell-name">Nom de l'article *</label>
        <input
          id="sell-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Ex. Calculatrice scientifique"
          required
        />

        <label htmlFor="sell-price" className="sell-price-label">
  <Coins size={20} />
  Prix en tokens *
</label>
        <input
          id="sell-price"
          type="number"
          min="1"
          step="1"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          required
        />

        <label htmlFor="sell-category">Catégorie</label>
        <select
          id="sell-category"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option value="Électronique">Électronique</option>
          <option value="Livres">Livres</option>
          <option value="Accessoires">Accessoires</option>
          <option value="Maison">Maison</option>
        </select>

        <label htmlFor="sell-condition">État</label>
        <select
          id="sell-condition"
          value={condition}
          onChange={(event) => setCondition(event.target.value)}
        >
          <option value="Comme neuf">Comme neuf</option>
          <option value="Très bon état">Très bon état</option>
          <option value="Bon état">Bon état</option>
          <option value="État correct">État correct</option>
        </select>

        <label htmlFor="sell-description">Description *</label>
        <textarea
          id="sell-description"
          rows={5}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Décrivez votre article..."
          required
        />

        {error && <p className="form-error" role="alert">{error}</p>}

        <div className="form-actions">
          <button type="button" className="cancel-button" onClick={onCancel}>
            Annuler
          </button>

          <button type="submit" className="submit-button">
  <Send size={18} />
  Publier l'annonce
</button>
        </div>
      </form>
    </section>
  )
}

export default SellForm
