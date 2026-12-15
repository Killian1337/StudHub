
import { useEffect, useState } from 'react'
import {
  Coins,
  TrendingDown,
  Clock,
  Info,
  ArrowDownLeft,
  ArrowUpRight,
  History,
  Search,
  RefreshCw,
  Wallet as WalletIcon,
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
import BalanceToggleButton from './BalanceToggleButton'

type WalletProps = {
  currentUser: LoggedUser | null
  balanceHidden: boolean
  onToggleBalanceHidden: () => void
  onRequireAuth: () => void
  onUnauthorized: () => void
}

const EROSION_RATE_PERCENT = 2

function libelleMotif(motif: string, incoming: boolean): string {
  switch (motif) {
    case 'DOTATION_INITIALE':
      return 'Bonus de bienvenue'
    case 'ACHAT_OFFRE':
      return incoming ? 'Vente marketplace' : 'Achat marketplace'
    case 'MARKETPLACE_BLOQUE':
      return 'Achat marketplace (réservé)'
    case 'MARKETPLACE':
      return incoming ? 'Vente marketplace reçue' : 'Achat marketplace'
    case 'MARKETPLACE_REMBOURSE':
      return 'Remboursement achat'
    case 'COMMISSION':
      return 'Taxe de transaction (5 %)'
    case 'ACHAT_COURS':
      return incoming ? 'Vente de cours' : 'Achat de cours'
    case 'RECOMPENSE_COURS':
      return 'Récompense cours'
    case 'REPONSE_ACCEPTEE':
      return 'Réponse forum acceptée'
    case 'TUTORAT_BLOQUE':
      return 'Réservation de tutorat'
    case 'TUTORAT':
      return incoming ? 'Séance de tutorat payée' : 'Paiement tutorat'
    case 'TUTORAT_REMBOURSE':
      return 'Remboursement tutorat'
    case 'EROSION':
      return 'Érosion mensuelle (2 %)'
    default:
      return motif
  }
}

function libelleStatutMouvement(statut: string): string {
  switch (statut) {
    case 'VALIDE':
      return 'Effectué'
    case 'EN_ATTENTE':
      return 'En attente'
    case 'ANNULE':
    case 'ANNULEE':
      return 'Annulé'
    default:
      return statut
  }
}

function estPortefeuilleInterne(nom?: string | null): boolean {
  if (!nom) return true
  const lower = nom.toLowerCase()
  return (
    lower === 'studhub' ||
    lower.includes('banque') ||
    lower.includes('séquestre') ||
    lower.includes('sequestre')
  )
}

function Wallet({
  currentUser,
  balanceHidden,
  onToggleBalanceHidden,
  onRequireAuth,
  onUnauthorized,
}: WalletProps) {
  const [solde, setSolde] = useState<number | null>(null)
  const [idPortefeuille, setIdPortefeuille] = useState<number | null>(null)
  const [mouvements, setMouvements] = useState<BackendMouvementToken[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('recent')
  const [motifFilter, setMotifFilter] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    setSolde(null)
    setIdPortefeuille(null)
    setMouvements([])
    setError('')

    if (!currentUser?.token) {
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)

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
  }, [currentUser?.token, onUnauthorized, refreshKey])

  useEffect(() => {
    setSearch('')
    setFilter('all')
    setSort('recent')
    setMotifFilter('')
  }, [currentUser?.matricule])

  if (!currentUser) {
    return (
      <section className="wallet-page">
        <h2>Mon portefeuille</h2>

        <div className="auth-required-card">
          <p>
            Connectez-vous pour consulter votre solde
            et vos transactions.
          </p>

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

  const estimatedLoss =
    solde === null
      ? null
      : Math.floor((solde * EROSION_RATE_PERCENT) / 100)

  const transactions = mouvements.map((mouvement) => {
    const incoming =
      idPortefeuille !== null &&
      mouvement.idPortefeuilleDestinataire === idPortefeuille

    return {
      ...mouvement,
      incoming,
      signedAmount: incoming
        ? mouvement.montant
        : -mouvement.montant,
      label: libelleMotif(mouvement.motif, incoming),
    }
  })

  const totalReceived = transactions
    .filter((t) => t.incoming)
    .reduce((total, t) => total + t.montant, 0)

  const totalSpent = transactions
    .filter((t) => !t.incoming)
    .reduce((total, t) => total + t.montant, 0)

  const motifs = [...new Set(mouvements.map((m) => m.motif))]

  const filteredTransactions = transactions
    .filter((t) => {
      const query = search.trim().toLowerCase()

      const matchesSearch =
        t.label.toLowerCase().includes(query) ||
        (t.detail ?? '').toLowerCase().includes(query) ||
        (t.emetteurNom ?? '').toLowerCase().includes(query) ||
        (t.destinataireNom ?? '').toLowerCase().includes(query) ||
        (t.categorie ?? '').toLowerCase().includes(query) ||
        `#${t.idMouvement}`.includes(query) ||
        formatDateFr(t.dateMouvement).includes(query) ||
        String(t.montant).includes(query)

      const matchesFilter =
        filter === 'all' ||
        (filter === 'incoming' && t.incoming) ||
        (filter === 'outgoing' && !t.incoming)

      const matchesMotif =
        !motifFilter || t.motif === motifFilter

      return matchesSearch && matchesFilter && matchesMotif
    })
    .sort((a, b) => {
      if (sort === 'amount-desc') {
        return b.montant - a.montant
      }

      if (sort === 'amount-asc') {
        return a.montant - b.montant
      }

      const dateA = new Date(a.dateMouvement).getTime()
      const dateB = new Date(b.dateMouvement).getTime()

      return sort === 'recent'
        ? dateB - dateA
        : dateA - dateB
    })

  return (
    <section className="wallet-page">
      <div className="module-header">
        <div>
          <h2>Mon portefeuille</h2>

          <p>
            Gérez vos STK et consultez vos transactions StudHub.
          </p>
        </div>

        <button
          type="button"
          className="secondary-action-btn"
          disabled={loading}
          onClick={() => setRefreshKey((prev) => prev + 1)}
        >
          <RefreshCw size={17} />
          {loading ? 'Actualisation...' : 'Actualiser'}
        </button>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="no-results">
          Chargement du portefeuille...
        </p>
      ) : error ? (
        <div className="auth-required-card">
          <p>Votre portefeuille est temporairement indisponible.</p>

          <button
            type="button"
            className="submit-button"
            onClick={() => setRefreshKey((prev) => prev + 1)}
          >
            Réessayer
          </button>
        </div>
      ) : (
        <>
          <div className="wallet-balance">
            <div className="wallet-balance-top">
              <WalletIcon size={40} />
              <BalanceToggleButton
                hidden={balanceHidden}
                isLoggedIn={true}
                onToggle={onToggleBalanceHidden}
                className="wallet-card-toggle"
              />
            </div>

            <p>Solde disponible</p>

            <h3>
              {balanceHidden ? '•••• STK' : `${solde ?? '—'} STK`}
            </h3>

            <span className="wallet-balance-caption">
              STK utilisables sur StudHub
            </span>
          </div>

          <div className="wallet-overview">
            <div className="wallet-overview-card">
              <div className="wallet-overview-icon received">
                <ArrowDownLeft size={25} />
              </div>

              <span>Entrées de STK</span>

              <strong className="wallet-received">
                {balanceHidden ? '•••• STK' : `+${totalReceived} STK`}
              </strong>
            </div>

            <div className="wallet-overview-card">
              <div className="wallet-overview-icon spent">
                <ArrowUpRight size={25} />
              </div>

              <span>Sorties de STK</span>

              <strong className="wallet-spent">
                {balanceHidden ? '•••• STK' : `-${totalSpent} STK`}
              </strong>
            </div>

            <div className="wallet-overview-card">
              <div className="wallet-overview-icon neutral">
                <History size={25} />
              </div>

              <span>Transactions</span>

              <strong>{mouvements.length}</strong>
            </div>
          </div>

          <p className="wallet-history-caption">
            Statistiques calculées sur l'historique disponible.
          </p>

          <div className="erosion-card">
            <div className="erosion-heading">
              <TrendingDown size={26} />
              <h3>Érosion des STK</h3>
            </div>

            <small>
              Estimation basée sur votre solde actuel
            </small>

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

                <strong>
                  {balanceHidden
                    ? '•••• STK'
                    : estimatedLoss === null
                      ? '—'
                      : `${estimatedLoss} STK`}
                </strong>
              </div>
            </div>

            <div className="wallet-projection">
              <span>Solde estimé après érosion</span>

              <strong>
                {balanceHidden
                  ? '•••• STK'
                  : solde === null || estimatedLoss === null
                    ? '—'
                    : `${solde - estimatedLoss} STK`}
              </strong>
            </div>

            <div className="erosion-warning">
              <Info size={24} />

              <p>
                L'érosion prélève chaque mois
                {' '}{EROSION_RATE_PERCENT} % de votre solde
                afin d'encourager la circulation des STK
                au sein de la communauté StudHub.
                Cette estimation suppose que votre solde
                reste inchangé.
              </p>
            </div>
          </div>

          <h3 className="transactions-heading">
            <History size={24} />
            Historique des transactions
          </h3>

          <div className="forum-filters">
            <div className="search-bar">
              <Search size={22} />

              <input
                type="search"
                aria-label="Rechercher une transaction"
                placeholder="Rechercher par article, étudiant, motif, #id..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <div className="category-buttons">
              {[
                ['all', 'Toutes'],
                ['incoming', 'Entrées'],
                ['outgoing', 'Sorties'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`category-button ${
                    filter === value ? 'selected' : ''
                  }`}
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="module-toolbar">
              <select
                className="module-select"
                aria-label="Filtrer par motif"
                value={motifFilter}
                onChange={(event) =>
                  setMotifFilter(event.target.value)
                }
              >
                <option value="">Tous les motifs</option>

                {motifs.map((motif) => (
                  <option key={motif} value={motif}>
                    {motif === 'ACHAT_OFFRE'
                      ? 'Marketplace'
                      : motif === 'ACHAT_COURS'
                        ? 'Achat / Vente de cours'
                        : motif === 'TUTORAT'
                          ? 'Paiement tutorat'
                          : libelleMotif(motif, true)}
                  </option>
                ))}
              </select>

              <select
                className="module-select"
                aria-label="Trier les transactions"
                value={sort}
                onChange={(event) => setSort(event.target.value)}
              >
                <option value="recent">Plus récentes</option>
                <option value="oldest">Plus anciennes</option>
                <option value="amount-desc">Montant décroissant</option>
                <option value="amount-asc">Montant croissant</option>
              </select>
            </div>

            <p className="results-count">
              {filteredTransactions.length} transaction
              {filteredTransactions.length > 1 ? 's' : ''}
            </p>
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="wallet-empty">
              <History size={36} />

              <h3>Aucune transaction trouvée</h3>

              <p>
                {mouvements.length === 0
                  ? "Vous n'avez pas encore de transaction."
                  : 'Essayez de modifier vos critères de recherche.'}
              </p>

              {mouvements.length > 0 && (
                <button
                  type="button"
                  className="secondary-action-btn"
                  onClick={() => {
                    setSearch('')
                    setFilter('all')
                    setMotifFilter('')
                  }}
                >
                  Réinitialiser les filtres
                </button>
              )}
            </div>
          ) : (
            <div className="transactions-list">
              {filteredTransactions.map((mouvement) => (
                <div
                  className="transaction-item"
                  key={mouvement.idMouvement}
                >
                  <div className="transaction-left">
                    <div
                      className={`transaction-icon ${
                        mouvement.incoming
                          ? 'incoming'
                          : 'outgoing'
                      }`}
                    >
                      {mouvement.incoming ? (
                        <ArrowDownLeft size={24} />
                      ) : (
                        <ArrowUpRight size={24} />
                      )}
                    </div>

                    <div className="transaction-details-body">
                      <div className="transaction-title-row">
                        <strong>{mouvement.label}</strong>
                        {mouvement.categorie && (
                          <span className="status-pill status-info">
                            {mouvement.categorie}
                          </span>
                        )}
                        <span className="transaction-ref">
                          #{mouvement.idMouvement}
                        </span>
                      </div>

                      {mouvement.detail && (
                        <p className="transaction-context">{mouvement.detail}</p>
                      )}

                      <p className="transaction-ledger-flow">
                        {mouvement.emetteurNom &&
                        mouvement.destinataireNom &&
                        !estPortefeuilleInterne(mouvement.emetteurNom) &&
                        !estPortefeuilleInterne(mouvement.destinataireNom)
                          ? `${mouvement.emetteurNom} → ${mouvement.destinataireNom} · `
                          : ''}
                        {formatDateFr(mouvement.dateMouvement)} ·{' '}
                        {libelleStatutMouvement(mouvement.statut)}
                      </p>
                    </div>
                  </div>

                  <span
                    className={
                      mouvement.incoming
                        ? 'transaction-positive'
                        : 'transaction-negative'
                    }
                  >
                    {mouvement.signedAmount > 0 ? '+' : ''}
                    {mouvement.signedAmount} STK
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  )
}

export default Wallet
