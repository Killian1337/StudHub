import type { BackendSeanceTutorat } from '../api/client'

export type TutoratAction = 'reserver' | 'terminer' | 'valider' | 'annuler'

export function libelleStatutTutorat(statut: string): string {
  switch (statut) {
    case 'DISPONIBLE':
      return 'Disponible'
    case 'RESERVEE':
      return 'Réservée'
    case 'TERMINEE':
      return 'En attente de validation'
    case 'VALIDEE':
      return 'Validée et payée'
    case 'ANNULEE':
      return 'Annulée'
    default:
      return statut
  }
}

export function confirmationActionTutorat(
  seance: BackendSeanceTutorat,
  action: TutoratAction
): string {
  switch (action) {
    case 'reserver':
      return (
        `Voulez-vous réserver cette séance pour ${seance.prixSeance} STK ? ` +
        'Le paiement sera versé au tuteur uniquement après votre confirmation.'
      )
    case 'terminer':
      return 'Confirmez-vous que cette séance de tutorat est terminée ?'
    case 'valider':
      return `Confirmez-vous la séance et le versement des ${seance.prixSeance} STK au tuteur ?`
    case 'annuler':
      return seance.statutSeance === 'RESERVEE'
        ? 'Voulez-vous annuler cette réservation ? Vous serez intégralement remboursé.'
        : 'Voulez-vous vraiment annuler cette séance ?'
  }
}

export function isSeanceEnAttente(seance: BackendSeanceTutorat): boolean {
  return (
    seance.statutSeance === 'RESERVEE' || seance.statutSeance === 'TERMINEE'
  )
}

export function actionRequiseTutorat(
  seance: BackendSeanceTutorat,
  matricule: number
): boolean {
  return (
    (seance.statutSeance === 'RESERVEE' && seance.idTuteur === matricule) ||
    (seance.statutSeance === 'TERMINEE' && seance.idEtudiant === matricule)
  )
}
