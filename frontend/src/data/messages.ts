import type { Conversation } from '../types/Message'

export const conversations: Conversation[] = [
  {
    id: 1,
    participant: 'Sarah',
    productId: 1,
    productName: 'Calculatrice scientifique',
    productImage: '/products/calculatrice.jpg',
    messages: [
      {
        id: 1,
        sender: 'me',
        content: 'Bonjour, la calculatrice est toujours disponible ?',
        timestamp: '14:20',
        read: true,
      },
      {
        id: 2,
        sender: 'other',
        content: 'Salut ! Oui, elle est toujours disponible.',
        timestamp: '14:25',
        read: false,
      },
    ],
  },
  {
    id: 2,
    participant: 'Thomas',
    productId: 2,
    productName: 'Casque audio',
    productImage: '/products/casque.jpg',
    messages: [
      {
        id: 3,
        sender: 'other',
        content: 'Bonjour, tu serais disponible demain à l’ECAM ?',
        timestamp: '11:30',
        read: false,
      },
    ],
  },
]