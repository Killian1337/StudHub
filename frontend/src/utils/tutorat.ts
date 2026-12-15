import { formatDateFr, type BackendSeanceTutorat } from '../api/client'
import type { ConfirmOptions } from '../context/UiFeedbackContext'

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

export function confirmOptionsTutorat(
  seance: BackendSeanceTutorat,
  action: TutoratAction
): ConfirmOptions {
  switch (action) {
    case 'reserver':
      return {
        title: 'Réserver cette séance',
        message:
          `Voulez-vous réserver cette séance pour ${seance.prixSeance} STK ? ` +
          'Le paiement sera versé au tuteur uniquement après votre confirmation.',
        confirmLabel: `Réserver (${seance.prixSeance} STK)`,
      }
    case 'terminer':
      return {
        title: 'Terminer la séance',
        message:
          "Confirmez-vous que cette séance de tutorat est terminée ? L'étudiant sera invité à la valider.",
        confirmLabel: 'Marquer terminée',
      }
    case 'valider':
      return {
        title: 'Valider la séance',
        message: `Confirmez-vous le bon déroulement de la séance et le versement des ${seance.prixSeance} STK au tuteur ?`,
        confirmLabel: 'Valider et payer',
      }
    case 'annuler':
      return {
        title:
          seance.statutSeance === 'RESERVEE'
            ? 'Annuler la réservation'
            : 'Annuler la séance',
        message:
          seance.statutSeance === 'RESERVEE'
            ? 'Voulez-vous annuler cette réservation ? Vous serez intégralement remboursé.'
            : 'Voulez-vous vraiment annuler cette séance de tutorat ?',
        confirmLabel: 'Oui, annuler',
        danger: true,
      }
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

export function formatDateSeanceHumaine(isoDate: string): {
  label: string
  isSoon: boolean
} {
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) {
    return { label: formatDateFr(isoDate), isSoon: false }
  }

  const now = new Date()
  const diffMs = parsed.getTime() - now.getTime()
  const isSoon = diffMs > 0 && diffMs <= 48 * 60 * 60 * 1000

  const timeStr = new Intl.DateTimeFormat('fr-BE', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed)

  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime()
  const startOfTarget = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate()
  ).getTime()
  const diffDays = Math.round(
    (startOfTarget - startOfToday) / (24 * 60 * 60 * 1000)
  )

  if (diffDays === 0) {
    return { label: `Aujourd'hui à ${timeStr}`, isSoon }
  }
  if (diffDays === 1) {
    return { label: `Demain à ${timeStr}`, isSoon }
  }
  if (diffDays > 1 && diffDays <= 6) {
    return { label: `Dans ${diffDays} jours · ${timeStr}`, isSoon }
  }

  return { label: formatDateFr(isoDate), isSoon }
}
