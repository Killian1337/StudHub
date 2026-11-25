
import { currentUser } from '../data/user'

function Profile() {
  return (
    <section className="profile-page">
      <h2>Mon profil</h2>
      <p>Retrouvez vos informations étudiantes.</p>

      <div className="profile-card">
        <div className="profile-header">
          <div className="profile-avatar">
            {currentUser.firstName.charAt(0)}
            {currentUser.lastName.charAt(0)}
          </div>

          <div>
            <h3>
              {currentUser.firstName} {currentUser.lastName}
            </h3>
            <p>Étudiant {currentUser.school}</p>
          </div>
        </div>

        <div className="profile-details">
          <div>
            <strong>Adresse e-mail</strong>
            <p>{currentUser.email}</p>
          </div>

          <div>
            <strong>Établissement</strong>
            <p>{currentUser.school}</p>
          </div>

          <div>
            <strong>Année d'études</strong>
            <p>{currentUser.studyYear}</p>
          </div>

          <div>
            <strong>Membre depuis</strong>
            <p>{currentUser.joinDate}</p>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Profile
