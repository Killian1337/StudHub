import { useEffect, useState } from 'react'
import type { MouseEvent } from 'react'
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react'

type ImageCarouselProps = {
  images: string[]
  alt: string
  variant: 'card' | 'detail'
}

function isImageUrl(value: string): boolean {
  return (
    value.startsWith('/') ||
    value.startsWith('http://') ||
    value.startsWith('https://') ||
    value.startsWith('data:image/')
  )
}

function ImageCarousel({ images, alt, variant }: ImageCarouselProps) {
  const [index, setIndex] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const list = images.length > 0 ? images : ['/products/sac.jpg']
  const safeIndex = index < list.length ? index : 0
  const current = list[safeIndex]
  const hasMultiple = list.length > 1
  const canZoom = variant === 'detail' && isImageUrl(current)

  useEffect(() => {
    if (!lightboxOpen) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setLightboxOpen(false)
      } else if (event.key === 'ArrowLeft' && hasMultiple) {
        setIndex((prev) => (prev - 1 + list.length) % list.length)
      } else if (event.key === 'ArrowRight' && hasMultiple) {
        setIndex((prev) => (prev + 1) % list.length)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [lightboxOpen, hasMultiple, list.length])

  function handlePrev(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation()
    setIndex((prev) => (prev - 1 + list.length) % list.length)
  }

  function handleNext(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation()
    setIndex((prev) => (prev + 1) % list.length)
  }

  function handleSelect(
    event: MouseEvent<HTMLButtonElement>,
    targetIndex: number
  ) {
    event.stopPropagation()
    setIndex(targetIndex)
  }

  return (
    <div className={`carousel carousel-${variant}`}>
      <div className={`carousel-stage ${canZoom ? 'is-zoomable' : ''}`}>
        {isImageUrl(current) ? (
          <img
            src={current}
            alt={`${alt} (${safeIndex + 1}/${list.length})`}
            onClick={canZoom ? () => setLightboxOpen(true) : undefined}
          />
        ) : (
          <span>{current}</span>
        )}

        {canZoom && (
          <button
            type="button"
            className="carousel-zoom-btn"
            aria-label="Agrandir la photo"
            onClick={() => setLightboxOpen(true)}
          >
            <Maximize2 size={16} />
          </button>
        )}

        {hasMultiple && (
          <>
            <button
              type="button"
              className="carousel-arrow prev"
              aria-label="Photo précédente"
              onClick={handlePrev}
            >
              <ChevronLeft size={variant === 'detail' ? 24 : 18} />
            </button>

            <button
              type="button"
              className="carousel-arrow next"
              aria-label="Photo suivante"
              onClick={handleNext}
            >
              <ChevronRight size={variant === 'detail' ? 24 : 18} />
            </button>

            <span className="carousel-counter" aria-live="polite">
              {safeIndex + 1} / {list.length}
            </span>

            {variant === 'card' && (
              <div
                className="carousel-dots"
                role="tablist"
                aria-label="Choisir une photo"
              >
                {list.map((_, dotIdx) => (
                  <button
                    key={dotIdx}
                    type="button"
                    className={`carousel-dot ${dotIdx === safeIndex ? 'active' : ''}`}
                    aria-label={`Photo ${dotIdx + 1}`}
                    aria-selected={dotIdx === safeIndex}
                    onClick={(event) => handleSelect(event, dotIdx)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {variant === 'detail' && hasMultiple && (
        <div className="carousel-thumbnails" aria-label="Miniatures des photos">
          {list.map((src, thumbIdx) => (
            <button
              key={`${src}-${thumbIdx}`}
              type="button"
              className={`carousel-thumb ${thumbIdx === safeIndex ? 'active' : ''}`}
              aria-label={`Afficher la photo ${thumbIdx + 1}`}
              aria-pressed={thumbIdx === safeIndex}
              onClick={(event) => handleSelect(event, thumbIdx)}
            >
              {isImageUrl(src) ? (
                <img src={src} alt={`${alt} miniature ${thumbIdx + 1}`} />
              ) : (
                <span>{src}</span>
              )}
            </button>
          ))}
        </div>
      )}

      {lightboxOpen && canZoom && (
        <div
          className="lightbox-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Aperçu agrandi : ${alt}`}
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            className="lightbox-close"
            aria-label="Fermer l'aperçu"
            onClick={() => setLightboxOpen(false)}
          >
            <X size={24} />
          </button>

          <div
            className="lightbox-content"
            onClick={(event) => event.stopPropagation()}
          >
            <img
              src={current}
              alt={`${alt} (${safeIndex + 1}/${list.length})`}
            />

            {hasMultiple && (
              <>
                <button
                  type="button"
                  className="carousel-arrow prev"
                  aria-label="Photo précédente"
                  onClick={handlePrev}
                >
                  <ChevronLeft size={28} />
                </button>
                <button
                  type="button"
                  className="carousel-arrow next"
                  aria-label="Photo suivante"
                  onClick={handleNext}
                >
                  <ChevronRight size={28} />
                </button>
                <span className="lightbox-counter">
                  {safeIndex + 1} / {list.length}
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default ImageCarousel
