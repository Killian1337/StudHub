import { useState } from 'react'
import { Star } from 'lucide-react'

type StarRatingEditorProps = {
  label: string
  placeholder: string
  noteDonnee: number | null | undefined
  commentaireDonne?: string | null
  disabled?: boolean
  submitting?: boolean
  onSubmit: (note: number, commentaire: string) => Promise<void>
}

function StarRatingEditor({
  label,
  placeholder,
  noteDonnee,
  commentaireDonne,
  disabled = false,
  submitting = false,
  onSubmit,
}: StarRatingEditorProps) {
  const [hoverNote, setHoverNote] = useState(0)
  const [selectedNote, setSelectedNote] = useState<number | null>(null)
  const [commentaire, setCommentaire] = useState('')

  if (noteDonnee !== null && noteDonnee !== undefined) {
    return (
      <div className="purchase-rating">
        <div className="rated-summary">
          <span className="rated-badge">
            <Star size={14} className="star-filled" />
            Noté {noteDonnee}/5
          </span>
          {commentaireDonne && (
            <p className="rating-comment-saved">« {commentaireDonne} »</p>
          )}
        </div>
      </div>
    )
  }

  const activeStars = hoverNote > 0 ? hoverNote : selectedNote ?? 0

  async function handleConfirm() {
    if (selectedNote === null || disabled || submitting) return
    await onSubmit(selectedNote, commentaire)
    setSelectedNote(null)
    setCommentaire('')
    setHoverNote(0)
  }

  return (
    <div className="purchase-rating">
      <div className="rating-editor">
        <div
          className="star-picker"
          onMouseLeave={() => setHoverNote(0)}
        >
          <span>{label}</span>

          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              className="star-button"
              aria-label={`Donner ${value} sur 5`}
              disabled={disabled || submitting}
              onMouseEnter={() => setHoverNote(value)}
              onFocus={() => setHoverNote(value)}
              onBlur={() => setHoverNote(0)}
              onClick={() => setSelectedNote(value)}
            >
              <Star
                size={20}
                className={value <= activeStars ? 'star-filled' : 'star-empty'}
              />
            </button>
          ))}
        </div>

        {selectedNote !== null && (
          <div className="rating-comment-box">
            <textarea
              rows={2}
              maxLength={500}
              placeholder={placeholder}
              value={commentaire}
              disabled={disabled || submitting}
              onChange={(event) => setCommentaire(event.target.value)}
            />
            <div className="rating-comment-footer">
              <small>
                Note sélectionnée : {selectedNote}/5 · {commentaire.length}/500
              </small>
              <div className="rating-comment-actions">
                <button
                  type="button"
                  className="secondary-action-btn"
                  disabled={disabled || submitting}
                  onClick={() => {
                    setSelectedNote(null)
                    setCommentaire('')
                  }}
                >
                  Annuler
                </button>
                <button
                  type="button"
                  className="submit-button inline-action-btn"
                  disabled={disabled || submitting}
                  onClick={handleConfirm}
                >
                  {submitting ? 'Envoi...' : "Envoyer l'avis"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default StarRatingEditor
