import { useEffect, useState } from 'react'
import {
  Coins,
  TrendingDown,
  Clock,
  Info,
  ArrowDownLeft,
  ArrowUpRight,
  History,
} from 'lucide-react'
import {
  ApiError,
  apiRequest,
  formatDateFr,
  type BackendMouvementToken,
  type BackendSoldeResponse,
  type BackendUtilisateur,
} from '../api/client'
import type { LoggedUser } from './Auth'

type WalletProps = {
  currentUser: LoggedUser | null
  onRequireAuth: () => void
  onUnauthorized: () => void
}

const EROSION_RATE_PERCENT = 2

function libelleMotif(motif: string, incoming: boolean): string {
  switch (motif) {
    case 'DOTATION_INITIALE':
      return 'Dotation initiale'
    case 'ACHAT_OFFRE':
      return incoming ? 'Vente marketplace' : 'Achat marketplace'
    case 'COMMISSION':
      return 'Commission plateforme'
    case 'ACHAT_COURS':
      return incoming ? 'Vente de cours' : 'Achat de cours'
    case 'RECOMPENSE_COURS':
      return 'Récompense cours'
    case 'REPONSE_ACCEPTEE':
      return 'Réponse forum acceptée'
    case 'TUTORAT_BLOQUE':
      return 'Séquestre tutorat'
    case 'TUTORAT':
      return incoming ? 'Paiement tutorat reçu' : 'Paiement tutorat'
    case 'TUTORAT_REMBOURSE':
      return 'Remboursement tutorat'
    case 'EROSION':
      return 'Érosion mensuelle'
    default:
      return motif
  }
}

function Wallet({ currentUser, onRequireAuth, onUnauthorized }: WalletProps) {
  const [solde, setSolde] = useState<number | null>(null)
  const [idPortefeuille, setIdPortefeuille] = useState<number | null>(null)
  const [mouvements, setMouvements] = useState<BackendMouvementToken[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!currentUser?.token) {
      setSolde(null)
      setIdPortefeuille(null)
      setMouvements([])
      setError('')
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setError('')

    Promise.all([
      apiRequest<BackendUtilisateur>('/utilisateurs/moi', {
        token: currentUser.token,
      }),
      apiRequest<BackendSoldeResponse>('/tokens/solde', {
        token: currentUser.token,
      }),
      apiRequest<BackendMouvementToken[]>('/tokens/historique', {
        token: currentUser.token,
      }),
    ])
      .then(([user, soldeRes, hist]) => {
        if (cancelled) return
        setIdPortefeuille(user.idPortefeuille)
        setSolde(soldeRes.solde)
        setMouvements(hist)
      })
      .catch((err) => {
        if (cancelled) return
        if (err instanceof ApiError && err.status === 401) {
          onUnauthorized()
          return
        }
        setError(
          err instanceof Error
            ? err.message
            : 'Impossible de charger votre portefeuille.'
        )
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [currentUser?.token, onUnauthorized])

  if (!currentUser) {
    return (
      <section className="wallet-page">
        <h2>Mon portefeuille</h2>
        <div className="auth-required-card">
          <p>Connectez-vous pour consulter votre solde et vos transactions.</p>
          <button
            type="button"
            className="submit-button"
            onClick={onRequireAuth}
          >
            Se connecter
          </button>
        </div>
      </section>
    )
  }

  const displayedBalance = solde ?? 0
  const estimatedLoss = Math.floor(
    (displayedBalance * EROSION_RATE_PERCENT) / 100
  )

  return (
    <section className="wallet-page">
      <h2>Mon portefeuille</h2>
      <p>Gérez vos tokens et consultez vos transactions StudHub.</p>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="no-results">Chargement du portefeuille...</p>
      ) : (
        <>
          <div className="wallet-balance">
            <Coins size={40} />
            <p>Solde disponible</p>
            <h3>{displayedBalance} tokens</h3>
          </div>

          <div className="erosion-card">
            <div className="erosion-heading">
              <TrendingDown size={26} />
              <h3>Érosion des tokens</h3>
            </div>

            <small>Calcul basé sur votre solde actuel</small>

            <div className="erosion-stats">
              <div className="erosion-stat">
                <TrendingDown size={24} />
                <span>Taux d'érosion</span>
                <strong>{EROSION_RATE_PERCENT} %</strong>
              </div>

              <div className="erosion-stat">
                <Clock size={24} />
                <span>Fréquence</span>
                <strong>Mensuelle</strong>
              </div>

              <div className="erosion-stat">
                <Coins size={24} />
                <span>Perte estimée</span>
                <strong>-{estimatedLoss} tokens</strong>
              </div>
            </div>

            <div className="erosion-warning">
              <Info size={24} />
              <p>
                L'érosion prélève chaque mois {EROSION_RATE_PERCENT} % de votre
                solde afin d'encourager la circulation des tokens au sein de la
                communauté StudHub.
              </p>
            </div>
          </div>

          <h3 className="transactions-heading">
            <History size={24} />
            Historique des transactions
          </h3>

          {mouvements.length === 0 ? (
            <p className="no-results">Aucune transaction enregistrée.</p>
          ) : (
            <div className="transactions-list">
              {mouvements.map((mouvement) => {
                const incoming =
                  idPortefeuille !== null &&
                  mouvement.idPortefeuilleDestinataire === idPortefeuille
                const signedAmount = incoming
                  ? mouvement.montant
                  : -mouvement.montant

                return (
                  <div
                    className="transaction-item"
                    key={mouvement.idMouvement}
                  >
                    <div className="transaction-left">
                      <div
                        className={`transaction-icon ${
                          incoming ? 'incoming' : 'outgoing'
                        }`}
                      >
                        {incoming ? (
                          <ArrowDownLeft size={24} />
                        ) : (
                          <ArrowUpRight size={24} />
                        )}
                      </div>

                      <div>
                        <strong>
                          {libelleMotif(mouvement.motif, incoming)}
                        </strong>
                        <p>{formatDateFr(mouvement.dateMouvement)}</p>
                      </div>
                    </div>

                    <span
                      className={
                        incoming
                          ? 'transaction-positive'
                          : 'transaction-negative'
                      }
                    >
                      {signedAmount > 0 ? '+' : ''}
                      {signedAmount} tokens
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}
    </section>
  )
}

export default Wallet