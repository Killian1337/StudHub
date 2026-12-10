import { useState } from 'react'
import type { MouseEvent } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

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
  const list = images.length > 0 ? images : ['/products/sac.jpg']
  const safeIndex = index < list.length ? index : 0
  const current = list[safeIndex]
  const hasMultiple = list.length > 1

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
      <div className="carousel-stage">
        {isImageUrl(current) ? (
          <img
            src={current}
            alt={`${alt} (${safeIndex + 1}/${list.length})`}
          />
        ) : (
          <span>{current}</span>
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
    </div>
  )
}

export default ImageCarousel
