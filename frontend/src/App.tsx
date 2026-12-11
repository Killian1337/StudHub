import { useCallback, useEffect, useState } from 'react'
import {
  Store,
  PlusCircle,
  Wallet as WalletIcon,
  User,
  LogIn,
  LogOut,
  GraduationCap,
  Search,
  LayoutGrid,
  Laptop,
  BookOpen,
  Backpack,
  House,
  MessageSquare,
  CalendarClock,
  FileText,
  Menu,
  X,
} from 'lucide-react'
import {
  ApiError,
  apiFormData,
  apiRequest,
  resolveOffreImageUrl,
  type BackendOffre,
  type BackendSoldeResponse,
  type BackendUtilisateur,
} from './api/client'
import Auth, { type LoggedUser, type AuthMode } from './components/Auth'
import Profile from './components/Profile'
import Wallet from './components/Wallet'
import SellForm, { type NewOfferSubmission } from './components/SellForm'
import Forum from './components/Forum'
import Tutorat from './components/Tutorat'
import Cours from './components/Cours'
import type { Product } from './types/Product'
import ProductDetail from './components/ProductDetail'
import ProductCard from './components/ProductCard'
import './App.css'

function mapOffreToProduct(offre: BackendOffre): Product {
  const lower = offre.titre.toLowerCase()

  let fallbackCategory = 'Accessoires'
  let fallbackImage = '/products/sac.jpg'

  if (
    lower.includes('livre') ||
    lower.includes('syllabus') ||
    lower.includes('cahier')
  ) {
    fallbackCategory = 'Livres'
    fallbackImage = '/products/livres.jpg'
  } else if (lower.includes('calculatrice')) {
    fallbackCategory = 'Électronique'
    fallbackImage = '/products/calculatrice.jpg'
  } else if (
    lower.includes('arduino') ||
    lower.includes('souris') ||
    lower.includes('ordinateur') ||
    lower.includes('pc')
  ) {
    fallbackCategory = 'Électronique'
    fallbackImage = '/products/ordinateur.jpg'
  } else if (lower.includes('casque')) {
    fallbackCategory = 'Électronique'
    fallbackImage = '/products/casque.jpg'
  } else if (lower.includes('lampe')) {
    fallbackCategory = 'Maison'
    fallbackImage = '/products/lampe.jpg'
  }

  const resolvedImages =
    offre.images && offre.images.length > 0
      ? offre.images.map(resolveOffreImageUrl)
      : [fallbackImage]

  return {
    id: offre.idOffre,
    name: offre.titre,
    price: Number(offre.prix),
    image: resolvedImages[0],
    images: resolvedImages,
    category: offre.categorie || fallbackCategory,
    description: offre.description ?? '',
    seller: offre.vendeurNomAffiche || `Étudiant #${offre.idMatriculeEcam}`,
    sellerMatricule: offre.idMatriculeEcam,
    sellerRating: offre.noteVendeur ?? null,
    sellerReviewCount: offre.nbAvisVendeur ?? 0,
    condition: offre.etat || 'Bon état',
  }
}

