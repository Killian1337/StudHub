import { useState } from 'react'
import type { FormEvent } from 'react'
import { Eye, EyeOff, ArrowLeft, GraduationCap, ShieldCheck } from 'lucide-react'

export type LoggedUser = {
  idMatriculeEcam: number
  nom: string
  prenom: string
  adresseMailEcam: string
  idPortefeuille: number
  solde: number
}

type AuthProps = {
  onBack: () => void
  onSuccess: (user: LoggedUser) => void
}

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api'

function Auth({ onBack, onSuccess }: AuthProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')

    const form = event.currentTarget
    const data = new FormData(form)
    const email = String(data.get('email') ?? '').trim().toLowerCase()
    const password = String(data.get('password') ?? '')
    const confirmPassword = String(data.get('confirmPassword') ?? '')

    if (mode === 'register') {
      if (password !== confirmPassword) {
        setMessage('Les deux mots de passe ne correspondent pas.')
        return
      }
      if (!/^\d+@ecam\.be$/i.test(email)) {
        setMessage('Utilisez votre adresse ECAM au format matricule@ecam.be (ex: 21099@ecam.be).')
        return
      }
    }

    setLoading(true)
    try {
      const endpoint =
        mode === 'login'
          ? `${API_BASE_URL}/utilisateurs/connexion`
          : `${API_BASE_URL}/utilisateurs/inscription`

      const payload =
        mode === 'login'
          ? { adresseMailEcam: email, motDePasse: password }
          : {
              prenom: String(data.get('firstname') ?? '').trim(),
              nom: String(data.get('lastname') ?? '').trim(),
              adresseMailEcam: email,
              motDePasse: password,
            }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        if (response.status === 401) {
          setMessage('Email ou mot de passe incorrect.')
        } else if (response.status === 409) {
          setMessage('Un compte existe déjà pour cette adresse e-mail ECAM.')
        } else if (response.status === 400) {
          setMessage('Adresse e-mail ECAM invalide (format matricule@ecam.be requis).')
        } else {
          setMessage('Erreur lors de la communication avec le serveur.')
        }
        return
      }

      const user: LoggedUser = await response.json()
      onSuccess(user)
    } catch {
      setMessage('Impossible de joindre le serveur backend (port 8080).')
    } finally {
      setLoading(false)
    }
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
              : 'Créez votre compte ECAM et recevez votre dotation de départ.'}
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
            <label htmlFor="auth-email">Adresse e-mail ECAM</label>
            <input
              id="auth-email"
              name="email"
              type="email"
              placeholder="21001@ecam.be"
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
                onClick={() => setMessage('Contactez un administrateur StudHub pour réinitialiser votre mot de passe.')}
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

          <button type="submit" className="auth-submit" disabled={loading}>
            {loading
              ? 'Chargement...'
              : mode === 'login'
                ? 'Se connecter'
                : 'Créer mon compte'}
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