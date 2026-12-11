import { useState } from 'react'
import type { FormEvent } from 'react'
import { apiRequest } from '../api/client'

export type LoggedUser = {
  token: string
  matricule: number
  nom: string
  prenom: string
}

export type AuthMode = 'login' | 'register'

type AuthProps = {
  onBack: () => void
  onSuccess: (user: LoggedUser) => void
  notice?: string
  initialMode?: AuthMode
}

function extraireMatriculeEcam(email: string): number | null {
  const match = /^(\d+)@ecam\.be$/i.exec(email)
  if (!match) return null

  const matricule = Number(match[1])

  if (!Number.isSafeInteger(matricule) || matricule <= 0 || matricule > 2147483647) {
    return null
  }

  return matricule
}

function Auth({
  onBack,
  onSuccess,
  notice,
  initialMode = 'login',
}: AuthProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [prenom, setPrenom] = useState('')
  const [nom, setNom] = useState('')
  const [email, setEmail] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function connecter(adresseEmail: string, password: string) {
    const user = await apiRequest<LoggedUser>('/utilisateurs/connexion', {
      method: 'POST',
      body: {
        email: adresseEmail,
        motDePasse: password,
      },
    })

    onSuccess(user)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setLoading(true)

    try {
      const cleanEmail = email.trim().toLowerCase()

      if (mode === 'login') {
        await connecter(cleanEmail, motDePasse)
        return
      }

      const idMatriculeEcam = extraireMatriculeEcam(cleanEmail)

      if (idMatriculeEcam === null) {
        setMessage(
          'Utilisez votre adresse ECAM au format matricule@ecam.be (ex. 21006@ecam.be).'
        )
        return
      }

      await apiRequest('/utilisateurs/inscription', {
        method: 'POST',
        body: {
          idMatriculeEcam,
          nom: nom.trim(),
          prenom: prenom.trim(),
          motDePasse,
          adresseMailEcam: cleanEmail,
          idPortefeuille: 0,
        },
      })

      await connecter(cleanEmail, motDePasse)
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Impossible de contacter le serveur.'
      )
    } finally {
      setLoading(false)
    }
  }

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode)
    setMessage('')
  }

  const displayedMessage = message || notice || ''

  return (
    <section className="auth-page">
      <div className="auth-card">
        <button
          type="button"
          className="back-button"
          onClick={onBack}
        >
          ← Retour à l'accueil
        </button>

        <h2>
          {mode === 'login' ? 'Connexion' : 'Inscription'}
        </h2>

        <p>
          {mode === 'login'
            ? 'Connectez-vous à votre compte StudHub.'
            : 'Rejoignez la communauté des étudiants de l’ECAM.'}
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
                value={prenom}
                onChange={(event) => setPrenom(event.target.value)}
                required
              />

              <label htmlFor="auth-lastname">Nom</label>
              <input
                id="auth-lastname"
                type="text"
                placeholder="Votre nom"
                autoComplete="family-name"
                value={nom}
                onChange={(event) => setNom(event.target.value)}
                required
              />
            </>
          )}

          <label htmlFor="auth-email">Adresse e-mail</label>
          <input
            id="auth-email"
            type="email"
            placeholder="Ex. 21001@ecam.be"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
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
            value={motDePasse}
            onChange={(event) => setMotDePasse(event.target.value)}
            required
          />

          {displayedMessage && (
            <p className="auth-message" role="alert">
              {displayedMessage}
            </p>
          )}

          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
          >
            {loading
              ? 'Chargement...'
              : mode === 'login'
                ? 'Se connecter'
                : "S'inscrire"}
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
            disabled={loading}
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