function App() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('Toutes')
  const [sort, setSort] = useState('recent')
  const [selectedProductId, setSelectedProductId] = useState<number | null>(
    null
  )
  const [allProducts, setAllProducts] = useState<Product[]>([])
  const [loadingProducts, setLoadingProducts] = useState(true)
  const [productsError, setProductsError] = useState('')
  const [statusBanner, setStatusBanner] = useState('')
  const [authNotice, setAuthNotice] = useState('')
  const [authMode, setAuthMode] = useState<AuthMode>('login')
  const [authFormVersion, setAuthFormVersion] = useState(0)

  const [currentUser, setCurrentUser] = useState<LoggedUser | null>(() => {
    const saved = localStorage.getItem('studhub_user')
    if (!saved) return null

    try {
      const parsed = JSON.parse(saved) as Partial<LoggedUser>
      return parsed.token ? (parsed as LoggedUser) : null
    } catch {
      localStorage.removeItem('studhub_user')
      return null
    }
  })

  const [currentPage, setCurrentPage] = useState<
    | 'marketplace'
    | 'cours'
    | 'forum'
    | 'tutorat'
    | 'sell'
    | 'wallet'
    | 'profile'
    | 'auth'
  >('marketplace')

  const [userBalance, setUserBalance] = useState<number | null>(null)

  const chargerSolde = useCallback(async (token?: string) => {
    if (!token) {
      setUserBalance(null)
      return
    }

    try {
      const res = await apiRequest<BackendSoldeResponse>('/tokens/solde', {
        token,
      })
      setUserBalance(res.solde)
    } catch {
      // L'expiration est gérée par la vérification de session
    }
  }, [])

  const chargerOffres = useCallback(async () => {
    try {
      setProductsError('')
      const data = await apiRequest<BackendOffre[]>('/marketplace/offres')
      setAllProducts(data.map(mapOffreToProduct))
    } catch (error) {
      setProductsError(
        error instanceof Error
          ? error.message
          : 'Impossible de charger les annonces.'
      )
    } finally {
      setLoadingProducts(false)
    }
  }, [])

  useEffect(() => {
    chargerOffres()
  }, [chargerOffres])

  const navigateTo = useCallback(
    (
      page:
        | 'marketplace'
        | 'cours'
        | 'forum'
        | 'tutorat'
        | 'sell'
        | 'wallet'
        | 'profile'
        | 'auth'
    ) => {
      setMobileMenuOpen(false)
      setSelectedProductId(null)
      setCurrentPage(page)

      if (page !== 'auth') {
        setAuthNotice('')
      }

      if (page !== 'marketplace') {
        setStatusBanner('')
      }

      window.scrollTo({ top: 0, behavior: 'smooth' })
    },
    []
  )

  function openAuth(mode: AuthMode = 'login') {
    setAuthMode(mode)
    setAuthNotice('')
    setAuthFormVersion((previous) => previous + 1)
    navigateTo('auth')
  }

  function handleGoHome() {
    setSearch('')
    setCategory('Toutes')
    setSort('recent')
    setStatusBanner('')
    navigateTo('marketplace')
  }

  const handleSessionExpired = useCallback(() => {
    localStorage.removeItem('studhub_user')
    setCurrentUser(null)
    setUserBalance(null)
    setAuthMode('login')
    setAuthFormVersion((previous) => previous + 1)
    setAuthNotice('Votre session a expiré. Veuillez vous reconnecter.')
    setSelectedProductId(null)
    setMobileMenuOpen(false)
    setStatusBanner('')
    setCurrentPage('auth')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  useEffect(() => {
    if (!currentUser?.token) {
      setUserBalance(null)
      return
    }

    let cancelled = false

    Promise.all([
      apiRequest<BackendUtilisateur>('/utilisateurs/moi', {
        token: currentUser.token,
      }),
      apiRequest<BackendSoldeResponse>('/tokens/solde', {
        token: currentUser.token,
      }),
    ])
      .then(([, soldeRes]) => {
        if (!cancelled) {
          setUserBalance(soldeRes.solde)
        }
      })
      .catch((err) => {
        if (cancelled) return

        if (err instanceof ApiError && err.status === 401) {
          handleSessionExpired()
        }
      })

    return () => {
      cancelled = true
    }
  }, [currentUser?.token, handleSessionExpired])

  const selectedProduct = allProducts.find(
    (product) => product.id === selectedProductId
  )

  const filteredProducts = allProducts
    .filter((product) => {
      const matchesSearch = product.name
        .toLowerCase()
        .includes(search.toLowerCase())

      const matchesCategory =
        category === 'Toutes' || product.category === category

      return matchesSearch && matchesCategory
    })
    .sort((a, b) => {
      if (sort === 'price-asc') {
        return a.price - b.price
      }

      if (sort === 'price-desc') {
        return b.price - a.price
      }

      return b.id - a.id
    })

  function handleLogout() {
    localStorage.removeItem('studhub_user')
    setCurrentUser(null)
    setUserBalance(null)
    setAuthNotice('')
    setStatusBanner('')
    setAuthMode('login')
    handleGoHome()
  }

  function handleViewProduct(id: number) {
    setStatusBanner('')
    setMobileMenuOpen(false)
    setCurrentPage('marketplace')
    setSelectedProductId(id)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function scrollToMarketplace() {
    document
      .getElementById('marketplace')
      ?.scrollIntoView({ behavior: 'smooth' })
  }

  async function handleAddProduct(offer: NewOfferSubmission) {
    if (!currentUser?.token) {
      openAuth('login')
      return
    }

    const formData = new FormData()
    formData.append('titre', offer.name)
    formData.append('description', offer.description)
    formData.append('prix', String(offer.price))
    formData.append('categorie', offer.category)
    formData.append('etat', offer.condition)

    for (const file of offer.files) {
      formData.append('images', file)
    }

    try {
      await apiFormData<number>(
        '/marketplace/offres',
        formData,
        currentUser.token
      )

      await chargerOffres()

      setSelectedProductId(null)
      setCurrentPage('marketplace')
      setSearch('')
      setCategory('Toutes')
      setSort('recent')
      setStatusBanner(`Annonce « ${offer.name} » publiée avec succès.`)
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        handleSessionExpired()
        return
      }

      throw error
    }
  }

  async function handleBuyProduct(productId: number) {
    if (!currentUser?.token) {
      openAuth('login')
      return
    }

    try {
      await apiRequest<number>(`/marketplace/offres/${productId}/acheter`, {
        method: 'POST',
        token: currentUser.token,
      })

      const boughtName = selectedProduct?.name

      await Promise.all([
        chargerOffres(),
        chargerSolde(currentUser.token),
      ])

      setSelectedProductId(null)
      setCurrentPage('marketplace')

      setStatusBanner(
        boughtName
          ? `Achat confirmé pour « ${boughtName} » !`
          : 'Achat confirmé !'
      )

      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        handleSessionExpired()
        return
      }

      throw error
    }
  }

  return (
    <>
      <header className="navbar">
        <a
          className="brand"
          href="#marketplace"
          aria-label="Retour à l'accueil StudHub"
          style={{
            cursor: 'pointer',
            textDecoration: 'none',
            color: 'inherit',
          }}
          onClick={(event) => {
            event.preventDefault()
            handleGoHome()
          }}
        >
          <div className="brand-icon">
            <GraduationCap size={28} />
          </div>

          <h1>
            Stud<span>Hub</span>
          </h1>
        </a>

        <button
          type="button"
          className="mobile-menu-toggle"
          aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
          aria-expanded={mobileMenuOpen}
          aria-controls="main-navigation"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          {mobileMenuOpen ? <X size={28} /> : <Menu size={28} />}
        </button>

        <nav
          id="main-navigation"
          aria-label="Navigation principale"
          className={mobileMenuOpen ? 'mobile-open' : ''}
        >
          <a
            href="#marketplace"
            className={currentPage === 'marketplace' ? 'active' : ''}
            onClick={(event) => {
              event.preventDefault()

              if (
                !currentUser &&
                currentPage === 'marketplace' &&
                !selectedProduct
              ) {
                setMobileMenuOpen(false)
                scrollToMarketplace()
              } else {
                navigateTo('marketplace')
              }
            }}
          >
            <Store size={18} /> Marketplace
          </a>

          {currentUser ? (
            <>
              <a
                href="#cours"
                className={currentPage === 'cours' ? 'active' : ''}
                onClick={(event) => {
                  event.preventDefault()
                  navigateTo('cours')
                }}
              >
                <FileText size={18} /> Cours
              </a>

              <a
                href="#forum"
                className={currentPage === 'forum' ? 'active' : ''}
                onClick={(event) => {
                  event.preventDefault()
                  navigateTo('forum')
                }}
              >
                <MessageSquare size={18} /> Forum
              </a>

              <a
                href="#tutorat"
                className={currentPage === 'tutorat' ? 'active' : ''}
                onClick={(event) => {
                  event.preventDefault()
                  navigateTo('tutorat')
                }}
              >
                <CalendarClock size={18} /> Tutorat
              </a>

              <a
                href="#vendre"
                className={`sell-nav-button ${currentPage === 'sell' ? 'active' : ''}`}
                onClick={(event) => {
                  event.preventDefault()
                  navigateTo('sell')
                }}
              >
                <PlusCircle size={18} /> Vendre
              </a>

              <a
                href="#tokens"
                className={currentPage === 'wallet' ? 'active' : ''}
                onClick={(event) => {
                  event.preventDefault()
                  navigateTo('wallet')
                }}
              >
                <WalletIcon size={18} /> Mes tokens

                {userBalance !== null && (
                  <span className="balance-badge">
                    {userBalance} STK
                  </span>
                )}
              </a>

              <a
                href="#profil"
                className={currentPage === 'profile' ? 'active' : ''}
                onClick={(event) => {
                  event.preventDefault()
                  navigateTo('profile')
                }}
              >
                <User size={18} /> Profil
              </a>

              <a
                href="#deconnexion"
                onClick={(event) => {
                  event.preventDefault()
                  handleLogout()
                }}
              >
                <LogOut size={18} /> {currentUser.prenom}
              </a>
            </>
          ) : (
            <>
              <a
                href="#connexion"
                className="guest-login-nav"
                onClick={(event) => {
                  event.preventDefault()
                  openAuth('login')
                }}
              >
                <LogIn size={18} /> Connexion
              </a>

              <a
                href="#inscription"
                className="sell-nav-button"
                onClick={(event) => {
                  event.preventDefault()
                  openAuth('register')
                }}
              >
                <User size={18} /> Inscription
              </a>
            </>
          )}
        </nav>
      </header>

      <main>
        {currentPage === 'marketplace' && !selectedProduct && (
          currentUser ? (
            <section className="welcome">
              <h2>Bienvenue sur StudHub</h2>

              <p>
                La marketplace des étudiants ECAM. Achète et vends des
                articles grâce à notre système de tokens.
              </p>

              <a
                className="welcome-button"
                href="#marketplace"
                onClick={(event) => {
                  event.preventDefault()
                  scrollToMarketplace()
                }}
              >
                Découvrir les annonces
              </a>
            </section>
          ) : (
            <>
              <section className="guest-hero">
                <div className="guest-hero-content">
                  <span className="guest-eyebrow">
                    <GraduationCap size={18} />
                    La communauté étudiante ECAM
                  </span>

                  <h2>
                    Étudiez, échangez,
                    <span> avancez ensemble.</span>
                  </h2>

                  <p>
                    StudHub rassemble les étudiants de l'ECAM autour
                    d'une plateforme d'échange, de partage de cours
                    et d'entraide.
                  </p>

                  <div className="guest-hero-actions">
                    <button
                      type="button"
                      className="guest-primary-button"
                      onClick={() => openAuth('register')}
                    >
                      Créer un compte
                    </button>

                    <button
                      type="button"
                      className="guest-secondary-button"
                      onClick={() => openAuth('login')}
                    >
                      Se connecter
                    </button>
                  </div>

                  <a
                    href="#marketplace"
                    className="guest-discover-link"
                    onClick={(event) => {
                      event.preventDefault()
                      scrollToMarketplace()
                    }}
                  >
                    Découvrir les annonces ↓
                  </a>
                </div>
              </section>

              <section className="guest-features">
                <div className="guest-section-heading">
                  <h2>
                    Tout ce dont vous avez besoin pour vos études
                  </h2>

                  <p>
                    Quatre fonctionnalités, une seule communauté.
                  </p>
                </div>

                <div className="guest-features-grid">
                  {[
                    {
                      icon: Store,
                      title: 'Marketplace',
                      description:
                        'Achetez et vendez du matériel, des livres et des accessoires entre étudiants.',
                      action: 'Voir les annonces',
                      marketplace: true,
                    },
                    {
                      icon: FileText,
                      title: 'Cours & synthèses',
                      description:
                        'Partagez vos notes et accédez aux ressources pédagogiques des autres étudiants.',
                      action: 'Découvrir les cours',
                      marketplace: false,
                    },
                    {
                      icon: MessageSquare,
                      title: 'Forum',
                      description:
                        'Posez vos questions, échangez vos connaissances et aidez les autres étudiants.',
                      action: 'Rejoindre le forum',
                      marketplace: false,
                    },
                    {
                      icon: GraduationCap,
                      title: 'Tutorat',
                      description:
                        'Trouvez un tuteur ou proposez votre aide dans les matières que vous maîtrisez.',
                      action: 'Découvrir le tutorat',
                      marketplace: false,
                    },
                  ].map(
                    ({
                      icon: Icon,
                      title,
                      description,
                      action,
                      marketplace,
                    }) => (
                      <article
                        className="guest-feature-card"
                        key={title}
                      >
                        <div className="guest-feature-icon">
                          <Icon size={28} />
                        </div>

                        <h3>{title}</h3>
                        <p>{description}</p>

                        <button
                          type="button"
                          className="guest-feature-link"
                          onClick={() => {
                            if (marketplace) {
                              scrollToMarketplace()
                            } else {
                              openAuth('login')
                            }
                          }}
                        >
                          {action} →
                        </button>
                      </article>
                    )
                  )}
                </div>
              </section>

              <section className="guest-token-section">
                <div className="guest-token-icon">
                  <WalletIcon size={36} />
                </div>

                <div className="guest-token-content">
                  <h2>Une économie basée sur les tokens</h2>

                  <p>
                    Gagnez des StudTokens en vendant vos articles,
                    en partageant vos connaissances ou en proposant
                    des séances de tutorat. Utilisez-les ensuite
                    au sein de la communauté.
                  </p>
                </div>

                <button
                  type="button"
                  className="guest-primary-button"
                  onClick={() => openAuth('register')}
                >
                  Rejoindre StudHub
                </button>
              </section>
            </>
          )
        )}

        {currentPage === 'sell' ? (
          <SellForm
            onSubmit={handleAddProduct}
            onCancel={() => navigateTo('marketplace')}
          />
        ) : currentPage === 'cours' ? (
          <Cours
            key={currentUser?.matricule ?? 'guest'}
            currentUser={currentUser}
            onRequireAuth={() => openAuth('login')}
            onUnauthorized={handleSessionExpired}
            onBalanceChanged={() => chargerSolde(currentUser?.token)}
          />
        ) : currentPage === 'forum' ? (
          <Forum
            currentUser={currentUser}
            onRequireAuth={() => openAuth('login')}
            onUnauthorized={handleSessionExpired}
            onBalanceChanged={() => chargerSolde(currentUser?.token)}
          />
        ) : currentPage === 'tutorat' ? (
          <Tutorat
            currentUser={currentUser}
            onRequireAuth={() => openAuth('login')}
            onUnauthorized={handleSessionExpired}
            onBalanceChanged={() => chargerSolde(currentUser?.token)}
          />
        ) : currentPage === 'wallet' ? (
          <Wallet
            currentUser={currentUser}
            onRequireAuth={() => openAuth('login')}
            onUnauthorized={handleSessionExpired}
          />
        ) : currentPage === 'profile' ? (
          <Profile
            currentUser={currentUser}
            onRequireAuth={() => openAuth('login')}
            onUnauthorized={handleSessionExpired}
            onLogout={handleLogout}
            onMarketplaceChanged={() => {
              chargerOffres()
              chargerSolde(currentUser?.token)
            }}
          />
        ) : currentPage === 'auth' ? (
          <Auth
            key={`${authMode}-${authFormVersion}`}
            initialMode={authMode}
            notice={authNotice}
            onBack={() => navigateTo('marketplace')}
            onSuccess={(user) => {
              setCurrentUser(user)
              localStorage.setItem(
                'studhub_user',
                JSON.stringify(user)
              )
              setAuthNotice('')
              navigateTo('marketplace')
            }}
          />
        ) : selectedProduct ? (
          <ProductDetail
            product={selectedProduct}
            currentUser={currentUser}
            onBack={() => {
              setSelectedProductId(null)
              setCurrentPage('marketplace')
            }}
            onBuy={handleBuyProduct}
            onRequireAuth={() => openAuth('login')}
          />
        ) : (
          <section className="marketplace" id="marketplace">
            <h2>Annonces récentes</h2>

            {!currentUser && (
              <p className="results-count">
                Découvrez les articles proposés par les étudiants
                de l'ECAM. Connectez-vous pour effectuer un achat.
              </p>
            )}

            {statusBanner && (
              <p className="status-banner" role="status">
                {statusBanner}
              </p>
            )}

            {productsError && (
              <p className="form-error" role="alert">
                {productsError}
              </p>
            )}

            <div className="marketplace-filters">
              <div className="search-bar">
                <Search size={22} />

                <input
                  type="search"
                  aria-label="Rechercher un article"
                  placeholder="Rechercher un article..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>

              <div className="category-buttons">
                {[
                  { name: 'Toutes', icon: LayoutGrid },
                  { name: 'Électronique', icon: Laptop },
                  { name: 'Livres', icon: BookOpen },
                  { name: 'Accessoires', icon: Backpack },
                  { name: 'Maison', icon: House },
                ].map(({ name, icon: Icon }) => (
                  <button
                    key={name}
                    type="button"
                    className={`category-button ${category === name ? 'selected' : ''}`}
                    onClick={() => setCategory(name)}
                    aria-pressed={category === name}
                  >
                    <Icon size={20} />
                    {name}
                  </button>
                ))}
              </div>

              <div className="results-toolbar">
                <p className="results-count">
                  {filteredProducts.length} annonce
                  {filteredProducts.length > 1 ? 's' : ''}
                </p>

                <select
                  aria-label="Trier les annonces"
                  value={sort}
                  onChange={(event) => setSort(event.target.value)}
                >
                  <option value="recent">Plus récentes</option>
                  <option value="price-asc">Prix croissant</option>
                  <option value="price-desc">Prix décroissant</option>
                </select>
              </div>
            </div>

            {loadingProducts ? (
              <p className="no-results">
                Chargement des annonces...
              </p>
            ) : filteredProducts.length > 0 ? (
              <div className="products-grid">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    id={product.id}
                    name={product.name}
                    price={product.price}
                    images={product.images}
                    onView={handleViewProduct}
                  />
                ))}
              </div>
            ) : (
              <p className="no-results">
                Aucun article ne correspond à votre recherche.
              </p>
            )}
          </section>
        )}
      </main>
    </>
  )
}

export default App