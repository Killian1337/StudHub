
import {
  initialBalance,
  transactions,
} from '../data/wallet'

function Wallet() {
  return (
    <section className="wallet-page">
      <h2>Mon portefeuille</h2>
      <p>Consultez votre solde et vos transactions StudHub.</p>

      <div className="wallet-balance">
        <p>Solde disponible</p>
        <h3>{initialBalance} tokens</h3>
      </div>

      <h3>Historique des transactions</h3>

      <div className="transactions-list">
        {transactions.map((transaction) => (
          <div
            className="transaction-item"
            key={transaction.id}
          >
            <div>
              <strong>{transaction.title}</strong>
              <p>{transaction.date}</p>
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
