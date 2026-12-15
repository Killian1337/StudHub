import {
  ImagePlus,
  Coins,
  Send,
  Save,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { resolveOffreImageUrl } from '../api/client'

const MIN_IMAGES = 1
const MAX_IMAGES = 5
const MAX_FILE_SIZE = 5 * 1024 * 1024
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const DEFAULT_CATEGORIES = ['Électronique', 'Livres', 'Accessoires', 'Maison']
const DEFAULT_CONDITIONS = [
  'Comme neuf',
  'Très bon état',
  'Bon état',
  'État correct',
]

export type EditableOffer = {
  id: number
  name: string
  price: number
  category: string
  condition: string
  description: string
  images: string[]
}

export type NewOfferSubmission = {
  name: string
  price: number
  category: string
  condition: string
  description: string
  files: File[]
  photoOrder: string[]
}

type PhotoItem =
  | {
      id: string
      kind: 'existing'
      existingName: string
      previewUrl: string
    }
  | {
      id: string
      kind: 'new'
      file: File
      previewUrl: string
    }

type SellFormProps = {
  initialOffer?: EditableOffer | null
  onSubmit: (offer: NewOfferSubmission) => Promise<void>
  onCancel: () => void
}

function SellForm({ initialOffer, onSubmit, onCancel }: SellFormProps) {
  const isEditing = Boolean(initialOffer)
  const minImages =
    isEditing && (initialOffer?.images.length ?? 0) === 0 ? 0 : MIN_IMAGES

  const [name, setName] = useState(initialOffer?.name ?? '')
  const [price, setPrice] = useState(
    initialOffer ? String(initialOffer.price) : ''
  )
  const [category, setCategory] = useState(
    initialOffer?.category || 'Électronique'
  )
  const [condition, setCondition] = useState(
    initialOffer?.condition || 'Bon état'
  )
  const [description, setDescription] = useState(
    initialOffer?.description ?? ''
  )
  const [error, setError] = useState('')
  const [photos, setPhotos] = useState<PhotoItem[]>(() =>
    (initialOffer?.images ?? []).map((img, idx) => ({
      id: `existing-${idx}-${img}`,
      kind: 'existing' as const,
      existingName: img,
      previewUrl: resolveOffreImageUrl(img),
    }))
  )
  const [submitting, setSubmitting] = useState(false)
  const photosRef = useRef<PhotoItem[]>([])

  photosRef.current = photos

  useEffect(() => {
    return () => {
      for (const photo of photosRef.current) {
        if (photo.kind === 'new') {
          URL.revokeObjectURL(photo.previewUrl)
        }
      }
    }
  }, [])

  const categoryOptions = DEFAULT_CATEGORIES.includes(category)
    ? DEFAULT_CATEGORIES
    : [category, ...DEFAULT_CATEGORIES]

  const conditionOptions = DEFAULT_CONDITIONS.includes(condition)
    ? DEFAULT_CONDITIONS
    : [condition, ...DEFAULT_CONDITIONS]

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
        kind: 'new',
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
      if (target && target.kind === 'new') {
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

    if (photos.length < minImages || photos.length > MAX_IMAGES) {
      setError(
        `Veuillez ajouter entre ${minImages} et ${MAX_IMAGES} photos de l'article.`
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

    const files: File[] = []
    const photoOrder: string[] = []
    for (const photo of photos) {
      if (photo.kind === 'existing') {
        photoOrder.push(`existing:${photo.existingName}`)
      } else {
        photoOrder.push(`new:${files.length}`)
        files.push(photo.file)
      }
    }

    setSubmitting(true)
    try {
      await onSubmit({
        name: name.trim(),
        price: numericPrice,
        category,
        condition,
        description: description.trim(),
        files,
        photoOrder,
      })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEditing
            ? "Impossible de modifier l'annonce."
            : "Impossible de publier l'annonce."
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="sell-page">
      <h2>{isEditing ? "Modifier l'annonce" : 'Vendre un article'}</h2>
      <p>
        {isEditing
          ? 'Mettez à jour les informations et les photos de votre annonce.'
          : 'Publiez une annonce sur StudHub.'}
      </p>

      <form className="sell-form" onSubmit={handleSubmit}>
        <div className="upload-header">
          <label>
            Photos de l'article {minImages > 0 ? '*' : ''} ({photos.length} /{' '}
            {MAX_IMAGES})
          </label>
          <small>
            {minImages > 0
              ? 'Minimum 1 photo, maximum 5 — la 1re sera la photo principale'
              : "Jusqu'à 5 photos — la 1re sera la photo principale"}
          </small>
        </div>

        {photos.length === 0 ? (
          <div className="upload-zone">
            <label className="upload-label">
              <ImagePlus size={42} />
              <strong>
                Ajouter des photos ({minImages > 0 ? '1 à 5' : "jusqu'à 5"})
              </strong>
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
          Prix en STK *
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
          {categoryOptions.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>

        <label htmlFor="sell-condition">État</label>
        <select
          id="sell-condition"
          value={condition}
          onChange={(event) => setCondition(event.target.value)}
        >
          {conditionOptions.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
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
            {isEditing ? <Save size={18} /> : <Send size={18} />}
            {submitting
              ? isEditing
                ? 'Enregistrement...'
                : 'Publication...'
              : isEditing
                ? 'Enregistrer les modifications'
                : "Publier l'annonce"}
          </button>
        </div>
      </form>
    </section>
  )
}

export default SellForm
