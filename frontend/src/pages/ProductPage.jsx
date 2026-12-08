import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import Modal from '../components/common/Modal';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import { api } from '../services/api';
import { colors } from '../theme/colors';

export default function ProductPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { addToCart, showToast } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();
  const { currentUser } = useAuth();
  const { formatPrice, currentCurrency } = useCurrency();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedImg, setSelectedImg] = useState('');
  const [selectedPackSize, setSelectedPackSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState('desc');

  // RFQ Modal state
  const [rfqModalOpen, setRfqModalOpen] = useState(false);
  const [rfqQty, setRfqQty] = useState('1000');
  const [rfqUnit, setRfqUnit] = useState('Metric Tons');
  const [rfqGrade, setRfqGrade] = useState('Grade A / Premium');
  const [rfqDeliveryLocation, setRfqDeliveryLocation] = useState('');
  const [rfqDeliveryDate, setRfqDeliveryDate] = useState('');
  const [rfqPackaging, setRfqPackaging] = useState('25 KG / 50 KG Export Bags');
  const [rfqTargetPrice, setRfqTargetPrice] = useState('');
  const [rfqNotes, setRfqNotes] = useState('');

  // Direct Negotiation Modal state
  const [negotiateModalOpen, setNegotiateModalOpen] = useState(false);
  const [negTargetPrice, setNegTargetPrice] = useState('');
  const [negQty, setNegQty] = useState('');
  const [negNotes, setNegNotes] = useState('');

  // Reviews & Media Uploads state
  const [reviewsList, setReviewsList] = useState([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewName, setReviewName] = useState(currentUser?.name || '');
  const [reviewLocation, setReviewLocation] = useState(currentUser?.city ? `${currentUser.city}, ${currentUser.country || 'India'}` : '');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewImages, setReviewImages] = useState([]);
  const [uploadingReviewImgs, setUploadingReviewImgs] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setReviewName((prev) => prev || currentUser.name || '');
      setReviewLocation((prev) => prev || (currentUser.city ? `${currentUser.city}, ${currentUser.country || 'India'}` : ''));
    }
  }, [currentUser]);

  useEffect(() => {
    async function loadProduct() {
      try {
        const [p, revs] = await Promise.all([
          api.getProductById(id),
          api.getProductReviews(id),
        ]);
        if (p) {
          setProduct(p);
          setSelectedImg(p.img);
          if (p.packSizes) {
            const sizes = p.packSizes.split(',').map((s) => s.trim()).filter(Boolean);
            if (sizes.length > 0) {
              setSelectedPackSize(sizes[0]);
            }
          }
        }
        setReviewsList(Array.isArray(revs) ? revs : []);
      } finally {
        setLoading(false);
      }
    }
    loadProduct();
  }, [id]);

  useEffect(() => {
    if (location.search.includes('action=rfq') && product) {
      setRfqModalOpen(true);
    }
  }, [location.search, product]);

  if (loading) {
    return (
      <div className="d-flex flex-column min-vh-100" style={{ backgroundColor: colors.lightBg }}>
        <Navbar />
        <div className="container py-5 text-center flex-grow-1">
          <div className="spinner-border text-success" role="status"></div>
          <p className="mt-2 text-muted">Loading product specifications...</p>
        </div>
        <Footer />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="d-flex flex-column min-vh-100" style={{ backgroundColor: colors.lightBg }}>
        <Navbar />
        <div className="container py-5 text-center flex-grow-1">
          <h2 className="fw-bold mb-3" style={{ color: colors.darkBlue }}>Product Not Found</h2>
          <p className="text-muted mb-4">The item you are looking for is unavailable or has been archived.</p>
          <Link to="/search" className="btn btn-success px-4" style={{ backgroundColor: colors.primary }}>
            Browse Catalog
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  const isCommodity =
    product?.category === 'soft' ||
    product?.category === 'hard' ||
    String(product?.category || '').toLowerCase().includes('soft') ||
    String(product?.category || '').toLowerCase().includes('hard');

  const discount =
    product?.discount !== undefined && product?.discount !== null
      ? product.discount
      : (product?.oldPrice && product?.oldPrice > product?.price
          ? Math.round((1 - product.price / product.oldPrice) * 100)
          : 0);

  const isAdminUser = (currentUser?.role || '').toLowerCase() === 'admin';

  const handleAddToCart = () => {
    if (isAdminUser) {
      showToast('Admin accounts cannot add items or place orders.', 'warning');
      return;
    }
    addToCart(product, quantity, selectedPackSize || undefined);
  };

  const handleBuyNow = () => {
    if (isAdminUser) {
      showToast('Admin accounts cannot place orders.', 'warning');
      return;
    }
    addToCart(product, quantity, selectedPackSize || undefined);
    navigate('/cart');
  };

  const submitRfq = async (e) => {
    e.preventDefault();
    if (isAdminUser) {
      showToast('Admin accounts cannot place orders or submit RFQs.', 'warning');
      return;
    }
    if (!currentUser) {
      showToast('Please sign in to submit a bulk commodity RFQ.', 'warning');
      navigate(`/login?redirect=/product/${id}`);
      return;
    }
    await api.createRFQ({
      productId: product.id,
      product: product.title,
      qty: `${rfqQty} ${rfqUnit}`,
      grade: rfqGrade,
      deliveryLocation: rfqDeliveryLocation || currentUser.city || 'Hyderabad / Mundra Port',
      requiredDeliveryDate: rfqDeliveryDate || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      packaging: rfqPackaging,
      currency: currentCurrency?.code || product.currency || 'AED',
      yourTarget: rfqTargetPrice ? `${currentCurrency?.symbol || '₹'}${rfqTargetPrice}` : 'Market Best',
      seller: product.seller || 'Punjab Agro Mills',
      sellerId: product.sellerId || 'U-1002',
      sellerEmail: product.sellerEmail || 'seller@goeazymart.com',
      buyerId: currentUser.id ? String(currentUser.id) : '',
      buyerEmail: currentUser.email || '',
      company: currentUser.company || currentUser.name || 'My Trading Co',
      buyer: currentUser.name || 'Me',
      country: currentUser.country || 'India',
      notes: rfqNotes
    });
    setRfqModalOpen(false);
    showToast(`Bulk RFQ for ${rfqQty} ${rfqUnit} submitted successfully!`);
    navigate('/buyer-dashboard?tab=rfqs');
  };

  const handleOpenNegotiateModal = () => {
    if (isAdminUser) {
      showToast('Admin accounts cannot initiate trade orders or negotiations.', 'warning');
      return;
    }
    if (!currentUser) {
      navigate(`/login?redirect=/product/${id}`);
      return;
    }
    setNegQty(product.moq || '100 Metric Tons');
    setNegTargetPrice(product.price ? `${currentCurrency?.symbol || '₹'}${product.price}` : '');
    setNegNotes('');
    setNegotiateModalOpen(true);
  };

  const submitDirectNegotiation = async (e) => {
    e.preventDefault();
    if (isAdminUser) {
      showToast('Admin accounts cannot place orders or negotiations.', 'warning');
      return;
    }
    if (!currentUser) {
      navigate(`/login?redirect=/product/${id}`);
      return;
    }

    const created = await api.createNegotiation({
      seller: product.seller || 'Punjab Agro Mills',
      sellerAvatar: 'https://randomuser.me/api/portraits/men/32.jpg',
      company: `${product.seller || 'Supplier'} Enterprises`,
      buyer: currentUser.name || 'Goeazymart Buyer',
      buyerCompany: currentUser.company || 'Commercial Procurement',
      country: currentUser.country || 'India',
      product: product.title,
      qty: negQty || product.moq || '100 Metric Tons',
      currentOffer: product.price ? `${currentCurrency?.symbol || '₹'}${product.price}` : 'Market Best',
      yourOffer: negTargetPrice || 'Market Best',
      status: 'active',
      online: true,
      lastMessage: negNotes || `Initial counter-offer proposal: ${negTargetPrice} for ${negQty}`,
      lastTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });

    setNegotiateModalOpen(false);
    showToast(`Direct negotiation initiated with ${product.seller || 'Supplier'}!`);
    navigate(`/buyer-dashboard?tab=negotiations&negId=${created.id}`);
  };

  const handleReviewPhotosUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingReviewImgs(true);
    try {
      const uploaded = [];
      for (const file of files.slice(0, 4)) {
        try {
          const cloudRes = await api.uploadImage(file);
          if (cloudRes?.url) {
            uploaded.push(cloudRes.url);
            continue;
          }
        } catch (err) {
          // fallback below
        }
        if (file.size <= 1.5 * 1024 * 1024) {
          const dataUrl = await new Promise((resolve) => {
            const r = new FileReader();
            r.onload = () => resolve(r.result);
            r.readAsDataURL(file);
          });
          if (dataUrl) uploaded.push(dataUrl);
        }
      }
      if (uploaded.length > 0) {
        setReviewImages((prev) => [...prev, ...uploaded].slice(0, 4));
      }
    } finally {
      setUploadingReviewImgs(false);
      e.target.value = '';
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (isAdminUser) {
      showToast('Admin accounts cannot submit product reviews.', 'warning');
      return;
    }
    if (!reviewComment.trim()) {
      showToast('Please write your review comment.', 'warning');
      return;
    }
    setSubmittingReview(true);
    try {
      const saved = await api.addProductReview(product.id, {
        reviewerName: reviewName.trim() || currentUser?.name || 'Verified Buyer',
        reviewerEmail: currentUser?.email || '',
        reviewerLocation: reviewLocation.trim() || 'India',
        rating: reviewRating,
        comment: reviewComment.trim(),
        images: reviewImages,
      });
      const updatedReviews = [saved, ...reviewsList];
      setReviewsList(updatedReviews);
      const avg = updatedReviews.reduce((acc, r) => acc + Number(r.rating || 5), 0) / updatedReviews.length;
      setProduct((prev) => ({
        ...prev,
        reviews: updatedReviews.length,
        rating: Math.round(avg * 10) / 10,
      }));
      setReviewComment('');
      setReviewImages([]);
      setReviewRating(5);
      showToast('Your review and photos have been posted!', 'success');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="d-flex flex-column min-vh-100" style={{ backgroundColor: colors.lightBg }}>
      <Navbar />

      {/* Breadcrumbs */}
      <div className="border-bottom py-2 bg-white" style={{ borderColor: colors.border }}>
        <div className="container small text-muted">
          <Link to="/" className="text-decoration-none text-muted">Home</Link>
          <span className="mx-2">›</span>
          <Link to={`/search?cat=${product.category}`} className="text-decoration-none text-muted">
            {product.categoryName || 'Catalog'}
          </Link>
          <span className="mx-2">›</span>
          <span style={{ color: colors.darkBlue }} className="fw-semibold text-truncate">
            {product.title}
          </span>
        </div>
      </div>

      <main className="container py-4 flex-grow-1">
        {/* Main PDP Grid */}
        <div className="card border-0 shadow-sm rounded-4 p-4 p-md-5 mb-4" style={{ backgroundColor: colors.white }}>
          <div className="row g-4 g-lg-5">
            {/* Gallery Column */}
            <div className="col-12 col-md-5">
              <div
                className="position-relative d-flex align-items-center justify-content-center p-3 rounded-4 mb-3"
                style={{ backgroundColor: '#f8fafc', height: 'clamp(260px, 45vw, 360px)', border: `1px solid ${colors.border}` }}
              >
                {!isCommodity && discount > 0 && (
                  <span
                    className="position-absolute badge rounded-pill px-3 py-2 shadow-sm"
                    style={{
                      top: '16px',
                      left: '16px',
                      backgroundColor: '#ef4444',
                      color: '#ffffff',
                      fontSize: '13px',
                      fontWeight: '700',
                      zIndex: 2,
                      letterSpacing: '0.4px',
                    }}
                  >
                    {discount}% OFF
                  </span>
                )}
                <img
                  src={selectedImg || product.img}
                  alt={product.title}
                  className="img-fluid"
                  style={{ maxHeight: '100%', objectFit: 'contain' }}
                />
              </div>

              {/* Thumbnails */}
              <div className="d-flex gap-2 overflow-auto pb-1">
                {[product.img, product.img, product.img].map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="p-1 rounded-3 border bg-white cursor-pointer"
                    style={{
                      width: '64px',
                      height: '64px',
                      borderColor: selectedImg === img ? colors.primary : colors.border,
                      outline: 'none',
                    }}
                    onClick={() => setSelectedImg(img)}
                  >
                    <img src={img} alt="" className="w-100 h-100 object-fit-contain" />
                  </button>
                ))}
              </div>
            </div>

            {/* Product Meta Column */}
            <div className="col-12 col-md-7">
              <span
                className="badge mb-2"
                style={{
                  backgroundColor: product.category === 'soft' ? colors.primarySoft : colors.infoLight,
                  color: product.category === 'soft' ? colors.primary : colors.info,
                  fontSize: '12px',
                }}
              >
                {product.categoryName || 'Marketplace Item'}
              </span>

              <h1 className="fw-bold mb-2" style={{ color: colors.darkBlue, fontSize: '26px' }}>
                {product.title}
              </h1>

              {/* Ratings & SKU */}
              <div className="d-flex flex-wrap align-items-center gap-3 small text-muted mb-3 pb-3 border-bottom">
                <div className="d-flex align-items-center gap-1 text-warning">
                  <i className="fas fa-star"></i>
                  <span className="fw-bold text-dark">{product.rating}</span>
                  <span className="text-muted">({product.reviews} reviews)</span>
                </div>
                <span>•</span>
                <div>SKU: <span className="fw-semibold text-dark">{product.sku || 'GEM-PROD-01'}</span></div>
                <span>•</span>
                <div className="text-success fw-semibold">
                  <i className="fas fa-check-circle me-1"></i> In Stock ({product.stock} units)
                </div>
              </div>

              {/* Price or RFQ Information */}
              {isCommodity ? (
                <div className="p-3 p-sm-4 rounded-4 mb-4 border border-success-subtle bg-light">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                    <div>
                      <span className="badge bg-success text-white mb-2 px-2 py-1" style={{ fontSize: '11px' }}>
                        <i className="fas fa-boxes me-1"></i> B2B Wholesale Commodity
                      </span>
                      <h2 className="fw-bold mb-1 text-success" style={{ fontSize: 'clamp(22px, 4vw, 30px)' }}>
                        Price on Request (RFQ)
                      </h2>
                    </div>
                    <span className="badge bg-white text-dark border px-3 py-2 fw-semibold shadow-sm align-self-start">
                      Minimum Order (MOQ): {product.moq || '1 MT'}
                    </span>
                  </div>
                  <p className="small text-muted mb-0" style={{ lineHeight: '1.6' }}>
                    Commodities are quoted on a bulk tender basis. Final contract pricing depends on tonnage, delivery port (CIF/FOB), packaging specifications, and lab inspection requirements.
                  </p>
                </div>
              ) : (
                <div className="d-flex align-items-baseline gap-3 mb-3">
                  <span className="fw-bold" style={{ fontSize: '32px', color: colors.primary }}>
                    {formatPrice(product.price, product.currency)}
                  </span>
                  {product.oldPrice && product.oldPrice > product.price && (
                    <span className="text-decoration-line-through text-muted" style={{ fontSize: '18px' }}>
                      {formatPrice(product.oldPrice, product.currency)}
                    </span>
                  )}
                  {discount > 0 && (
                    <span
                      className="badge py-2 px-3 fw-bold"
                      style={{ backgroundColor: colors.dangerLight, color: colors.danger, fontSize: '13px' }}
                    >
                      {discount}% OFF
                    </span>
                  )}
                </div>
              )}

              <p className="text-muted small mb-4" style={{ lineHeight: '1.6' }}>
                {product.description || 'Premium quality export-grade product sourced directly from verified mills and authorized stockists. Fully compliant with international quality standards.'}
              </p>

              {/* Customized Pack Sizes Selector for Retail */}
              {!isCommodity && product.packSizes && (
                <div className="mb-4 p-3 bg-light rounded-3 border">
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <span className="small fw-bold text-dark">
                      Select Pack Size: <span className="text-success fw-bold ms-1">{selectedPackSize}</span>
                    </span>
                    <span className="badge bg-white text-muted border small">Custom Sizes</span>
                  </div>
                  <div className="d-flex flex-wrap gap-2">
                    {product.packSizes.split(',').map((sizeStr, idx) => {
                      const size = sizeStr.trim();
                      if (!size) return null;
                      const isSelected = selectedPackSize === size;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedPackSize(size)}
                          className={`btn btn-sm ${isSelected ? 'btn-success text-white fw-bold shadow-sm' : 'btn-outline-secondary'}`}
                          style={{
                            padding: '6px 14px',
                            borderRadius: '20px',
                            fontSize: '13px',
                            borderColor: isSelected ? colors.primary : '#d1d5db',
                            backgroundColor: isSelected ? colors.primary : '#ffffff',
                          }}
                        >
                          {isSelected && <i className="fas fa-check-circle me-1 small"></i>}
                          {size}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Actions: RFQ for commodities, Add to Cart for retail */}
              {isCommodity ? (
                <div className="d-flex flex-wrap align-items-center gap-2 gap-sm-3 mb-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (isAdminUser) {
                        showToast('Admin accounts cannot place orders or submit RFQs.', 'warning');
                        return;
                      }
                      setRfqModalOpen(true);
                    }}
                    className="btn text-white px-4 py-3 fw-bold d-flex align-items-center justify-content-center gap-2 flex-grow-1 shadow-sm"
                    style={{ backgroundColor: colors.primary, fontSize: '15px', borderRadius: '8px' }}
                  >
                    <i className="fas fa-file-invoice fs-5"></i>
                    <span>Request Bulk Quote (RFQ) / Submit Tender</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenNegotiateModal}
                    className="btn px-4 py-3 fw-semibold d-flex align-items-center justify-content-center gap-2 flex-grow-1 flex-sm-grow-0 shadow-sm"
                    style={{ backgroundColor: colors.darkBlue, borderColor: colors.darkBlue, color: '#ffffff', borderRadius: '8px' }}
                  >
                    <i className="fas fa-comments-dollar"></i>
                    <span>Negotiate Terms</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(product)}
                    className={`btn ${isInWishlist(product.id) ? 'btn-danger text-white' : 'btn-outline-danger'} px-3 py-3 fw-semibold d-flex align-items-center justify-content-center gap-2`}
                    style={{ borderRadius: '8px' }}
                    title={isInWishlist(product.id) ? "Remove from Wishlist" : "Add to Wishlist"}
                  >
                    <i className={isInWishlist(product.id) ? "fas fa-heart text-white" : "far fa-heart"}></i>
                    <span className="d-none d-sm-inline">{isInWishlist(product.id) ? "Wishlisted" : "Wishlist"}</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Retail Wholesale Inquiry Box */}
                  <div
                    className="p-3 rounded-3 mb-4"
                    style={{
                      backgroundColor: colors.primarySubtle,
                      border: `1px solid ${colors.primaryBorder}`,
                    }}
                  >
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                      <h6 className="fw-bold mb-0 text-success d-flex align-items-center gap-2">
                        <i className="fas fa-boxes"></i> Wholesale Case Inquiries
                      </h6>
                      <span className="badge bg-white text-success border border-success-subtle small">
                        MOQ: {product.moq || '1 Unit'}
                      </span>
                    </div>
                    <p className="small text-muted mb-3">
                      Need volume carton pricing for retail distribution? Submit an inquiry for wholesale rates.
                    </p>
                    <button
                      type="button"
                      onClick={() => setRfqModalOpen(true)}
                      className="btn btn-sm text-white fw-semibold px-3 py-2"
                      style={{ backgroundColor: colors.primary }}
                    >
                      <i className="fas fa-file-invoice me-1"></i> Request Bulk Quote (RFQ)
                    </button>
                  </div>

                  {/* Purchase Actions */}
                  <div className="d-flex flex-wrap align-items-center gap-2 gap-sm-3 mb-4">
                    {/* Quantity Input */}
                    <div className="input-group" style={{ width: '120px' }}>
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      >
                        −
                      </button>
                      <input
                        type="text"
                        className="form-control text-center shadow-none border-secondary"
                        value={quantity}
                        readOnly
                      />
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={() => setQuantity(quantity + 1)}
                      >
                        +
                      </button>
                    </div>

                    {/* Add to Cart */}
                    <button
                      type="button"
                      onClick={handleAddToCart}
                      className="btn btn-outline-success px-3 px-sm-4 py-2 fw-semibold d-flex align-items-center justify-content-center gap-2 flex-grow-1 flex-sm-grow-0"
                      style={{ borderColor: colors.primary, color: colors.primary }}
                    >
                      <i className="fas fa-shopping-cart"></i>
                      <span>Add to Cart</span>
                    </button>

                    {/* Buy Now */}
                    <button
                      type="button"
                      onClick={handleBuyNow}
                      className="btn text-white px-3 px-sm-4 py-2 fw-semibold d-flex align-items-center justify-content-center gap-2 flex-grow-1 flex-sm-grow-0"
                      style={{ backgroundColor: colors.primary }}
                    >
                      <i className="fas fa-bolt"></i>
                      <span>Buy Now</span>
                    </button>

                    {/* Wishlist Button */}
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product)}
                      className={`btn ${isInWishlist(product.id) ? 'btn-danger text-white' : 'btn-outline-danger'} px-3 px-sm-4 py-2 fw-semibold d-flex align-items-center justify-content-center gap-2 flex-grow-1 flex-sm-grow-0`}
                      style={{ borderRadius: '8px' }}
                      title={isInWishlist(product.id) ? "Remove from Wishlist" : "Add to Wishlist"}
                    >
                      <i className={isInWishlist(product.id) ? "fas fa-heart text-white" : "far fa-heart"}></i>
                      <span>{isInWishlist(product.id) ? "Wishlisted" : "Wishlist"}</span>
                    </button>
                  </div>
                </>
              )}

              {/* Seller Information */}
              <div className="p-3 rounded-3 border d-flex flex-column flex-sm-row align-items-start align-items-sm-center justify-content-between gap-3 bg-light">
                <div className="d-flex align-items-center gap-3">
                  <img
                    src="https://randomuser.me/api/portraits/men/32.jpg"
                    alt={product.seller || 'Seller'}
                    className="rounded-circle"
                    style={{ width: '48px', height: '48px', objectFit: 'cover' }}
                  />
                  <div>
                    <h6 className="fw-bold mb-0 text-dark">{product.seller || 'Punjab Agro Mills'}</h6>
                    <div className="small text-muted">{product.location || 'Ludhiana, Punjab, India'}</div>
                    <span className="badge bg-success-subtle text-success small fw-semibold mt-1">
                      <i className="fas fa-check-circle me-1"></i> Verified Supplier (GST & Lab Certified)
                    </span>
                  </div>
                </div>
                <Link
                  to={`/search?seller=${encodeURIComponent(product.seller || 'Punjab Agro Mills')}`}
                  className="btn btn-sm btn-outline-secondary align-self-stretch align-self-sm-auto text-center"
                >
                  View Store
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Technical Specification Tabs */}
        <div className="card border-0 shadow-sm rounded-4 overflow-hidden mb-5" style={{ backgroundColor: colors.white }}>
          <div className="d-flex border-bottom px-3 px-sm-4 pt-3 gap-2 bg-light nav-tabs-scroll">
            <button
              type="button"
              className={`btn btn-sm fw-bold px-3 px-sm-4 py-2 border-0 rounded-top-3 text-nowrap ${
                activeTab === 'desc' ? 'bg-white text-success border-top border-start border-end' : 'text-muted'
              }`}
              onClick={() => setActiveTab('desc')}
            >
              Description
            </button>
            <button
              type="button"
              className={`btn btn-sm fw-bold px-3 px-sm-4 py-2 border-0 rounded-top-3 text-nowrap ${
                activeTab === 'specs' ? 'bg-white text-success border-top border-start border-end' : 'text-muted'
              }`}
              onClick={() => setActiveTab('specs')}
            >
              Specifications & Quality
            </button>
            <button
              type="button"
              className={`btn btn-sm fw-bold px-3 px-sm-4 py-2 border-0 rounded-top-3 text-nowrap ${
                activeTab === 'reviews' ? 'bg-white text-success border-top border-start border-end' : 'text-muted'
              }`}
              onClick={() => setActiveTab('reviews')}
            >
              Reviews ({reviewsList.length})
            </button>
          </div>

          <div className="p-4 p-md-5">
            {activeTab === 'desc' && (
              <div>
                <h5 className="fw-bold mb-3" style={{ color: colors.darkBlue }}>Product Overview</h5>
                <p className="text-muted mb-3" style={{ lineHeight: '1.7' }}>
                  {product.description || 'This item is sourced through authentic trade channels with strict batch quality assurance.'}
                </p>
                <p className="text-muted" style={{ lineHeight: '1.7' }}>
                  Suitable for retail repackaging, catering supplies, industrial processing, or direct consumption. Ships with tamper-evident export packaging and batch test certificates.
                </p>
              </div>
            )}

            {activeTab === 'specs' && (
              <div>
                <h5 className="fw-bold mb-3" style={{ color: colors.darkBlue }}>Technical Specifications</h5>
                <div className="table-responsive">
                  <table className="table table-bordered mb-0">
                    <tbody>
                      <tr>
                        <td className="fw-bold bg-light" style={{ width: '240px' }}>Product Category</td>
                        <td>{product.categoryName || 'Standard Grade'}</td>
                      </tr>
                      <tr>
                        <td className="fw-bold bg-light">SKU Code</td>
                        <td>{product.sku || 'GEM-SKU-902'}</td>
                      </tr>
                      <tr>
                        <td className="fw-bold bg-light">Origin Country</td>
                        <td>India</td>
                      </tr>
                      <tr>
                        <td className="fw-bold bg-light">Standard Packaging</td>
                        <td>Multi-wall export bags / corrugated bulk containers</td>
                      </tr>
                      <tr>
                        <td className="fw-bold bg-light">Shelf Life / Durability</td>
                        <td>24 Months from manufacturing date</td>
                      </tr>
                      <tr>
                        <td className="fw-bold bg-light">Certifications</td>
                        <td>FSSAI, ISO 22000, Bureau of Indian Standards (BIS)</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'reviews' && (
              <div>
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
                  <h5 className="fw-bold mb-0" style={{ color: colors.darkBlue }}>
                    Buyer Feedback & Ratings ({reviewsList.length})
                  </h5>
                  <span className="badge bg-success-subtle text-success fs-6">
                    ★ {reviewsList.length > 0 ? (reviewsList.reduce((s, r) => s + Number(r.rating || 5), 0) / reviewsList.length).toFixed(1) : product.rating || '5.0'} / 5.0
                  </span>
                </div>

                {/* Write Review + Photo Upload Form */}
                <form onSubmit={handleSubmitReview} className="p-3 p-md-4 rounded-3 border bg-light mb-4">
                  <h6 className="fw-bold mb-3 text-dark">
                    <i className="fas fa-pen-to-square text-success me-2"></i>Write a Review & Upload Photos
                  </h6>
                  <div className="row g-3 mb-3">
                    <div className="col-12 col-md-4">
                      <label className="form-label small fw-semibold mb-1">Your Name *</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="e.g. Rajesh Kumar"
                        value={reviewName}
                        onChange={(e) => setReviewName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-12 col-md-4">
                      <label className="form-label small fw-semibold mb-1">City / Country</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="e.g. Mumbai, India"
                        value={reviewLocation}
                        onChange={(e) => setReviewLocation(e.target.value)}
                      />
                    </div>
                    <div className="col-12 col-md-4">
                      <label className="form-label small fw-semibold mb-1">Star Rating *</label>
                      <div className="d-flex align-items-center gap-1 pt-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setReviewRating(star)}
                            className="btn btn-sm p-1 border-0 bg-transparent shadow-none"
                            title={`${star} Stars`}
                          >
                            <i
                              className={`${star <= reviewRating ? 'fas text-warning' : 'far text-muted'} fa-star fs-5`}
                            ></i>
                          </button>
                        ))}
                        <span className="small fw-semibold text-muted ms-1">({reviewRating}/5)</span>
                      </div>
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold mb-1">Review Feedback *</label>
                    <textarea
                      className="form-control form-control-sm"
                      rows="3"
                      placeholder="Share product quality, packaging, delivery speed, or supplier responsiveness..."
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold mb-1">
                      Upload Review Photos (Optional, up to 4 images)
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="form-control form-control-sm"
                      onChange={handleReviewPhotosUpload}
                      disabled={uploadingReviewImgs}
                    />
                    {uploadingReviewImgs && (
                      <div className="small text-muted mt-1">
                        <i className="fas fa-spinner fa-spin me-1"></i> Uploading photos...
                      </div>
                    )}
                    {reviewImages.length > 0 && (
                      <div className="d-flex flex-wrap gap-2 mt-2">
                        {reviewImages.map((imgUrl, idx) => (
                          <div key={idx} className="position-relative" style={{ width: '64px', height: '64px' }}>
                            <img
                              src={imgUrl}
                              alt={`Review upload ${idx + 1}`}
                              className="rounded border w-100 h-100 object-fit-cover"
                            />
                            <button
                              type="button"
                              onClick={() => setReviewImages((prev) => prev.filter((_, i) => i !== idx))}
                              className="btn btn-danger btn-sm rounded-circle p-0 position-absolute top-0 end-0 translate-middle-y"
                              style={{ width: '20px', height: '20px', fontSize: '10px', lineHeight: '1' }}
                              title="Remove image"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submittingReview || uploadingReviewImgs}
                    className="btn btn-sm text-white fw-semibold px-4 py-2"
                    style={{ backgroundColor: colors.primary }}
                  >
                    {submittingReview ? 'Posting Review...' : 'Post Review'}
                  </button>
                </form>

                {/* Reviews List */}
                {reviewsList.length === 0 ? (
                  <div className="text-center py-4 text-muted small border rounded-3 bg-white">
                    No buyer reviews yet. Be the first to review this product above!
                  </div>
                ) : (
                  <div className="d-flex flex-column gap-3">
                    {reviewsList.map((rev) => (
                      <div key={rev.id} className="p-3 rounded-3 bg-light border">
                        <div className="d-flex justify-content-between align-items-center mb-1 flex-wrap gap-2">
                          <div>
                            <span className="fw-bold text-dark">
                              {rev.reviewerName}
                              {rev.reviewerLocation ? ` (${rev.reviewerLocation})` : ''}
                            </span>
                            {rev.createdAt && (
                              <span className="small text-muted ms-2">{rev.createdAt}</span>
                            )}
                          </div>
                          <span className="text-warning small">
                            {'★'.repeat(Number(rev.rating || 5))}
                            {'☆'.repeat(5 - Number(rev.rating || 5))}
                          </span>
                        </div>
                        <p className="small text-muted mb-2">{rev.comment}</p>
                        {Array.isArray(rev.images) && rev.images.length > 0 && (
                          <div className="d-flex flex-wrap gap-2">
                            {rev.images.map((url, idx) => (
                              <a key={idx} href={url} target="_blank" rel="noopener noreferrer">
                                <img
                                  src={url}
                                  alt={`Buyer upload ${idx + 1}`}
                                  className="rounded border object-fit-cover"
                                  style={{ width: '76px', height: '76px' }}
                                />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* RFQ Request Modal */}
      <Modal
        isOpen={rfqModalOpen}
        onClose={() => setRfqModalOpen(false)}
        title={`Request Bulk Quote for ${product.title}`}
      >
        <form onSubmit={submitRfq}>
          <div className="mb-3">
            <label className="form-label small fw-semibold">Target Quantity *</label>
            <div className="input-group">
              <input
                type="number"
                className="form-control"
                value={rfqQty}
                onChange={(e) => setRfqQty(e.target.value)}
                required
                min="1"
              />
              <select
                className="form-select"
                value={rfqUnit}
                onChange={(e) => setRfqUnit(e.target.value)}
                style={{ width: 'auto', flex: '0 0 auto', minWidth: '190px' }}
              >
                <option value="Metric Tons">Metric Tons (MT)</option>
                <option value="Kilograms">Kilograms (kg)</option>
                <option value="Bags">Bags / Sacks</option>
                <option value="Containers">20ft Containers</option>
              </select>
            </div>
          </div>

          <div className="row g-2 mb-3">
            <div className="col-12 col-sm-6">
              <label className="form-label small fw-semibold">Grade / Specification *</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Grade A / Purity 99.7%"
                value={rfqGrade}
                onChange={(e) => setRfqGrade(e.target.value)}
                required
              />
            </div>
            <div className="col-12 col-sm-6">
              <label className="form-label small fw-semibold">Delivery Location / Port *</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Hyderabad, Jebel Ali, Mundra"
                value={rfqDeliveryLocation}
                onChange={(e) => setRfqDeliveryLocation(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="row g-2 mb-3">
            <div className="col-12 col-sm-6">
              <label className="form-label small fw-semibold">Required Delivery Date *</label>
              <input
                type="date"
                className="form-control"
                value={rfqDeliveryDate}
                onChange={(e) => setRfqDeliveryDate(e.target.value)}
                required
              />
            </div>
            <div className="col-12 col-sm-6">
              <label className="form-label small fw-semibold">Packaging Preference</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. 25 KG / 50 KG Bags, ISO Certified"
                value={rfqPackaging}
                onChange={(e) => setRfqPackaging(e.target.value)}
              />
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label small fw-semibold">Your Target Price per Unit (Optional)</label>
            <div className="input-group">
              <span className="input-group-text">{currentCurrency?.symbol || '₹'}</span>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. 1600"
                value={rfqTargetPrice}
                onChange={(e) => setRfqTargetPrice(e.target.value)}
              />
            </div>
            <div className="form-text small">Leave blank to receive supplier's best competitive price.</div>
          </div>

          <div className="mb-3">
            <label className="form-label small fw-semibold">Delivery Terms & Notes</label>
            <textarea
              className="form-control"
              rows="3"
              placeholder="Specify destination port/city, packaging preference, target delivery date..."
              value={rfqNotes}
              onChange={(e) => setRfqNotes(e.target.value)}
            ></textarea>
          </div>

          <div className="d-flex justify-content-end gap-2 pt-2 border-top">
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => setRfqModalOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn text-white fw-semibold"
              style={{ backgroundColor: colors.primary }}
            >
              Submit Tender RFQ
            </button>
          </div>
        </form>
      </Modal>

      {/* Direct Trade Negotiation Modal */}
      <Modal
        isOpen={negotiateModalOpen}
        onClose={() => setNegotiateModalOpen(false)}
        title={`Direct Trade Negotiation with ${product?.seller || 'Supplier'}`}
        maxWidth="500px"
      >
        <form onSubmit={submitDirectNegotiation}>
          <div className="p-3 bg-light rounded-3 mb-3 border">
            <div className="small text-muted">Commodity</div>
            <strong className="text-dark d-block">{product?.title}</strong>
            <div className="small text-muted mt-1">Listed Reference Price: <strong className="text-success">{formatPrice(product?.price, product?.currency)}</strong></div>
          </div>

          <div className="row g-2 mb-3">
            <div className="col-6">
              <label className="form-label small fw-semibold">Target Volume *</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. 500 Metric Tons"
                value={negQty}
                onChange={(e) => setNegQty(e.target.value)}
                required
              />
            </div>
            <div className="col-6">
              <label className="form-label small fw-semibold">Your Target Offer *</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. ₹1,620/MT"
                value={negTargetPrice}
                onChange={(e) => setNegTargetPrice(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="mb-4">
            <label className="form-label small fw-semibold">Proposal Terms / Specifications *</label>
            <textarea
              className="form-control"
              rows="3"
              placeholder="State your payment terms (LC, Escrow), target destination port, and delivery schedule..."
              value={negNotes}
              onChange={(e) => setNegNotes(e.target.value)}
              required
            ></textarea>
          </div>

          <div className="d-flex justify-content-end gap-2 pt-2 border-top">
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => setNegotiateModalOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn text-white fw-semibold"
              style={{ backgroundColor: colors.primary }}
            >
              <i className="fas fa-comments-dollar me-1"></i> Initiate Live Negotiation
            </button>
          </div>
        </form>
      </Modal>

      <Footer />
    </div>
  );
}
