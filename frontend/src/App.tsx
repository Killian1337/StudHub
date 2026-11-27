import { Store, PlusCircle, Wallet as WalletIcon, User, LogIn, GraduationCap, Search, LayoutGrid, Laptop, BookOpen, Backpack, House } from 'lucide-react'
import Auth from './components/Auth'
import Profile from './components/Profile'
import Wallet from './components/Wallet'
import SellForm from './components/SellForm'
import type { Product } from './types/Product'
import ProductDetail from './components/ProductDetail'
import SellerProfile from './components/SellerProfile'
import { useState } from 'react'
import ProductCard from './components/ProductCard'
import { products } from './data/products'
import './App.css'

function App() {
  const [search, setSearch] = useState('')
const [category, setCategory] = useState('Toutes')
const [sort, setSort] = useState('recent')
const [selectedProductId, setSelectedProductId] = useState<number | null>(null)
const [allProducts, setAllProducts] = useState<Product[]>(products)
const [selectedSeller, setSelectedSeller] = useState<string | null>(null)
const [currentPage, setCurrentPage] = useState<
  'marketplace' | 'sell' | 'wallet' | 'profile' | 'auth' | 'seller'
>('marketplace')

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
    className={`sell-nav-button ${currentPage === 'sell' ? 'active' : ''}`}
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
  <Auth
    onBack={() => setCurrentPage('marketplace')}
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
      {filteredProducts.length} annonce{filteredProducts.length > 1 ? 's' : ''}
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