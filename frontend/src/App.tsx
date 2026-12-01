import {
  Store, PlusCircle, Wallet as WalletIcon,
  User, LogIn, GraduationCap, Search,
  LayoutGrid, Laptop, BookOpen, Backpack,
  House, MessageCircle
} from 'lucide-react'
import Auth, { type LoggedUser } from './components/Auth'
import Profile from './components/Profile'
import Wallet from './components/Wallet'
import SellForm from './components/SellForm'
import Messages from './components/Messages'
import SellerProfile from './components/SellerProfile'
import type { Product } from './types/Product'
import type { Conversation } from './types/Message'
import ProductDetail from './components/ProductDetail'
import { useState } from 'react'
import ProductCard from './components/ProductCard'
import { products } from './data/products'
import { conversations as initialConversations } from './data/messages'
import './App.css'

function App() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('Toutes')
  const [sort, setSort] = useState('recent')
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null)
  const [allProducts, setAllProducts] = useState<Product[]>(products)
  const [selectedSeller, setSelectedSeller] = useState<string | null>(null)

  const [conversations, setConversations] =
    useState<Conversation[]>(initialConversations)

  const [selectedConversationId, setSelectedConversationId] =
    useState<number | null>(null)

  const [currentPage, setCurrentPage] = useState<
    'marketplace' | 'sell' | 'wallet' | 'profile' | 'auth' | 'messages' | 'seller'
  >('marketplace')

  const unreadCount = conversations.reduce(
    (total, conversation) =>
      total + conversation.messages.filter(
        (message) => message.sender === 'other' && !message.read
      ).length,
    0
  )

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

  function navigateTo(page: typeof currentPage) {
    setSelectedProductId(null)
    setCurrentPage(page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleViewProduct(id: number) {
    setCurrentPage('marketplace')
    setSelectedProductId(id)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleAddProduct(product: Product) {
    setAllProducts((previousProducts) => [
      product,
      ...previousProducts,
    ])

    setSelectedProductId(null)
    setCurrentPage('marketplace')
    setSearch('')
    setCategory('Toutes')
    setSort('recent')
  }

  function handleContactSeller(product: Product) {
    const existingConversation = conversations.find(
      (conversation) =>
        conversation.productId === product.id &&
        conversation.participant === product.seller
    )

    if (existingConversation) {
      handleSelectConversation(existingConversation.id)
    } else {
      const newConversation: Conversation = {
        id: Date.now(),
        participant: product.seller,
        productId: product.id,
        productName: product.name,
        productImage: product.image,
        messages: [],
      }

      setConversations((previous) => [
        newConversation,
        ...previous,
      ])

      setSelectedConversationId(newConversation.id)
    }

    navigateTo('messages')
  }

  function handleSelectConversation(id: number) {
    setSelectedConversationId(id)

    setConversations((previous) =>
      previous.map((conversation) =>
        conversation.id === id
          ? {
              ...conversation,
              messages: conversation.messages.map((message) => ({
                ...message,
                read: true,
              })),
            }
          : conversation
      )
    )
  }

  function handleSendMessage(
    conversationId: number,
    content: string
  ) {
    if (!content.trim()) return

    const timestamp = new Date().toLocaleTimeString('fr-BE', {
      hour: '2-digit',
      minute: '2-digit',
    })

    setConversations((previous) =>
      previous.map((conversation) =>
        conversation.id === conversationId
          ? {
              ...conversation,
              messages: [
                ...conversation.messages,
                {
                  id: Date.now(),
                  sender: 'me',
                  content: content.trim(),
                  timestamp,
                  read: true,
                },
              ],
            }
          : conversation
      )
    )
  }

  return (
    <>
      <header className="navbar">
        <div className="brand">
          <div className="brand-icon">
            <GraduationCap size={28} />
          </div>
          <h1>Stud<span>Hub</span></h1>
        </div>

        <nav aria-label="Navigation principale">
          <a
            href="#marketplace"
            className={currentPage === 'marketplace' ? 'active' : ''}
            onClick={(event) => {
              event.preventDefault()
              navigateTo('marketplace')
            }}
          >
            <Store size={20} /> Marketplace
          </a>

          <a
            href="#vendre"
            className={`sell-nav-button ${
              currentPage === 'sell' ? 'active' : ''
            }`}
            onClick={(event) => {
              event.preventDefault()
              navigateTo('sell')
            }}
          >
            <PlusCircle size={20} /> Vendre
          </a>

          <a
            href="#tokens"
            className={currentPage === 'wallet' ? 'active' : ''}
            onClick={(event) => {
              event.preventDefault()
              navigateTo('wallet')
            }}
          >
            <WalletIcon size={20} /> Mes tokens
          </a>

          <a
            href="#messages"
            className={currentPage === 'messages' ? 'active' : ''}
            onClick={(event) => {
              event.preventDefault()
              navigateTo('messages')
            }}
          >
            <MessageCircle size={20} /> Messages

            {unreadCount > 0 && (
              <span className="nav-message-badge">
                {unreadCount}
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
            <User size={20} /> Mon profil
          </a>

          <a
            href="#connexion"
            className={currentPage === 'auth' ? 'active' : ''}
            onClick={(event) => {
              event.preventDefault()
              navigateTo('auth')
            }}
          >
            <LogIn size={20} /> Connexion
          </a>
        </nav>
      </header>

      <main>
        {currentPage === 'marketplace' && !selectedProduct && (
          <section className="welcome">
            <h2>Bienvenue sur StudHub</h2>

            <p>
              La marketplace des étudiants ECAM.
              Achète et vends des articles grâce à notre système de tokens.
            </p>

            <a className="welcome-button" href="#marketplace">
              Découvrir les annonces
            </a>
          </section>
        )}

        {currentPage === 'sell' ? (
          <SellForm
            onSubmit={handleAddProduct}
            onCancel={() => setCurrentPage('marketplace')}
          />
        ) : currentPage === 'wallet' ? (
          <Wallet />
        ) : currentPage === 'profile' ? (
          <Profile />
        ) : currentPage === 'auth' ? (
          <Auth onBack={() => setCurrentPage('marketplace')} onSuccess={(user: LoggedUser) => { localStorage.setItem('studhub_user', JSON.stringify(user)); setCurrentPage('marketplace'); }} />
        ) : currentPage === 'messages' ? (
          <Messages
            conversations={conversations}
            selectedId={selectedConversationId}
            onSelect={handleSelectConversation}
            onSend={handleSendMessage}
          />
        ) : currentPage === 'seller' && selectedSeller ? (
          <SellerProfile
            seller={selectedSeller}
            products={allProducts}
            onBack={() => setCurrentPage('marketplace')}
            onViewProduct={handleViewProduct}
          />
        ) : selectedProduct ? (
          <ProductDetail
            product={selectedProduct}
            onContactSeller={() => handleContactSeller(selectedProduct)}
            onSellerClick={(seller) => {
              setSelectedSeller(seller)
              setCurrentPage('seller')
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            onBack={() => {
              setSelectedProductId(null)
              setCurrentPage('marketplace')
            }}
          />
        ) : (
          <section className="marketplace" id="marketplace">
            <h2>Annonces récentes</h2>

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
                    className={`category-button ${
                      category === name ? 'selected' : ''
                    }`}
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

            {filteredProducts.length > 0 ? (
              <div className="products-grid">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    id={product.id}
                    name={product.name}
                    price={product.price}
                    image={product.image}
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
