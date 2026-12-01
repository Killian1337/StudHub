import { useState } from 'react'
import {
  Mail, GraduationCap, CalendarDays,
  BookOpen, Pencil, Camera, Save, X
} from 'lucide-react'
import { currentUser } from '../data/user'

function Profile() {
  const [user, setUser] = useState(currentUser)
  const [draft, setDraft] = useState(currentUser)
  const [editing, setEditing] = useState(false)
  const [photo, setPhoto] = useState('')
  const [draftPhoto, setDraftPhoto] = useState('')

  function handlePhoto(file: File | undefined) {
    if (!file) return

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      alert('Format d’image non accepté.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('La photo ne peut pas dépasser 5 Mo.')
      return
    }

    const reader = new FileReader()

    reader.onload = () => {
      setDraftPhoto(reader.result as string)
    }

    reader.readAsDataURL(file)
  }

  function startEditing() {
    setDraft({ ...user })
    setDraftPhoto(photo)
    setEditing(true)
  }

  return (
    <section className="profile-page">
      <h2>Mon profil</h2>
      <p>Gérez vos informations personnelles.</p>

      <div className="profile-card">
        <div className="profile-header">
          <div className="profile-avatar">
            {(editing ? draftPhoto : photo) ? (
              <img
                src={editing ? draftPhoto : photo}
                alt="Photo de profil"
              />
            ) : (
              <>
                {user.firstName.charAt(0)}
                {user.lastName.charAt(0)}
              </>
            )}
          </div>

          <div>
            <h3>{user.firstName} {user.lastName}</h3>
            <p>Étudiant {user.school}</p>
          </div>

          {!editing && (
            <button
              type="button"
              className="edit-profile-button"
              onClick={startEditing}
            >
              <Pencil size={18} />
              Modifier mon profil
            </button>
          )}
        </div>

        {editing ? (
          <form
            className="profile-edit-form"
            onSubmit={(event) => {
              event.preventDefault()
              setUser({ ...draft })
              setPhoto(draftPhoto)
              setEditing(false)
            }}
          >
            <label className="profile-photo-upload">
              <Camera size={20} />
              Changer ma photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) =>
                  handlePhoto(event.target.files?.[0])
                }
              />
            </label>

            <label>
              Prénom
              <input
                required
                value={draft.firstName}
                onChange={(event) =>
                  setDraft({ ...draft, firstName: event.target.value })
                }
              />
            </label>

            <label>
              Nom
              <input
                required
                value={draft.lastName}
                onChange={(event) =>
                  setDraft({ ...draft, lastName: event.target.value })
                }
              />
            </label>

            <label>
              Adresse e-mail
              <input type="email" value={user.email} readOnly />
            </label>

            <label>
              Année d'études
              <select
                value={draft.studyYear}
                onChange={(event) =>
                  setDraft({ ...draft, studyYear: event.target.value })
                }
              >
                <option>Bachelier 1</option>
                <option>Bachelier 2</option>
                <option>Bachelier 3</option>
                <option>Master 1</option>
                <option>Master 2</option>
              </select>
            </label>

            <div className="profile-actions">
              <button type="submit" className="save-profile-button">
                <Save size={18} />
                Enregistrer
              </button>

              <button
                type="button"
                className="cancel-profile-button"
                onClick={() => setEditing(false)}
              >
                <X size={18} />
                Annuler
              </button>
            </div>
          </form>
        ) : (
          <div className="profile-details">
            <div>
              <Mail size={22} />
              <strong>Adresse e-mail</strong>
              <p>{user.email}</p>
            </div>

            <div>
              <GraduationCap size={22} />
              <strong>Établissement</strong>
              <p>{user.school}</p>
            </div>

            <div>
              <BookOpen size={22} />
              <strong>Année d'études</strong>
              <p>{user.studyYear}</p>
            </div>

            <div>
              <CalendarDays size={22} />
              <strong>Membre depuis</strong>
              <p>{user.joinDate}</p>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

export default Profile