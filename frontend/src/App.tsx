import { useCallback, useEffect, useRef, useState } from 'react'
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
  ChevronDown,
  RotateCcw,
  MessageCircle,
} from 'lucide-react'
import {
  ApiError,
  apiFormData,
  apiRequest,
  getOffreFallback,
  resolveOffreImageUrl,
  type BackendConversation,
  type BackendConversationResume,
  type BackendOffre,
  type BackendSoldeResponse,
  type BackendUtilisateur,
} from './api/client'
import Auth, { type LoggedUser, type AuthMode } from './components/Auth'
import Profile from './components/Profile'
import Wallet from './components/Wallet'
import SellForm, {
  type EditableOffer,
  type NewOfferSubmission,
} from './components/SellForm'
import Forum from './components/Forum'
import Tutorat from './components/Tutorat'
import Cours from './components/Cours'
import Messages from './components/Messages'
import type { Product } from './types/Product'
import ProductDetail from './components/ProductDetail'
import ProductCard from './components/ProductCard'
import SellerProfile from './components/SellerProfile'
import TutorProfile from './components/TutorProfile'
import BalanceToggleButton from './components/BalanceToggleButton'
import NotificationBell from './components/NotificationBell'
import { useUiFeedback } from './context/UiFeedbackContext'
import './App.css'

