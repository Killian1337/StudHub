export const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:8080/api'

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export type BackendOffre = {
  idOffre: number
  titre: string
  description: string | null
  prix: number
  disponible: boolean
  datePublication: string
  idMatriculeEcam: number
  vendeurNomAffiche: string | null
  noteVendeur: number | null
  nbAvisVendeur: number
  categorie: string | null
  etat: string | null
  images: string[]
}

export type BackendUtilisateur = {
  idMatriculeEcam: number
  nom: string
  prenom: string
  adresseMailEcam: string
  idPortefeuille: number
}

export type BackendSoldeResponse = {
  solde: number
}

export type BackendMouvementToken = {
  idMouvement: number
  montant: number
  motif: string
  dateMouvement: string
  statut: string
  idPortefeuilleEmetteur: number | null
  idPortefeuilleDestinataire: number | null
  emetteurNom?: string | null
  destinataireNom?: string | null
  detail?: string | null
  categorie?: string | null
}

export type BackendTransactionMarketplace = {
  idTransaction: number
  dateTransaction: string
  montant: number
  statut: string
  idOffre: number
  idMatriculeEcam: number
  noteDonnee: number | null
  commentaireDonne?: string | null
  valideAcheteur: boolean
  valideVendeur: boolean
  idVendeur: number
  titreOffre: string
  imageOffre: string | null
  acheteurNomAffiche: string
  vendeurNomAffiche: string
}

export type BackendAvisPublic = {
  idTransaction: number
  note: number
  commentaire: string | null
  dateAvis: string
  acheteurNomAffiche: string
  titreOffre: string
}

export type BackendVendeurProfile = {
  idMatriculeEcam: number
  nomAffiche: string
  noteMoyenne: number | null
  nbAvis: number
  nbVentes: number
  offresDisponibles: BackendOffre[]
  avis: BackendAvisPublic[]
}

export type BackendConversation = {
  idConversation: number
  idOffre: number
  idAcheteur: number
  dateCreation: string
}

export type BackendConversationResume = {
  idConversation: number
  idOffre: number
  titreOffre: string
  idVendeur: number
  idAcheteur: number
  dernierMessage: string | null
  nonLus: number
  vendeurNomAffiche: string | null
  acheteurNomAffiche: string | null
  imageOffre: string | null
}

export type BackendMessage = {
  idMessage: number
  idConversation: number
  idExpediteur: number
  contenu: string
  dateEnvoi: string
  lu: boolean
}

export type BackendNotification = {
  idNotification: number
  idDestinataire: number
  type: string
  titre: string
  message: string
  ciblePage: string | null
  lu: boolean
  dateCreation: string
}

export type BackendMatiere = {
  idMatiere: number
  nomMatiere: string
}

export type BackendPostForum = {
  idPoste: number
  titre: string
  descriptionPoste: string
  dateCreation: string
  idMatriculeEcam: number
}

export type BackendReponseForum = {
  idReponse: number
  contenu: string
  dateReponse: string
  estAcceptee: boolean
  idPoste: number
  idMatriculeEcam: number
}

export type BackendSeanceTutorat = {
  idSeance: number
  description: string | null
  prixSeance: number
  statutSeance: string
  dateHeure: string
  dureeSeance: number
  idMatiere: number
  idTuteur: number
  idEtudiant: number | null
  tuteurNomAffiche?: string | null
  etudiantNomAffiche?: string | null
  noteTuteur?: number | null
  nbAvisTuteur?: number
  noteDonnee?: number | null
  commentaireDonne?: string | null
}

export type BackendAvisTutoratPublic = {
  idSeance: number
  note: number
  commentaire: string | null
  dateAvis: string
  etudiantNomAffiche: string
  nomMatiere: string | null
  descriptionSeance: string | null
}

export type BackendTuteurProfile = {
  idMatriculeEcam: number
  nomAffiche: string
  noteMoyenne: number | null
  nbAvis: number
  nbSeancesValidees: number
  seancesDisponibles: BackendSeanceTutorat[]
  avis: BackendAvisTutoratPublic[]
}

