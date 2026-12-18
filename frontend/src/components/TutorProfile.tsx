import { useCallback, useEffect, useState } from 'react'
import {
  ArrowLeft,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  GraduationCap,
  ShieldCheck,
  Star,
  User,
} from 'lucide-react'
import {
  ApiError,
  apiRequest,
  extraireInitiales,
  formatDateFr,
  type BackendMatiere,
  type BackendSeanceTutorat,
  type BackendTuteurProfile,
} from '../api/client'
import {
  confirmOptionsTutorat,
  formatDateSeanceHumaine,
} from '../utils/tutorat'
import { useUiFeedback } from '../context/UiFeedbackContext'
import type { LoggedUser } from './Auth'

type TutorProfileProps = {
  tutorMatricule: number
  currentUser: LoggedUser | null
  userBalance: number | null
  balanceHidden: boolean
  backLabel: string
  onBack: () => void
  onOpenMyProfile: () => void
  onBalanceChanged: () => void
  onRequireAuth: () => void
  onUnauthorized: () => void
}

function TutorProfile({
  tutorMatricule,
  currentUser,
  userBalance,
  balanceHidden,
  backLabel,
  onBack,
  onOpenMyProfile,
  onBalanceChanged,
  onRequireAuth,
  onUnauthorized,
}: TutorProfileProps) {
  const { confirm, showToast } = useUiFeedback()
  const [profile, setProfile] = useState<BackendTuteurProfile | null>(null)
  const [matieres, setMatieres] = useState<BackendMatiere[]>([])
  const [loading, setLoading] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  const chargerProfil = useCallback(async () => {
    if (!currentUser?.token) {
      setProfile(null)
      setMatieres([])
      setError('')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')
    try {
      const [data, mats] = await Promise.all([
        apiRequest<BackendTuteurProfile>(
          `/tutorat/tuteurs/${tutorMatricule}`,
          { token: currentUser.token }
        ),
        apiRequest<BackendMatiere[]>('/matieres', {
          token: currentUser.token,
        }),
      ])
      setProfile(data)
      setMatieres(mats)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger le profil du tuteur.'
      )
    } finally {
      setLoading(false)
    }
  }, [tutorMatricule, currentUser?.token, onUnauthorized])

  useEffect(() => {
    setStatusMessage('')
    chargerProfil()
  }, [chargerProfil])

  async function handleReserve(seance: BackendSeanceTutorat) {
    if (!currentUser?.token || busyId !== null) return
    const ok = await confirm(confirmOptionsTutorat(seance, 'reserver'))
    if (!ok) return

    setError('')
    setStatusMessage('')
    setBusyId(seance.idSeance)
    try {
      const msg = await apiRequest<string>(
        `/tutorat/seances/${seance.idSeance}/reserver`,
        {
          method: 'POST',
          token: currentUser.token,
        }
      )
      const finalMsg =
        typeof msg === 'string' && msg
          ? msg
          : 'Séance réservée ! Retrouvez-la dans Mon profil.'
      setStatusMessage(finalMsg)
      showToast(finalMsg, 'success')
      onBalanceChanged()
      await chargerProfil()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized()
        return
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de réserver cette séance.'
      )
    } finally {
      setBusyId(null)
    }
  }

  if (!currentUser) {
    return (
      <section className="seller-profile-page">
        <button type="button" className="back-button" onClick={onBack}>
          <ArrowLeft size={20} />
          {backLabel}
        </button>

        <h2>Profil tuteur</h2>
        <div className="auth-required-card">
          <p>
            Connectez-vous pour consulter le profil d'un tuteur, ses séances
            proposées et ses avis.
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

  const isOwnProfile = currentUser.matricule === tutorMatricule
  const nomMatiere = (id: number) =>
    matieres.find((m) => m.idMatiere === id)?.nomMatiere ?? `Matière #${id}`

  return (
    <section className="seller-profile-page">
      <button type="button" className="back-button" onClick={onBack}>
        <ArrowLeft size={20} />
        {backLabel}
      </button>

      {statusMessage && (
        <p className="status-banner" role="status">
          {statusMessage}
        </p>
      )}

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="no-results">Chargement du profil tuteur...</p>
      ) : !profile ? (
        <p className="no-results">Profil tuteur introuvable.</p>
      ) : (
        <>
          <div className="seller-profile-hero">
            <div className="seller-profile-top">
              <div className="profile-avatar seller-avatar">
                {extraireInitiales(profile.nomAffiche)}
              </div>

              <div className="seller-profile-heading">
                <div className="seller-name-row">
                  <h2>{profile.nomAffiche}</h2>
                  {isOwnProfile && (
                    <span className="status-pill status-info">C'est vous</span>
                  )}
                </div>
                <p>Étudiant ECAM · Tuteur StudHub</p>

                <div className="seller-hero-rating">
                  <Star
                    size={18}
                    className={
                      profile.noteMoyenne !== null && profile.nbAvis > 0
                        ? 'star-filled'
                        : 'star-empty'
                    }
                  />
                  {profile.noteMoyenne !== null && profile.nbAvis > 0 ? (
                    <span>
                      <strong>{profile.noteMoyenne.toFixed(1)} / 5</strong> ·{' '}
                      {profile.nbAvis} avis vérifié
                      {profile.nbAvis > 1 ? 's' : ''}
                    </span>
                  ) : (
                    <span>Nouveau tuteur · Aucun avis pour le moment</span>
                  )}
                </div>
              </div>

              {isOwnProfile && (
                <button
                  type="button"
                  className="secondary-action-btn"
                  onClick={onOpenMyProfile}
                >
                  <User size={16} />
                  Gérer mes séances
                </button>
              )}
            </div>

            <div className="seller-stats-grid">
              <div className="seller-stat-box">
                <GraduationCap size={20} />
                <div>
                  <strong>{profile.seancesDisponibles.length}</strong>
                  <span>
                    Séance{profile.seancesDisponibles.length > 1 ? 's' : ''}{' '}
                    disponible{profile.seancesDisponibles.length > 1 ? 's' : ''}
                  </span>
                </div>
              </div>

              <div className="seller-stat-box">
                <CheckCircle2 size={20} />
                <div>
                  <strong>{profile.nbSeancesValidees}</strong>
                  <span>
                    Séance{profile.nbSeancesValidees > 1 ? 's' : ''} donnée
                    {profile.nbSeancesValidees > 1 ? 's' : ''}
                  </span>
                </div>
              </div>

              <div className="seller-stat-box">
                <Award size={20} />
                <div>
                  <strong>
                    {profile.noteMoyenne !== null
                      ? `${profile.noteMoyenne.toFixed(1)} / 5`
                      : '—'}
                  </strong>
                  <span>
                    {profile.nbAvis} avis reçu{profile.nbAvis > 1 ? 's' : ''}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="seller-section">
            <h3 className="transactions-heading">
              <GraduationCap size={22} />
              Séances proposées par {profile.nomAffiche} (
              {profile.seancesDisponibles.length})
            </h3>

            {profile.seancesDisponibles.length === 0 ? (
              <p className="no-results">
                Ce tuteur n'a aucune séance disponible en ce moment.
              </p>
            ) : (
              <div className="module-list tutorat-grid">
                {profile.seancesDisponibles.map((seance) => {
                  const { label: dateLabel, isSoon } = formatDateSeanceHumaine(
                    seance.dateHeure
                  )
                  const insufficientBalance =
                    !isOwnProfile &&
                    userBalance !== null &&
                    userBalance < seance.prixSeance
                  const missingStk =
                    insufficientBalance && userBalance !== null
                      ? seance.prixSeance - userBalance
                      : 0

                  return (
                    <article
                      className="module-card tutorat-card"
                      key={seance.idSeance}
                    >
                      <div className="module-card-meta">
                        <span className="status-pill status-info">
                          {nomMatiere(seance.idMatiere)}
                        </span>
                        <span className="status-pill status-open">
                          Disponible
                        </span>
                        {isSoon && (
                          <span className="status-pill status-soon">
                            Bientôt
                          </span>
                        )}
                      </div>

                      <div className="tutorat-title">
                        <div className="tutorat-card-icon">
                          <GraduationCap size={28} />
                        </div>
                        <div>
                          <h3>{seance.description || 'Séance de tutorat'}</h3>
                        </div>
                      </div>

                      <div className="tutorat-facts">
                        <div>
                          <Calendar size={18} />
                          <span>Date et heure</span>
                          <strong>{dateLabel}</strong>
                        </div>
                        <div>
                          <Clock size={18} />
                          <span>Durée</span>
                          <strong>{seance.dureeSeance} min</strong>
                        </div>
                        <div>
                          <Coins size={18} />
                          <span>Prix</span>
                          <strong className="tutorat-price">
                            {seance.prixSeance} STK
                          </strong>
                        </div>
                      </div>

                      {!isOwnProfile && (
                        <div className="module-actions">
                          <button
                            type="button"
                            className="submit-button inline-action-btn"
                            disabled={busyId !== null || insufficientBalance}
                            onClick={() => handleReserve(seance)}
                          >
                            <ShieldCheck size={16} />
                            {insufficientBalance
                              ? balanceHidden
                                ? 'Solde insuffisant'
                                : `Solde insuffisant (manque ${missingStk} STK)`
                              : busyId === seance.idSeance
                                ? 'Réservation...'
                                : `Réserver (${seance.prixSeance} STK)`}
                          </button>
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </div>

          <div className="seller-section">
            <h3 className="transactions-heading">
              <Star size={22} />
              Avis des étudiants ({profile.avis.length})
            </h3>

            {profile.avis.length === 0 ? (
              <p className="no-results">
                Aucun avis n'a encore été publié pour ce tuteur.
              </p>
            ) : (
              <div className="seller-reviews-list">
                {profile.avis.map((avis) => (
                  <article
                    className="seller-review-card"
                    key={avis.idSeance}
                  >
                    <div className="seller-review-header">
                      <div>
                        <strong>{avis.etudiantNomAffiche}</strong>
                        <p className="seller-review-item">
                          {avis.nomMatiere ? `${avis.nomMatiere}` : 'Tutorat'}
                          {avis.descriptionSeance
                            ? ` — ${avis.descriptionSeance}`
                            : ''}{' '}
                          · {formatDateFr(avis.dateAvis)}
                        </p>
                      </div>

                      <div
                        className="seller-review-stars"
                        aria-label={`Note ${avis.note} sur 5`}
                      >
                        {[1, 2, 3, 4, 5].map((value) => (
                          <Star
                            key={value}
                            size={16}
                            className={
                              value <= avis.note ? 'star-filled' : 'star-empty'
                            }
                          />
                        ))}
                        <span>{avis.note}/5</span>
                      </div>
                    </div>

                    {avis.commentaire && (
                      <p className="seller-review-comment">
                        {avis.commentaire}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  )
}

export default TutorProfile
