export type User = {
  id: number
  firstName: string
  lastName: string
  email: string
  school: string
  studyYear: string
  joinDate: string
}

export const currentUser: User = {
  id: 1,
  firstName: 'Alex',
  lastName: 'Martin',
  email: 'alex.martin@example.com',
  school: 'ECAM',
  studyYear: 'Master 1',
  joinDate: 'Novembre 2026',
}