export type BackendCours = {
  idCours: number
  titre: string
  description: string | null
  nomOriginal: string
  dateDepot: string
  prix: number
  statutCours: string
  idMatiere: number
  idAuteur: number
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  token?: string
  body?: unknown
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { method = 'GET', token, body } = options
  const headers: Record<string, string> = {}

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'Impossible de contacter le serveur.')
  }

  if (!response.ok) {
    let message = `Erreur serveur (${response.status})`
    try {
      const data = (await response.json()) as {
        erreur?: string
        message?: string
      }
      if (data.erreur) {
        message = data.erreur
      } else if (data.message) {
        message = data.message
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new ApiError(response.status, message)
  }

  const text = await response.text()
  if (!text) {
    return undefined as T
  }

  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    return JSON.parse(text) as T
  }

  try {
    return JSON.parse(text) as T
  } catch {
    return text as unknown as T
  }
}

export async function apiFormData<T>(
  path: string,
  formData: FormData,
  token?: string,
  method: 'POST' | 'PUT' = 'POST'
): Promise<T> {
  const headers: Record<string, string> = {}
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: formData,
    })
  } catch {
    throw new ApiError(0, 'Impossible de contacter le serveur.')
  }

  if (!response.ok) {
    let message = `Erreur serveur (${response.status})`
    try {
      const data = (await response.json()) as {
        erreur?: string
        message?: string
      }
      if (data.erreur) {
        message = data.erreur
      } else if (data.message) {
        message = data.message
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new ApiError(response.status, message)
  }

  const text = await response.text()
  if (!text) {
    return undefined as T
  }

  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    return JSON.parse(text) as T
  }

  try {
    return JSON.parse(text) as T
  } catch {
    return text as unknown as T
  }
}

export async function apiDownloadFile(
  path: string,
  token: string,
  fallbackFilename: string
): Promise<void> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  } catch {
    throw new ApiError(0, 'Impossible de contacter le serveur.')
  }

  if (!response.ok) {
    let message = `Erreur serveur (${response.status})`
    try {
      const data = (await response.json()) as {
        erreur?: string
        message?: string
      }
      if (data.erreur) message = data.erreur
      else if (data.message) message = data.message
    } catch {
      // ignore non-JSON body
    }
    throw new ApiError(response.status, message)
  }

  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fallbackFilename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function resolveOffreImageUrl(imageName: string): string {
  if (
    imageName.startsWith('/') ||
    imageName.startsWith('http://') ||
    imageName.startsWith('https://') ||
    imageName.startsWith('data:image/')
  ) {
    return imageName
  }
  return `${API_BASE_URL}/marketplace/images/${encodeURIComponent(imageName)}`
}

export function getOffreFallback(titre: string): {
  category: string
  image: string
} {
  const lower = titre.toLowerCase()

  if (
    lower.includes('livre') ||
    lower.includes('syllabus') ||
    lower.includes('cahier')
  ) {
    return { category: 'Livres', image: '/products/livres.jpg' }
  }
  if (lower.includes('calculatrice')) {
    return { category: 'Électronique', image: '/products/calculatrice.jpg' }
  }
  if (
    lower.includes('arduino') ||
    lower.includes('souris') ||
    lower.includes('ordinateur') ||
    lower.includes('pc')
  ) {
    return { category: 'Électronique', image: '/products/ordinateur.jpg' }
  }
  if (lower.includes('casque')) {
    return { category: 'Électronique', image: '/products/casque.jpg' }
  }
  if (lower.includes('lampe')) {
    return { category: 'Maison', image: '/products/lampe.jpg' }
  }
  return { category: 'Accessoires', image: '/products/sac.jpg' }
}

export function extraireInitiales(nomAffiche: string): string {
  const parts = nomAffiche.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'EC'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (
    parts[0].charAt(0).toUpperCase() + parts[1].charAt(0).toUpperCase()
  )
}

export function formatDateFr(isoDate: string): string {
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) {
    return isoDate
  }
  return new Intl.DateTimeFormat('fr-BE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed)
}