function mapOffreToProduct(offre: BackendOffre): Product {
  const { category: fallbackCategory, image: fallbackImage } =
    getOffreFallback(offre.titre)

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
    rawImages: offre.images ?? [],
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
  const { showToast } = useUiFeedback()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const userMenuRef = useRef<HTMLDivElement | null>(null)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('Toutes')
  const [conditionFilter, setConditionFilter] = useState('Tous')
  const [maxPriceFilter, setMaxPriceFilter] = useState('')
  const [sort, setSort] = useState('recent')
  const [selectedProductId, setSelectedProductId] = useState<number | null>(
    null
  )
  const [selectedSellerMatricule, setSelectedSellerMatricule] = useState<
    number | null
  >(null)
  const [sellerReturnProductId, setSellerReturnProductId] = useState<
    number | null
  >(null)
  const [selectedTutorMatricule, setSelectedTutorMatricule] = useState<
    number | null
  >(null)
  const [tutorReturnPage, setTutorReturnPage] = useState<'tutorat' | 'profile'>(
    'tutorat'
  )
  const [editingOffer, setEditingOffer] = useState<EditableOffer | null>(null)
  const [editReturnTo, setEditReturnTo] = useState<
    'profile' | 'detail' | 'marketplace'
  >('marketplace')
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
    | 'messages'
    | 'sell'
    | 'wallet'
    | 'profile'
    | 'auth'
  >('marketplace')

  const [userBalance, setUserBalance] = useState<number | null>(null)
  const [balanceHidden, setBalanceHidden] = useState<boolean>(() => {
    try {
      return localStorage.getItem('studhub_hide_balance') === 'true'
    } catch {
      return false
    }
  })
  const [unreadMessages, setUnreadMessages] = useState(0)
  const [unreadNotifications, setUnreadNotifications] = useState(0)

  const toggleBalanceHidden = useCallback(() => {
    setBalanceHidden((prev) => {
      const next = !prev
      try {
        localStorage.setItem('studhub_hide_balance', String(next))
      } catch {
        // ignore storage errors
      }
      return next
    })
  }, [])
  const [activeConversationId, setActiveConversationId] = useState<
    number | null
  >(null)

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
        | 'messages'
        | 'sell'
        | 'wallet'
        | 'profile'
        | 'auth'
    ) => {
      setDrawerOpen(false)
      setUserMenuOpen(false)
      setSelectedProductId(null)
      setSelectedSellerMatricule(null)
      setSellerReturnProductId(null)
      setSelectedTutorMatricule(null)
      setEditingOffer(null)
      if (page !== 'messages') {
        setActiveConversationId(null)
      }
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
    setConditionFilter('Tous')
    setMaxPriceFilter('')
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
    setSelectedSellerMatricule(null)
    setSellerReturnProductId(null)
    setSelectedTutorMatricule(null)
    setDrawerOpen(false)
    setUserMenuOpen(false)
    setStatusBanner('')
    setCurrentPage('auth')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  useEffect(() => {
    if (!currentUser?.token) {
      setUserBalance(null)
      setUnreadMessages(0)
      setUnreadNotifications(0)
      return
    }

    const token = currentUser.token
    let cancelled = false

    async function rafraichirAlertes() {
      try {
        const [convs, notifRes] = await Promise.all([
          apiRequest<BackendConversationResume[]>('/conversations', {
            token,
          }).catch(() => [] as BackendConversationResume[]),
          apiRequest<{ nonLues: number }>('/notifications/non-lues/count', {
            token,
          }).catch(() => ({ nonLues: 0 })),
        ])
        if (!cancelled) {
          setUnreadMessages(
            convs.reduce((sum, c) => sum + (c.nonLus || 0), 0)
          )
          setUnreadNotifications(notifRes.nonLues ?? 0)
        }
      } catch (err) {
        if (!cancelled && err instanceof ApiError && err.status === 401) {
          handleSessionExpired()
        }
      }
    }

    Promise.all([
      apiRequest<BackendUtilisateur>('/utilisateurs/moi', { token }),
      apiRequest<BackendSoldeResponse>('/tokens/solde', { token }),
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

    rafraichirAlertes()
    const interval = window.setInterval(rafraichirAlertes, 10000)

    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [currentUser?.token, handleSessionExpired])

  const selectedProduct = allProducts.find(
    (product) => product.id === selectedProductId
  )

  const parsedMaxPrice = maxPriceFilter.trim()
    ? Number(maxPriceFilter.trim())
    : null

  const filteredProducts = allProducts
    .filter((product) => {
      const matchesSearch = product.name
        .toLowerCase()
        .includes(search.toLowerCase())

      const matchesCategory =
        category === 'Toutes' || product.category === category

      const matchesCondition =
        conditionFilter === 'Tous' || product.condition === conditionFilter

      const matchesMaxPrice =
        parsedMaxPrice === null ||
        !Number.isFinite(parsedMaxPrice) ||
        parsedMaxPrice <= 0 ||
        product.price <= parsedMaxPrice

      return (
        matchesSearch &&
        matchesCategory &&
        matchesCondition &&
        matchesMaxPrice
      )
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
    setUnreadMessages(0)
    setUnreadNotifications(0)
    setActiveConversationId(null)
    setAuthNotice('')
    setStatusBanner('')
    setAuthMode('login')
    handleGoHome()
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setDrawerOpen(false)
        setUserMenuOpen(false)
      }
    }

    function handleClickOutside(event: MouseEvent) {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target as Node)
      ) {
        setUserMenuOpen(false)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  function handleViewProduct(id: number) {
    setStatusBanner('')
    setDrawerOpen(false)
    setUserMenuOpen(false)
    setSelectedSellerMatricule(null)
    setSellerReturnProductId(null)
    setCurrentPage('marketplace')
    setSelectedProductId(id)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleViewSeller(sellerMatricule: number) {
    if (!currentUser?.token) {
      openAuth('login')
      return
    }
    setStatusBanner('')
    setDrawerOpen(false)
    setUserMenuOpen(false)
    setSelectedTutorMatricule(null)
    setSellerReturnProductId(selectedProductId)
    setSelectedSellerMatricule(sellerMatricule)
    setCurrentPage('marketplace')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleViewTutor(
    tutorMatricule: number,
    returnTo: 'tutorat' | 'profile'
  ) {
    if (!currentUser?.token) {
      openAuth('login')
      return
    }
    setStatusBanner('')
    setDrawerOpen(false)
    setUserMenuOpen(false)
    setSelectedSellerMatricule(null)
    setSelectedProductId(null)
    setTutorReturnPage(returnTo)
    setSelectedTutorMatricule(tutorMatricule)
    setCurrentPage('tutorat')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function scrollToMarketplace() {
    document
      .getElementById('marketplace')
      ?.scrollIntoView({ behavior: 'smooth' })
  }

  function buildOfferFormData(
    offer: NewOfferSubmission,
    includePhotoOrder: boolean
  ): FormData {
    const formData = new FormData()
    formData.append('titre', offer.name)
    formData.append('description', offer.description)
    formData.append('prix', String(offer.price))
    formData.append('categorie', offer.category)
    formData.append('etat', offer.condition)

    if (includePhotoOrder) {
      for (const entry of offer.photoOrder) {
        formData.append('ordrePhotos', entry)
      }
    }

    for (const file of offer.files) {
      formData.append('images', file)
    }

    return formData
  }

  function handleStartEditOffer(
    offer: EditableOffer,
    returnTo: 'profile' | 'detail' | 'marketplace'
  ) {
    if (!currentUser?.token) {
      openAuth('login')
      return
    }
    setDrawerOpen(false)
    setUserMenuOpen(false)
    setSelectedProductId(null)
    setSelectedSellerMatricule(null)
    setSellerReturnProductId(null)
    setStatusBanner('')
    setEditingOffer(offer)
    setEditReturnTo(returnTo)
    setCurrentPage('sell')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleCancelSellOrEdit() {
    if (editingOffer) {
      const offerId = editingOffer.id
      const target = editReturnTo
      setEditingOffer(null)
      if (target === 'profile') {
        navigateTo('profile')
      } else if (target === 'detail') {
        setCurrentPage('marketplace')
        setSelectedProductId(offerId)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else {
        navigateTo('marketplace')
      }
      return
    }
    navigateTo('marketplace')
  }

  async function handleAddProduct(offer: NewOfferSubmission) {
    if (!currentUser?.token) {
      openAuth('login')
      return
    }

    const formData = buildOfferFormData(offer, false)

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
      setConditionFilter('Tous')
      setMaxPriceFilter('')
      setSort('recent')
      const msg = `Annonce « ${offer.name} » publiée avec succès.`
      setStatusBanner(msg)
      showToast(msg, 'success')
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        handleSessionExpired()
        return
      }

      throw error
    }
  }

  async function handleUpdateProduct(offer: NewOfferSubmission) {
    if (!currentUser?.token || !editingOffer) {
      openAuth('login')
      return
    }

    const offerId = editingOffer.id
    const target = editReturnTo
    const formData = buildOfferFormData(offer, true)

    try {
      await apiFormData<BackendOffre>(
        `/marketplace/offres/${offerId}`,
        formData,
        currentUser.token,
        'PUT'
      )

      await chargerOffres()
      setEditingOffer(null)
      const updateMsg = `Annonce « ${offer.name} » mise à jour avec succès.`
      showToast(updateMsg, 'success')

      if (target === 'profile') {
        setCurrentPage('profile')
      } else if (target === 'detail') {
        setCurrentPage('marketplace')
        setSelectedProductId(offerId)
      } else {
        setSelectedProductId(null)
        setCurrentPage('marketplace')
        setStatusBanner(updateMsg)
      }

      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        handleSessionExpired()
        return
      }

      throw error
    }
  }

  async function handleContactOffer(idOffre: number, idAcheteur?: number) {
    if (!currentUser?.token) {
      openAuth('login')
      return
    }
    try {
      const query = idAcheteur !== undefined ? `?acheteur=${idAcheteur}` : ''
      const conv = await apiRequest<BackendConversation>(
        `/offres/${idOffre}/conversation${query}`,
        {
          method: 'POST',
          token: currentUser.token,
        }
      )
      setSelectedProductId(null)
      setSelectedSellerMatricule(null)
      setSellerReturnProductId(null)
      setDrawerOpen(false)
      setUserMenuOpen(false)
      setActiveConversationId(conv.idConversation)
      setCurrentPage('messages')
      window.scrollTo({ top: 0, behavior: 'smooth' })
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

      const buyMsg = boughtName
        ? `Achat réservé pour « ${boughtName} » ! Confirmez la remise dans Mon profil lors de la rencontre.`
        : 'Achat réservé ! Confirmez la remise dans Mon profil lors de la rencontre.'
      setStatusBanner(buyMsg)
      showToast(buyMsg, 'success')

      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        handleSessionExpired()
        return
      }

      throw error
    }
  }

  const userInitials = currentUser
    ? `${currentUser.prenom.charAt(0)}${currentUser.nom.charAt(0)}`.toUpperCase()
    : ''

  const hasNavbarAlert = unreadMessages > 0 || unreadNotifications > 0

  const currentSectionLabel =
    currentPage === 'cours'
      ? 'Cours & PDF'
      : currentPage === 'forum'
        ? 'Forum'
        : currentPage === 'tutorat'
          ? 'Tutorat'
          : currentPage === 'messages'
            ? 'Messages'
            : currentPage === 'wallet'
              ? 'Portefeuille'
              : currentPage === 'profile'
                ? 'Mon profil'
                : currentPage === 'sell'
                  ? editingOffer
                    ? 'Modifier annonce'
                    : 'Vendre'
                  : ''

  const hasActiveFilters =
    search.trim() !== '' ||
    category !== 'Toutes' ||
    conditionFilter !== 'Tous' ||
    maxPriceFilter.trim() !== ''

  return (
    <>
      <header className="navbar navbar-sticky">
        <div className="navbar-left">
          <button
            type="button"
            className={`drawer-toggle ${currentUser ? 'always-visible' : ''}`}
            aria-label={drawerOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={drawerOpen}
            aria-controls="side-drawer"
            onClick={() => {
              setUserMenuOpen(false)
              setDrawerOpen((prev) => !prev)
            }}
          >
            {drawerOpen ? <X size={24} /> : <Menu size={24} />}
          </button>

          <a
            className="brand"
            href="#marketplace"
            aria-label="Retour à l'accueil StudHub"
            onClick={(event) => {
              event.preventDefault()
              handleGoHome()
            }}
          >
            <div className="brand-icon">
              <GraduationCap size={26} />
            </div>

            <h1>
              Stud<span>Hub</span>
            </h1>
          </a>

          {currentUser && currentSectionLabel && (
            <span className="navbar-section-pill">{currentSectionLabel}</span>
          )}
        </div>

        <div className="navbar-right">
          {currentUser ? (
            <>
              <button
                type="button"
                className={`navbar-sell-btn ${currentPage === 'sell' ? 'active' : ''}`}
                onClick={() => navigateTo('sell')}
              >
                <PlusCircle size={18} />
                <span>Vendre</span>
              </button>

              <div className="navbar-wallet-group">
                <button
                  type="button"
                  className={`navbar-wallet-pill ${currentPage === 'wallet' ? 'active' : ''}`}
                  aria-label="Ouvrir mon portefeuille"
                  onClick={() => navigateTo('wallet')}
                >
                  <WalletIcon size={17} />
                  <span>
                    {balanceHidden
                      ? '•••• STK'
                      : userBalance !== null
                        ? `${userBalance} STK`
                        : '…'}
                  </span>
                </button>

                <BalanceToggleButton
                  hidden={balanceHidden}
                  isLoggedIn={true}
                  onToggle={toggleBalanceHidden}
                />
              </div>

              <div className="user-menu-wrapper" ref={userMenuRef}>
                <button
                  type="button"
                  className={`user-avatar-trigger ${hasNavbarAlert ? 'has-alert' : ''}`}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                  aria-label={
                    hasNavbarAlert
                      ? `${currentUser.prenom} (messages ou notifications non lus)`
                      : currentUser.prenom
                  }
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                >
                  <span className="user-avatar-circle">
                    {userInitials}
                    {hasNavbarAlert && (
                      <span className="user-avatar-alert-dot" aria-hidden="true" />
                    )}
                  </span>
                  <span className="user-avatar-name">{currentUser.prenom}</span>
                  <ChevronDown
                    size={16}
                    className={userMenuOpen ? 'chevron-rotated' : ''}
                  />
                </button>

                {userMenuOpen && (
                  <div className="user-dropdown" role="menu">
                    <div className="user-dropdown-header">
                      <strong>
                        {currentUser.prenom} {currentUser.nom}
                      </strong>
                      <small>Matricule #{currentUser.matricule}</small>
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => navigateTo('profile')}
                    >
                      <User size={16} />
                      Mon profil
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => navigateTo('wallet')}
                    >
                      <WalletIcon size={16} />
                      Mon portefeuille
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      className="user-dropdown-item-with-badge"
                      onClick={() => navigateTo('messages')}
                    >
                      <span className="user-dropdown-item-label">
                        <MessageCircle size={16} />
                        Messages
                      </span>
                      {unreadMessages > 0 && (
                        <span className="user-dropdown-alert-badge">
                          {unreadMessages > 9 ? '9+' : unreadMessages}
                        </span>
                      )}
                    </button>

                    <NotificationBell
                      currentUser={currentUser}
                      unreadCount={unreadNotifications}
                      onUnreadCountChange={setUnreadNotifications}
                      onNavigate={(page) => navigateTo(page)}
                      onCloseMenu={() => setUserMenuOpen(false)}
                      onUnauthorized={handleSessionExpired}
                    />

                    <div className="user-dropdown-divider" />

                    <button
                      type="button"
                      role="menuitem"
                      className="user-dropdown-logout"
                      onClick={handleLogout}
                    >
                      <LogOut size={16} />
                      Se déconnecter
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="guest-navbar-actions">
              <BalanceToggleButton
                hidden={balanceHidden}
                isLoggedIn={false}
                onToggle={toggleBalanceHidden}
              />

              <nav className="guest-nav-inline" aria-label="Navigation principale">
              <a
                href="#marketplace"
                className={currentPage === 'marketplace' ? 'active' : ''}
                onClick={(event) => {
                  event.preventDefault()
                  if (currentPage === 'marketplace' && !selectedProduct) {
                    scrollToMarketplace()
                  } else {
                    navigateTo('marketplace')
                  }
                }}
              >
                <Store size={18} /> Marketplace
              </a>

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
            </nav>
            </div>
          )}
        </div>
      </header>

      {drawerOpen && (
        <div
          className="drawer-backdrop"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        id="side-drawer"
        className={`side-drawer ${drawerOpen ? 'open' : ''}`}
        aria-label="Menu de navigation"
        aria-hidden={!drawerOpen}
      >
        <div className="drawer-header">
          <div className="drawer-brand">
            <div className="brand-icon">
              <GraduationCap size={22} />
            </div>
            <strong>
              Stud<span>Hub</span>
            </strong>
          </div>

          <button
            type="button"
            className="drawer-close"
            aria-label="Fermer le menu"
            onClick={() => setDrawerOpen(false)}
          >
            <X size={22} />
          </button>
        </div>

        <nav className="drawer-nav">
          <span className="drawer-section-title">Espaces</span>

          <button
            type="button"
            className={`drawer-item ${currentPage === 'marketplace' ? 'active' : ''}`}
            onClick={() => navigateTo('marketplace')}
          >
            <Store size={19} />
            <span>Marketplace</span>
          </button>

          {currentUser && (
            <>
              <button
                type="button"
                className={`drawer-item ${currentPage === 'cours' ? 'active' : ''}`}
                onClick={() => navigateTo('cours')}
              >
                <FileText size={19} />
                <span>Cours & PDF</span>
              </button>

              <button
                type="button"
                className={`drawer-item ${currentPage === 'forum' ? 'active' : ''}`}
                onClick={() => navigateTo('forum')}
              >
                <MessageSquare size={19} />
                <span>Forum d'entraide</span>
              </button>

              <button
                type="button"
                className={`drawer-item ${currentPage === 'tutorat' ? 'active' : ''}`}
                onClick={() => navigateTo('tutorat')}
              >
                <CalendarClock size={19} />
                <span>Tutorat</span>
              </button>

              <span className="drawer-section-title">Mon espace</span>

              <button
                type="button"
                className={`drawer-item ${currentPage === 'sell' ? 'active' : ''}`}
                onClick={() => navigateTo('sell')}
              >
                <PlusCircle size={19} />
                <span>Vendre un article</span>
              </button>

              <button
                type="button"
                className={`drawer-item ${currentPage === 'messages' ? 'active' : ''}`}
                onClick={() => navigateTo('messages')}
              >
                <MessageCircle size={19} />
                <span>Messages</span>
                {unreadMessages > 0 && (
                  <span className="drawer-badge">{unreadMessages}</span>
                )}
              </button>

              <button
                type="button"
                className={`drawer-item ${currentPage === 'wallet' ? 'active' : ''}`}
                onClick={() => navigateTo('wallet')}
              >
                <WalletIcon size={19} />
                <span>Mes STK</span>
                {userBalance !== null && (
                  <span className="drawer-badge">
                    {balanceHidden ? '•••• STK' : `${userBalance} STK`}
                  </span>
                )}
              </button>

              <button
                type="button"
                className={`drawer-item ${currentPage === 'profile' ? 'active' : ''}`}
                onClick={() => navigateTo('profile')}
              >
                <User size={19} />
                <span>Mon profil</span>
              </button>
            </>
          )}
        </nav>

        <div className="drawer-footer">
          {currentUser ? (
            <button
              type="button"
              className="drawer-logout-btn"
              onClick={handleLogout}
            >
              <LogOut size={18} />
              <span>Se déconnecter ({currentUser.prenom})</span>
            </button>
          ) : (
            <div className="drawer-guest-actions">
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
          )}
        </div>
      </aside>

      <main>
        {currentPage === 'marketplace' &&
          !selectedProduct &&
          selectedSellerMatricule === null && (
          currentUser ? (
            <section className="welcome welcome-hub">
              <div className="welcome-inner">
                <div className="welcome-copy">
                  <span className="welcome-eyebrow">
                    <GraduationCap size={16} />
                    Espace étudiant ECAM
                  </span>
                  <h2>Bonjour {currentUser.prenom}</h2>
                  <p>
                    Achetez et vendez sur la marketplace, échangez vos fiches
                    de cours ou réservez une séance de tutorat avec vos
                    STK.
                  </p>
                </div>

                <div className="welcome-shortcuts">
                  <button
                    type="button"
                    className="welcome-shortcut primary"
                    onClick={() => navigateTo('sell')}
                  >
                    <PlusCircle size={19} />
                    <span>Vendre un article</span>
                  </button>

                  <button
                    type="button"
                    className="welcome-shortcut"
                    onClick={() => navigateTo('cours')}
                  >
                    <FileText size={19} />
                    <span>Cours & PDF</span>
                  </button>

                  <button
                    type="button"
                    className="welcome-shortcut"
                    onClick={() => navigateTo('forum')}
                  >
                    <MessageSquare size={19} />
                    <span>Forum (+5 STK)</span>
                  </button>

                  <button
                    type="button"
                    className="welcome-shortcut"
                    onClick={() => navigateTo('tutorat')}
                  >
                    <CalendarClock size={19} />
                    <span>Tutorat</span>
                  </button>
                </div>
              </div>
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
                  <h2>Une économie basée sur les STK</h2>

                  <p>
                    Gagnez des STK en vendant vos articles,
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
            key={editingOffer ? `edit-${editingOffer.id}` : 'create'}
            initialOffer={editingOffer}
            onSubmit={editingOffer ? handleUpdateProduct : handleAddProduct}
            onCancel={handleCancelSellOrEdit}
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
        ) : selectedTutorMatricule !== null ? (
          <TutorProfile
            tutorMatricule={selectedTutorMatricule}
            currentUser={currentUser}
            userBalance={userBalance}
            balanceHidden={balanceHidden}
            backLabel={
              tutorReturnPage === 'profile'
                ? 'Retour à mon profil'
                : 'Retour au tutorat'
            }
            onBack={() => {
              const target = tutorReturnPage
              setSelectedTutorMatricule(null)
              setCurrentPage(target)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            onOpenMyProfile={() => navigateTo('profile')}
            onBalanceChanged={() => chargerSolde(currentUser?.token)}
            onRequireAuth={() => openAuth('login')}
            onUnauthorized={handleSessionExpired}
          />
        ) : currentPage === 'tutorat' ? (
          <Tutorat
            currentUser={currentUser}
            userBalance={userBalance}
            balanceHidden={balanceHidden}
            onRequireAuth={() => openAuth('login')}
            onUnauthorized={handleSessionExpired}
            onBalanceChanged={() => chargerSolde(currentUser?.token)}
            onViewTutor={(matricule) => handleViewTutor(matricule, 'tutorat')}
          />
        ) : currentPage === 'messages' ? (
          <Messages
            currentUser={currentUser}
            initialConversationId={activeConversationId}
            onRequireAuth={() => openAuth('login')}
            onUnauthorized={handleSessionExpired}
            onUnreadCountChange={setUnreadMessages}
            onViewProduct={handleViewProduct}
          />
        ) : currentPage === 'wallet' ? (
          <Wallet
            currentUser={currentUser}
            balanceHidden={balanceHidden}
            onToggleBalanceHidden={toggleBalanceHidden}
            onRequireAuth={() => openAuth('login')}
            onUnauthorized={handleSessionExpired}
          />
        ) : currentPage === 'profile' ? (
          <Profile
            currentUser={currentUser}
            balanceHidden={balanceHidden}
            onRequireAuth={() => openAuth('login')}
            onUnauthorized={handleSessionExpired}
            onLogout={handleLogout}
            onMarketplaceChanged={() => {
              chargerOffres()
              chargerSolde(currentUser?.token)
            }}
            onContactOffer={handleContactOffer}
            onEditOffer={(offre) =>
              handleStartEditOffer(
                {
                  id: offre.idOffre,
                  name: offre.titre,
                  price: Number(offre.prix),
                  category: offre.categorie || 'Accessoires',
                  condition: offre.etat || 'Bon état',
                  description: offre.description ?? '',
                  images: offre.images ?? [],
                },
                'profile'
              )
            }
            onViewTutor={(matricule) => handleViewTutor(matricule, 'profile')}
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
        ) : selectedSellerMatricule !== null ? (
          <SellerProfile
            sellerMatricule={selectedSellerMatricule}
            currentUser={currentUser}
            mapOffre={mapOffreToProduct}
            backLabel={
              sellerReturnProductId !== null
                ? "Retour à l'annonce"
                : 'Retour aux annonces'
            }
            onBack={() => {
              const returnId = sellerReturnProductId
              setSelectedSellerMatricule(null)
              setSellerReturnProductId(null)
              setSelectedProductId(returnId)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            onViewProduct={handleViewProduct}
            onOpenMyProfile={() => navigateTo('profile')}
            onRequireAuth={() => openAuth('login')}
            onUnauthorized={handleSessionExpired}
          />
        ) : selectedProduct ? (
          <ProductDetail
            product={selectedProduct}
            currentUser={currentUser}
            userBalance={userBalance}
            balanceHidden={balanceHidden}
            onBack={() => {
              setSelectedProductId(null)
              setCurrentPage('marketplace')
            }}
            onBuy={handleBuyProduct}
            onContact={handleContactOffer}
            onRequireAuth={() => openAuth('login')}
            onViewSeller={handleViewSeller}
            onEdit={(product) =>
              handleStartEditOffer(
                {
                  id: product.id,
                  name: product.name,
                  price: product.price,
                  category: product.category,
                  condition: product.condition,
                  description: product.description,
                  images: product.rawImages ?? [],
                },
                'detail'
              )
            }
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
              <div className="marketplace-top-row">
                <div className="search-bar">
                  <Search size={20} />

                  <input
                    type="search"
                    aria-label="Rechercher un article"
                    placeholder="Rechercher une calculatrice, un syllabus, un casque..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>

                <select
                  aria-label="Filtrer par état"
                  className="marketplace-sort-select"
                  value={conditionFilter}
                  onChange={(event) => setConditionFilter(event.target.value)}
                >
                  <option value="Tous">Tous les états</option>
                  <option value="Comme neuf">Comme neuf</option>
                  <option value="Très bon état">Très bon état</option>
                  <option value="Bon état">Bon état</option>
                  <option value="État correct">État correct</option>
                </select>

                <input
                  type="number"
                  min="1"
                  step="1"
                  aria-label="Budget maximum en STK"
                  placeholder="Max STK"
                  className="marketplace-price-input"
                  value={maxPriceFilter}
                  onChange={(event) => setMaxPriceFilter(event.target.value)}
                />

                <select
                  aria-label="Trier les annonces"
                  className="marketplace-sort-select"
                  value={sort}
                  onChange={(event) => setSort(event.target.value)}
                >
                  <option value="recent">Plus récentes</option>
                  <option value="price-asc">Prix croissant</option>
                  <option value="price-desc">Prix décroissant</option>
                </select>
              </div>

              <div className="marketplace-bottom-row">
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
                      <Icon size={18} />
                      {name}
                    </button>
                  ))}
                </div>

                <div className="marketplace-results-actions">
                  {hasActiveFilters && (
                    <button
                      type="button"
                      className="marketplace-reset-link"
                      onClick={() => {
                        setSearch('')
                        setCategory('Toutes')
                        setConditionFilter('Tous')
                        setMaxPriceFilter('')
                      }}
                    >
                      <RotateCcw size={14} />
                      Réinitialiser
                    </button>
                  )}
                  <p className="results-count">
                    {filteredProducts.length} annonce
                    {filteredProducts.length > 1 ? 's' : ''}
                  </p>
                </div>
              </div>
            </div>

            {loadingProducts ? (
              <div
                className="products-grid"
                aria-busy="true"
                aria-label="Chargement des annonces"
              >
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div className="product-skeleton" key={idx}>
                    <div className="skeleton-image" />
                    <div className="skeleton-body">
                      <div className="skeleton-line short" />
                      <div className="skeleton-line" />
                      <div className="skeleton-line medium" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredProducts.length > 0 ? (
              <div className="products-grid">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    id={product.id}
                    name={product.name}
                    price={product.price}
                    images={product.images}
                    category={product.category}
                    condition={product.condition}
                    seller={product.seller}
                    sellerRating={product.sellerRating}
                    sellerReviewCount={product.sellerReviewCount}
                    isOwnOffer={
                      currentUser !== null &&
                      product.sellerMatricule === currentUser.matricule
                    }
                    onView={handleViewProduct}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-marketplace">
                <p className="no-results">
                  Aucun article ne correspond à votre recherche.
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    className="secondary-action-btn"
                    onClick={() => {
                      setSearch('')
                      setCategory('Toutes')
                      setConditionFilter('Tous')
                      setMaxPriceFilter('')
                    }}
                  >
                    <RotateCcw size={16} />
                    Réinitialiser les filtres
                  </button>
                )}
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <div className="site-footer-brand">
            <div className="brand-icon footer-brand-icon">
              <GraduationCap size={20} />
            </div>
            <div>
              <strong>
                Stud<span>Hub</span>
              </strong>
              <p>La plateforme d'entraide et d'échange des étudiants ECAM.</p>
            </div>
          </div>

          <div className="site-footer-links">
            <button
              type="button"
              onClick={() => navigateTo('marketplace')}
            >
              Marketplace
            </button>
            <button
              type="button"
              onClick={() =>
                currentUser ? navigateTo('cours') : openAuth('login')
              }
            >
              Cours
            </button>
            <button
              type="button"
              onClick={() =>
                currentUser ? navigateTo('forum') : openAuth('login')
              }
            >
              Forum
            </button>
            <button
              type="button"
              onClick={() =>
                currentUser ? navigateTo('tutorat') : openAuth('login')
              }
            >
              Tutorat
            </button>
          </div>
        </div>
      </footer>
    </>
  )
}

export default App