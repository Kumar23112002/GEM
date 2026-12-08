import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import ProductCard from '../components/common/ProductCard';
import { useCurrency } from '../context/CurrencyContext';
import { api } from '../services/api';
import { colors } from '../theme/colors';

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { formatPrice } = useCurrency();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters state
  const queryParam = searchParams.get('q') || '';
  const catParam = searchParams.get('cat') || 'all';

  const [selectedCategory, setSelectedCategory] = useState(catParam);
  const [searchQuery, setSearchQuery] = useState(queryParam);
  const [maxPrice, setMaxPrice] = useState(400000);
  const [minRating, setMinRating] = useState(0);
  const [selectedPackSizes, setSelectedPackSizes] = useState([]);
  const [selectedProductFilter, setSelectedProductFilter] = useState('all');
  const [selectedSeller, setSelectedSeller] = useState('all');
  const [sortBy, setSortBy] = useState('featured');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [desktopFiltersOpen, setDesktopFiltersOpen] = useState(true);

  const availablePackSizes = useMemo(() => {
    const set = new Set(['1kg', '2kg', '5kg', '10kg']);
    products.forEach((p) => {
      if (p.packSizes) {
        String(p.packSizes).split(',').forEach((s) => {
          const clean = s.trim();
          if (clean) set.add(clean);
        });
      }
    });
    return Array.from(set);
  }, [products]);

  const availableSellers = useMemo(() => {
    const set = new Set();
    products.forEach((p) => {
      const brandOrSeller = (p.brand || p.seller || '').trim();
      if (brandOrSeller) set.add(brandOrSeller);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [products]);

  const availableProductTitles = useMemo(() => {
    const set = new Set();
    products.forEach((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return;
      if (p.title && p.title.trim()) set.add(p.title.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [products, selectedCategory]);

  useEffect(() => {
    setSelectedCategory(searchParams.get('cat') || 'all');
    setSearchQuery(searchParams.get('q') || '');
  }, [searchParams]);

  useEffect(() => {
    async function load() {
      try {
        const data = await api.getProducts();
        setProducts(data);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        // Search term match
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matchTitle = p.title.toLowerCase().includes(q);
          const matchCat = (p.categoryName || '').toLowerCase().includes(q);
          const matchDesc = (p.description || '').toLowerCase().includes(q);
          if (!matchTitle && !matchCat && !matchDesc) return false;
        }

        // Category match
        if (selectedCategory !== 'all') {
          if (p.category !== selectedCategory) return false;
        }

        // Price match
        if (p.price > maxPrice) return false;

        // Rating match
        if (minRating > 0 && p.rating < minRating) return false;

        // Pack Size match (for retail)
        if (selectedPackSizes.length > 0) {
          const pSizes = String(p.packSizes || '').toLowerCase();
          const hasMatch = selectedPackSizes.some((sz) => pSizes.includes(sz.toLowerCase()));
          if (!hasMatch) return false;
        }

        // Product-wise match
        if (selectedProductFilter !== 'all' && (p.title || '').trim() !== selectedProductFilter) {
          return false;
        }

        // Seller / Brand match
        if (selectedSeller !== 'all' && (p.brand || p.seller || '').trim() !== selectedSeller) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price-low') return a.price - b.price;
        if (sortBy === 'price-high') return b.price - a.price;
        if (sortBy === 'rating') return b.rating - a.rating;
        return a.id - b.id; // featured default
      });
  }, [products, searchQuery, selectedCategory, maxPrice, minRating, selectedPackSizes, selectedProductFilter, selectedSeller, sortBy]);

  const handleCategorySelect = (cat) => {
    setSelectedCategory(cat);
    setSelectedProductFilter('all');
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (cat === 'all') next.delete('cat');
      else next.set('cat', cat);
      return next;
    });
  };

  const resetFilters = () => {
    setSelectedCategory('all');
    setSearchQuery('');
    setMaxPrice(400000);
    setMinRating(0);
    setSelectedPackSizes([]);
    setSelectedProductFilter('all');
    setSelectedSeller('all');
    setSortBy('featured');
    setSearchParams({});
  };

  return (
    <div className="d-flex flex-column min-vh-100" style={{ backgroundColor: colors.lightBg }}>
      <Navbar />

      {/* Breadcrumbs */}
      <div className="border-bottom py-2 bg-white" style={{ borderColor: colors.border }}>
        <div className="container small text-muted">
          <Link to="/" className="text-decoration-none text-muted">Home</Link>
          <span className="mx-2">›</span>
          <span style={{ color: colors.darkBlue }}>Catalog & Search</span>
          {searchQuery && (
            <>
              <span className="mx-2">›</span>
              <span className="fw-semibold text-success">"{searchQuery}"</span>
            </>
          )}
        </div>
      </div>

      <style>{`
        @media (min-width: 992px) {
          .search-layout-sidebar {
            position: sticky;
            top: 96px;
            align-self: flex-start;
            max-height: calc(100vh - 115px);
            overflow-y: auto;
          }
          .search-products-pane {
            max-height: calc(100vh - 205px);
            overflow-y: auto;
            overflow-x: hidden;
            padding-right: 6px;
          }
        }
      `}</style>
      <div className="container py-4">
        <div className="row g-4 align-items-start">
          {/* Desktop Filter Sidebar (Fixed / Non-scrolling with Products) */}
          {desktopFiltersOpen && (
            <aside className="col-12 col-lg-3 d-none d-lg-block search-layout-sidebar">
              <div className="card border-0 shadow-sm rounded-3 p-4" style={{ backgroundColor: colors.white }}>
                <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
                  <h5 className="fw-bold mb-0" style={{ color: colors.darkBlue, fontSize: '16px' }}>
                    <i className="fas fa-sliders-h me-2 text-success"></i> Filters
                  </h5>
                  <div className="d-flex align-items-center gap-2">
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="btn btn-link text-decoration-none p-0 small text-danger"
                    >
                      Reset All
                    </button>
                    <button
                      type="button"
                      onClick={() => setDesktopFiltersOpen(false)}
                      className="btn btn-sm btn-link text-muted p-0 text-decoration-none shadow-none ms-1"
                      title="Hide Filters Sidebar"
                    >
                      <i className="fas fa-chevron-left"></i>
                    </button>
                  </div>
                </div>

              {/* Categories */}
              <div className="mb-4">
                <h6 className="fw-bold mb-2 small text-uppercase" style={{ color: colors.textDark }}>
                  Categories
                </h6>
                <div className="d-flex flex-column gap-1">
                  {[
                    { id: 'all', label: 'All Products' },
                    { id: 'retail', label: 'Retail Products (Fixed Price)' },
                    { id: 'soft', label: 'Soft Commodities (RFQ)' },
                    { id: 'hard', label: 'Hard Commodities (RFQ)' },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleCategorySelect(cat.id)}
                      className={`btn btn-sm text-start border-0 py-2 px-2 rounded-2 ${
                        selectedCategory === cat.id ? 'fw-bold' : 'text-muted'
                      }`}
                      style={{
                        backgroundColor: selectedCategory === cat.id ? colors.primarySubtle : 'transparent',
                        color: selectedCategory === cat.id ? colors.primary : colors.textBody,
                        fontSize: '13px',
                      }}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Price Filter */}
              <div className="mb-4">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <h6 className="fw-bold mb-0 small text-uppercase" style={{ color: colors.textDark }}>
                    {selectedCategory === 'soft' || selectedCategory === 'hard' ? 'Max Target Budget' : 'Max Price'}
                  </h6>
                  <span className="small fw-bold" style={{ color: colors.primary }}>
                    {formatPrice(maxPrice)}
                  </span>
                </div>
                <input
                  type="range"
                  className="form-range"
                  min="50"
                  max="400000"
                  step="500"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                />
                <div className="d-flex justify-content-between text-muted small" style={{ fontSize: '11px' }}>
                  <span>₹50</span>
                  <span>₹4,00,000</span>
                </div>
              </div>

              {/* Rating Filter */}
              <div className="mb-4">
                <h6 className="fw-bold mb-2 small text-uppercase" style={{ color: colors.textDark }}>
                  Minimum Rating
                </h6>
                <div className="d-flex flex-column gap-2 small">
                  {[4, 3, 2].map((r) => (
                    <label key={r} className="d-flex align-items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="rating"
                        checked={minRating === r}
                        onChange={() => setMinRating(r)}
                        className="form-check-input"
                      />
                      <span>{r} Stars & above</span>
                    </label>
                  ))}
                  <label className="d-flex align-items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="rating"
                      checked={minRating === 0}
                      onChange={() => setMinRating(0)}
                      className="form-check-input"
                    />
                    <span>All ratings</span>
                  </label>
                </div>
              </div>

              {/* Retail Pack Size Filter */}
              {(selectedCategory === 'retail' || selectedCategory === 'all') && (
                <div className="mb-4">
                  <h6 className="fw-bold mb-2 small text-uppercase" style={{ color: colors.textDark }}>
                    Pack Size (Retail)
                  </h6>
                  <div className="d-flex flex-wrap gap-1.5">
                    {availablePackSizes.slice(0, 8).map((size) => {
                      const active = selectedPackSizes.includes(size);
                      return (
                        <button
                          key={size}
                          type="button"
                          onClick={() =>
                            setSelectedPackSizes((prev) =>
                              prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]
                            )
                          }
                          className={`btn btn-sm py-1 px-2 border ${active ? 'btn-success text-white fw-semibold' : 'btn-light text-dark'}`}
                          style={{ fontSize: '11.5px' }}
                        >
                          {size}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Product-wise Filter */}
              {availableProductTitles.length > 0 && (
                <div className="mb-3">
                  <h6 className="fw-bold mb-2 small text-uppercase" style={{ color: colors.textDark }}>
                    Product Filter
                  </h6>
                  <select
                    className="form-select form-select-sm shadow-none"
                    value={selectedProductFilter}
                    onChange={(e) => setSelectedProductFilter(e.target.value)}
                  >
                    <option value="all">All Products</option>
                    {availableProductTitles.map((title) => (
                      <option key={title} value={title}>{title}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Brand / Supplier Filter */}
              {availableSellers.length > 0 && (
                <div className="mb-2">
                  <h6 className="fw-bold mb-2 small text-uppercase" style={{ color: colors.textDark }}>
                    Brand Filter
                  </h6>
                  <select
                    className="form-select form-select-sm shadow-none"
                    value={selectedSeller}
                    onChange={(e) => setSelectedSeller(e.target.value)}
                  >
                    <option value="all">All Brands & Mills</option>
                    {availableSellers.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </aside>
          )}

          {/* Main Products Grid */}
          <main className={desktopFiltersOpen ? "col-12 col-lg-9" : "col-12"}>
            {/* Control Bar */}
            <div
              className="card border-0 shadow-sm rounded-3 p-3 mb-4 d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-3"
              style={{ backgroundColor: colors.white }}
            >
              <div>
                <h5 className="fw-bold mb-0" style={{ color: colors.darkBlue, fontSize: '18px' }}>
                  {filteredProducts.length} Results Found
                </h5>
                <span className="small text-muted">
                  Showing verified items matching your trade criteria
                </span>
              </div>

              <div className="d-flex align-items-center justify-content-between justify-content-sm-end w-100 w-sm-auto gap-2">
                {/* Desktop Filter Toggle */}
                <button
                  type="button"
                  className="btn btn-outline-secondary d-none d-lg-flex align-items-center gap-1.5 btn-sm text-nowrap shadow-none"
                  onClick={() => setDesktopFiltersOpen(!desktopFiltersOpen)}
                  title={desktopFiltersOpen ? 'Hide Filters Sidebar' : 'Show Filters Sidebar'}
                >
                  <i className={`fas ${desktopFiltersOpen ? 'fa-sliders-h text-success' : 'fa-filter'}`}></i>
                  <span>{desktopFiltersOpen ? 'Hide Filters' : 'Show Filters'}</span>
                </button>

                {/* Mobile Filter Toggle */}
                <button
                  type="button"
                  className="btn btn-outline-secondary d-lg-none btn-sm text-nowrap"
                  onClick={() => setMobileFilterOpen(!mobileFilterOpen)}
                >
                  <i className="fas fa-filter me-1"></i> Filter
                </button>

                {/* Sort selector */}
                <div className="d-flex align-items-center gap-2 flex-grow-1 flex-sm-grow-0">
                  <span className="small text-muted d-none d-sm-inline text-nowrap">Sort by:</span>
                  <select
                    className="form-select form-select-sm shadow-none w-100"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    style={{ minWidth: '140px', borderColor: colors.border }}
                  >
                    <option value="featured">Featured / Default</option>
                    <option value="price-low">Price: Low to High</option>
                    <option value="price-high">Price: High to Low</option>
                    <option value="rating">Highest Rated</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Mobile Filter Drawer */}
            {mobileFilterOpen && (
              <div
                className="card border-0 shadow-sm rounded-3 p-3 mb-4 d-lg-none"
                style={{ backgroundColor: colors.surfaceBg }}
              >
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h6 className="fw-bold mb-0">Refine Search</h6>
                  <button
                    type="button"
                    className="btn btn-close btn-sm shadow-none"
                    onClick={() => setMobileFilterOpen(false)}
                  ></button>
                </div>
                <div className="d-flex flex-wrap gap-2 mb-3">
                  {[
                    { id: 'all', label: 'ALL' },
                    { id: 'retail', label: 'RETAIL' },
                    { id: 'soft', label: 'SOFT (RFQ)' },
                    { id: 'hard', label: 'HARD (RFQ)' },
                  ].map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleCategorySelect(c.id)}
                      className={`btn btn-sm ${selectedCategory === c.id ? 'btn-success text-white' : 'btn-white'}`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
                <div className="mb-2">
                  <label className="small fw-semibold">Max Price: {formatPrice(maxPrice)}</label>
                  <input
                    type="range"
                    className="form-range"
                    min="50"
                    max="400000"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                  />
                </div>
                <div className="row g-2 mb-2">
                  <div className="col-6">
                    <label className="small fw-semibold">Product Filter</label>
                    <select
                      className="form-select form-select-sm shadow-none"
                      value={selectedProductFilter}
                      onChange={(e) => setSelectedProductFilter(e.target.value)}
                    >
                      <option value="all">All Products</option>
                      {availableProductTitles.map((title) => (
                        <option key={title} value={title}>{title}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-6">
                    <label className="small fw-semibold">Brand Filter</label>
                    <select
                      className="form-select form-select-sm shadow-none"
                      value={selectedSeller}
                      onChange={(e) => setSelectedSeller(e.target.value)}
                    >
                      <option value="all">All Brands</option>
                      {availableSellers.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-success btn-sm w-100 mt-2"
                  onClick={() => setMobileFilterOpen(false)}
                >
                  Apply Filters
                </button>
              </div>
            )}

            {/* Independently Scrollable Products Container */}
            <div className="search-products-pane">
            {/* Grid */}
            {loading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-success" role="status"></div>
                <p className="mt-2 text-muted small">Loading marketplace catalog...</p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div
                className="card border-0 shadow-sm rounded-3 p-5 text-center"
                style={{ backgroundColor: colors.white }}
              >
                <i className="fas fa-search fs-1 text-muted mb-3"></i>
                <h4 className="fw-bold mb-2" style={{ color: colors.darkBlue }}>
                  No Products Match Your Criteria
                </h4>
                <p className="text-muted small mb-4" style={{ maxWidth: '400px', margin: '0 auto' }}>
                  Try adjusting your filters, clearing your search query, or checking commodity categories.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="btn btn-success px-4 py-2"
                    style={{ backgroundColor: colors.primary }}
                  >
                    Reset All Filters
                  </button>
                </div>
              </div>
            ) : (
              <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 g-3">
                {filteredProducts.map((product) => (
                  <div key={product.id} className="col">
                    <ProductCard product={product} />
                  </div>
                ))}
              </div>
            )}
            </div>
          </main>
        </div>
      </div>

      <Footer />
    </div>
  );
}
