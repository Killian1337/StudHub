import {
  ImagePlus,
  Coins,
  Send,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'

const MIN_IMAGES = 1
const MAX_IMAGES = 5
const MAX_FILE_SIZE = 5 * 1024 * 1024
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export type NewOfferSubmission = {
  name: string
  price: number
  category: string
  condition: string
  description: string
  files: File[]
}

type PhotoItem = {
  id: string
  file: File
  previewUrl: string
}

type SellFormProps = {
  onSubmit: (offer: NewOfferSubmission) => Promise<void>
  onCancel: () => void
}

function SellForm({ onSubmit, onCancel }: SellFormProps) {
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [category, setCategory] = useState('Électronique')
  const [condition, setCondition] = useState('Bon état')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [photos, setPhotos] = useState<PhotoItem[]>([])
  const [submitting, setSubmitting] = useState(false)
  const photosRef = useRef<PhotoItem[]>([])

  photosRef.current = photos

  useEffect(() => {
    return () => {
      for (const photo of photosRef.current) {
        URL.revokeObjectURL(photo.previewUrl)
      }
    }
  }, [])

  function handleImagesUpload(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return

    const remaining = MAX_IMAGES - photos.length
    if (remaining <= 0) {
      setError(`Vous pouvez ajouter au maximum ${MAX_IMAGES} photos.`)
      return
    }

    const selected = Array.from(fileList)
    const nextPhotos: PhotoItem[] = []
    let validationError = ''

    for (const file of selected) {
      if (nextPhotos.length >= remaining) {
        validationError = `Maximum ${MAX_IMAGES} photos autorisées : les photos en trop n'ont pas été ajoutées.`
        break
      }
      if (!ACCEPTED_TYPES.has(file.type)) {
        validationError =
          'Seuls les formats JPG, PNG et WEBP sont acceptés.'
        continue
      }
      if (file.size > MAX_FILE_SIZE) {
        validationError = 'Chaque photo ne doit pas dépasser 5 Mo.'
        continue
      }

      nextPhotos.push({
        id: `${file.name}-${file.size}-${crypto.randomUUID()}`,
        file,
        previewUrl: URL.createObjectURL(file),
      })
    }

    if (nextPhotos.length > 0) {
      setPhotos((prev) => [...prev, ...nextPhotos])
    }
    setError(validationError)
  }

  function handleRemovePhoto(id: string) {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id)
      if (target) {
        URL.revokeObjectURL(target.previewUrl)
      }
      return prev.filter((p) => p.id !== id)
    })
    setError('')
  }

  function handleMovePhoto(index: number, direction: -1 | 1) {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= photos.length) return
    setPhotos((prev) => {
      const copy = [...prev]
      const [moved] = copy.splice(index, 1)
      copy.splice(targetIndex, 0, moved)
      return copy
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    const numericPrice = Number(price)

    if (photos.length < MIN_IMAGES || photos.length > MAX_IMAGES) {
      setError(
        `Veuillez ajouter entre ${MIN_IMAGES} et ${MAX_IMAGES} photos de l'article.`
      )
      return
    }

    if (!name.trim() || !description.trim()) {
      setError('Veuillez remplir tous les champs obligatoires.')
      return
    }

    if (!Number.isSafeInteger(numericPrice) || numericPrice <= 0) {
      setError('Le prix doit être un nombre entier positif.')
      return
    }

    setSubmitting(true)
    try {
      await onSubmit({
        name: name.trim(),
        price: numericPrice,
        category,
        condition,
        description: description.trim(),
        files: photos.map((p) => p.file),
      })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de publier l'annonce."
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="sell-page">
      <h2>Vendre un article</h2>
      <p>Publiez une annonce sur StudHub.</p>

      <form className="sell-form" onSubmit={handleSubmit}>
        <div className="upload-header">
          <label>
            Photos de l'article * ({photos.length} / {MAX_IMAGES})
          </label>
          <small>Minimum 1 photo, maximum 5 — la 1re sera la photo principale</small>
        </div>

        {photos.length === 0 ? (
          <div className="upload-zone">
            <label className="upload-label">
              <ImagePlus size={42} />
              <strong>Ajouter des photos (1 à 5)</strong>
              <small>JPG, PNG, WEBP — Maximum 5 Mo par photo</small>

              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => {
                  handleImagesUpload(event.target.files)
                  event.target.value = ''
                }}
              />
            </label>
          </div>
        ) : (
          <div className="upload-grid">
            {photos.map((photo, idx) => (
              <div className="upload-thumb" key={photo.id}>
                <img
                  src={photo.previewUrl}
                  alt={`Aperçu photo ${idx + 1}`}
                />

                {idx === 0 && (
                  <span className="upload-main-badge">Principale</span>
                )}

                <button
                  type="button"
                  className="remove-image"
                  aria-label={`Supprimer la photo ${idx + 1}`}
                  onClick={() => handleRemovePhoto(photo.id)}
                >
                  <X size={16} />
                </button>

                {photos.length > 1 && (
                  <div className="upload-reorder">
                    <button
                      type="button"
                      aria-label="Déplacer à gauche"
                      disabled={idx === 0}
                      onClick={() => handleMovePhoto(idx, -1)}
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label="Déplacer à droite"
                      disabled={idx === photos.length - 1}
                      onClick={() => handleMovePhoto(idx, 1)}
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </div>
            ))}

            {photos.length < MAX_IMAGES && (
              <label className="upload-add-tile">
                <ImagePlus size={28} />
                <span>Ajouter ({MAX_IMAGES - photos.length} rest.)</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    handleImagesUpload(event.target.files)
                    event.target.value = ''
                  }}
                />
              </label>
            )}
          </div>
        )}

        <label htmlFor="sell-name">Nom de l'article *</label>
        <input
          id="sell-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Ex. Calculatrice scientifique"
          maxLength={100}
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
          maxLength={1000}
          required
        />

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          <button type="button" className="cancel-button" onClick={onCancel}>
            Annuler
          </button>

          <button
            type="submit"
            className="submit-button"
            disabled={submitting}
          >
            <Send size={18} />
            {submitting ? 'Publication...' : "Publier l'annonce"}
          </button>
        </div>
      </form>
    </section>
  )
}

export default SellForm
