import { useState } from 'react'
import type { FormEvent } from 'react'
import { Eye, EyeOff, ArrowLeft, GraduationCap, ShieldCheck } from 'lucide-react'

type AuthProps = {
  onBack: () => void
}

function Auth({ onBack }: AuthProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [message, setMessage] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const form = event.currentTarget
    const data = new FormData(form)
    const password = String(data.get('password') ?? '')
    const confirmPassword = String(data.get('confirmPassword') ?? '')

    if (mode === 'register' && password !== confirmPassword) {
      setMessage('Les deux mots de passe ne correspondent pas.')
      return
    }

    setMessage(
      "Démonstration uniquement : l'authentification sera disponible après l'intégration du backend."
    )
  }

  function changeMode(nextMode: 'login' | 'register') {
    setMode(nextMode)
    setMessage('')
    setShowPassword(false)
    setShowConfirmPassword(false)
  }

  return (
    <section className="auth-page">
      <div className="auth-card">
        <button type="button" className="auth-back-button" onClick={onBack}>
          <ArrowLeft size={17} />
          Retour à la marketplace
        </button>

        <div className="auth-brand">
          <div className="auth-brand-icon">
            <GraduationCap size={27} />
          </div>
          <span>Stud<span>Hub</span></span>
        </div>

        <div className="auth-heading">
          <span className="auth-eyebrow">
            {mode === 'login' ? 'RAVI DE VOUS REVOIR' : 'REJOIGNEZ LA COMMUNAUTÉ'}
          </span>

          <h2>{mode === 'login' ? 'Bon retour !' : 'Créer un compte'}</h2>

          <p>
            {mode === 'login'
              ? 'Connectez-vous pour retrouver votre espace étudiant.'
              : 'Créez votre compte et découvrez la marketplace étudiante.'}
          </p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="auth-name-fields">
              <div className="auth-field">
                <label htmlFor="auth-firstname">Prénom</label>
                <input
                  id="auth-firstname"
                  name="firstname"
                  type="text"
                  placeholder="Votre prénom"
                  autoComplete="given-name"
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="auth-lastname">Nom</label>
                <input
                  id="auth-lastname"
                  name="lastname"
                  type="text"
                  placeholder="Votre nom"
                  autoComplete="family-name"
                  required
                />
              </div>
            </div>
          )}

          <div className="auth-field">
            <label htmlFor="auth-email">Adresse e-mail</label>
            <input
              id="auth-email"
              name="email"
              type="email"
              placeholder="exemple@email.com"
              autoComplete="email"
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="auth-password">Mot de passe</label>
            <div className="auth-password-wrapper">
              <input
                id="auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="8 caractères minimum"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                minLength={8}
                required
              />
              <button
                type="button"
                className="auth-password-toggle"
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </div>

          {mode === 'login' && (
            <div className="auth-forgot">
              <button
                type="button"
                onClick={() => setMessage("La récupération du mot de passe sera disponible après l'intégration du backend.")}
              >
                Mot de passe oublié ?
              </button>
            </div>
          )}

          {mode === 'register' && (
            <div className="auth-field">
              <label htmlFor="auth-confirm-password">Confirmer le mot de passe</label>
              <div className="auth-password-wrapper">
                <input
                  id="auth-confirm-password"
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="Répétez votre mot de passe"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  aria-label={showConfirmPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  {showConfirmPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>
          )}

          {message && (
            <p className="auth-message" role="status">
              {message}
            </p>
          )}

          <button type="submit" className="auth-submit">
            {mode === 'login' ? 'Se connecter' : 'Créer mon compte'}
          </button>
        </form>

        <div className="auth-security">
          <ShieldCheck size={17} />
          <span>Votre espace étudiant, en toute simplicité.</span>
        </div>

        <div className="auth-switch">
          <p>
            {mode === 'login'
              ? "Vous n'avez pas encore de compte ?"
              : 'Vous avez déjà un compte ?'}
          </p>

          <button
            type="button"
            onClick={() => changeMode(mode === 'login' ? 'register' : 'login')}
          >
            {mode === 'login' ? "S'inscrire" : 'Se connecter'}
          </button>
        </div>
      </div>
    </section>
  )
}

export default Auth