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
  initialBalance,
  transactions,
  erosion,
} from '../data/wallet'

function Wallet() {
  return (
    <section className="wallet-page">
      <h2>Mon portefeuille</h2>
      <p>Gérez vos tokens et consultez vos transactions StudHub.</p>

      <div className="wallet-balance">
        <Coins size={40} />
        <p>Solde disponible</p>
        <h3>{initialBalance} tokens</h3>
      </div>

      <div className="erosion-card">
        <div className="erosion-heading">
          <TrendingDown size={26} />
          <h3>Érosion des tokens</h3>
        </div>

        <small>Données de simulation</small>

        <div className="erosion-stats">
          <div className="erosion-stat">
            <TrendingDown size={24} />
            <span>Taux d'érosion</span>
            <strong>{erosion.rate} %</strong>
          </div>

          <div className="erosion-stat">
            <Clock size={24} />
            <span>Prochaine érosion</span>
            <strong>{erosion.daysRemaining} jours</strong>
          </div>

          <div className="erosion-stat">
            <Coins size={24} />
            <span>Perte estimée</span>
            <strong>-{erosion.estimatedLoss} tokens</strong>
          </div>
        </div>

        <div className="erosion-warning">
          <Info size={24} />
          <p>
            L'érosion réduit progressivement votre solde de tokens
            afin d'encourager leur circulation au sein de la
            communauté StudHub.
          </p>
        </div>
      </div>

      <h3 className="transactions-heading">
        <History size={24} />
        Historique des transactions
      </h3>

      <div className="transactions-list">
        {transactions.map((transaction) => (
          <div
            className="transaction-item"
            key={transaction.id}
          >
            <div className="transaction-left">
              <div className={`transaction-icon ${
                transaction.amount >= 0 ? 'incoming' : 'outgoing'
              }`}>
                {transaction.amount >= 0 ? (
                  <ArrowDownLeft size={24} />
                ) : (
                  <ArrowUpRight size={24} />
                )}
              </div>

              <div>
                <strong>{transaction.title}</strong>
                <p>{transaction.date}</p>
              </div>
            </div>

            <span
              className={
                transaction.amount >= 0
                  ? 'transaction-positive'
                  : 'transaction-negative'
              }
            >
              {transaction.amount > 0 ? '+' : ''}
              {transaction.amount} tokens
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}

export default Wallet