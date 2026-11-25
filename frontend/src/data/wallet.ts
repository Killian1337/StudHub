export type Transaction = {
  id: number
  title: string
  amount: number
  date: string
}

export const initialBalance = 350

export const transactions: Transaction[] = [
  {
    id: 1,
    title: 'Solde initial',
    amount: 500,
    date: '15/11/2026',
  },
  {
    id: 2,
    title: 'Achat de livres',
    amount: -80,
    date: '17/11/2026',
  },
  {
    id: 3,
    title: 'Achat d’un sac',
    amount: -70,
    date: '19/11/2026',
  },
]