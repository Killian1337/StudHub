
import { useState } from 'react'
import type { FormEvent } from 'react'

type AuthProps = {
  onBack: () => void
}

function Auth({ onBack }: AuthProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [message, setMessage] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setMessage(
      "Démonstration uniquement : l'authentification sera disponible après l'intégration du backend."
    )
  }

  function changeMode(nextMode: 'login' | 'register') {
    setMode(nextMode)
    setMessage('')
  }

  return (
    <section className="auth-page">
      <div className="auth-card">
        <button
          type="button"
          className="back-button"
          onClick={onBack}
        >
          ← Retour à la marketplace
        </button>

        <h2>
          {mode === 'login' ? 'Connexion' : 'Inscription'}
        </h2>

        <p>
          {mode === 'login'
            ? 'Connectez-vous à votre compte StudHub.'
            : 'Créez votre compte étudiant StudHub.'}
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === 'register' && (
            <>
              <label htmlFor="auth-firstname">Prénom</label>
              <input
                id="auth-firstname"
                type="text"
                placeholder="Votre prénom"
                autoComplete="given-name"
                required
              />

              <label htmlFor="auth-lastname">Nom</label>
              <input
                id="auth-lastname"
                type="text"
                placeholder="Votre nom"
                autoComplete="family-name"
                required
              />
            </>
          )}

          <label htmlFor="auth-email">Adresse e-mail</label>
          <input
            id="auth-email"
            type="email"
            placeholder="Votre adresse e-mail"
            autoComplete="email"
            required
          />

          <label htmlFor="auth-password">Mot de passe</label>
          <input
            id="auth-password"
            type="password"
            placeholder="Votre mot de passe"
            autoComplete={
              mode === 'login'
                ? 'current-password'
                : 'new-password'
            }
            minLength={8}
            required
          />

          {message && (
            <p className="auth-message" role="status">
              {message}
            </p>
          )}

          <button type="submit" className="auth-submit">
            {mode === 'login' ? 'Se connecter' : "S'inscrire"}
          </button>
        </form>

        <div className="auth-switch">
          <p>
            {mode === 'login'
              ? "Vous n'avez pas de compte ?"
              : 'Vous avez déjà un compte ?'}
          </p>

          <button
            type="button"
            onClick={() =>
              changeMode(mode === 'login' ? 'register' : 'login')
            }
          >
            {mode === 'login' ? "S'inscrire" : 'Se connecter'}
          </button>
        </div>
      </div>
    </section>
  )
}

export default Auth
