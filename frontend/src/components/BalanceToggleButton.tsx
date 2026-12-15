import { Eye, EyeOff } from 'lucide-react'

type BalanceToggleButtonProps = {
  hidden: boolean
  isLoggedIn: boolean
  onToggle: () => void
  className?: string
}

function BalanceToggleButton({
  hidden,
  isLoggedIn,
  onToggle,
  className = '',
}: BalanceToggleButtonProps) {
  const tooltip = isLoggedIn
    ? hidden
      ? 'Afficher le solde'
      : 'Masquer le solde'
    : hidden
      ? 'Solde masqué à la connexion — cliquer pour afficher'
      : 'Masquer le solde dès la connexion'

  return (
    <button
      type="button"
      className={`balance-toggle-btn ${hidden ? 'is-hidden' : ''} ${className}`.trim()}
      aria-label={tooltip}
      aria-pressed={hidden}
      data-tooltip={tooltip}
      onClick={onToggle}
    >
      {hidden ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  )
}

export default BalanceToggleButton
