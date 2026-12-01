export type Message = {
  id: number
  sender: 'me' | 'other'
  content: string
  timestamp: string
  read: boolean
}

export type Conversation = {
  id: number
  participant: string
  productId: number
  productName: string
  productImage: string
  messages: Message[]
}