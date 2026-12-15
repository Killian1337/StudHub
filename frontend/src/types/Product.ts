export type Product = {
  id: number
  name: string
  price: number
  image: string
  images: string[]
  rawImages?: string[]
  category: string
  description: string
  seller: string
  sellerMatricule?: number
  sellerRating: number | null
  sellerReviewCount: number
  condition: string
}