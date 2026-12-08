import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { colors } from '../theme/colors';
import BrandLogo from '../components/common/BrandLogo';

export default function RegisterPage() {
  const { register, loading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectUrl = searchParams.get('redirect');

  const [currentStep, setCurrentStep] = useState(1);
  const [selectedRole, setSelectedRole] = useState('buyer');

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    companyName: '',
    shopName: '',
    gstin: '',
    pan: '',
    address: '',
    city: 'Mumbai',
    state: 'Maharashtra',
    zip: '400001',
    country: 'India',
    categories: ['soft', 'retail'],
    volume: '100 MT - 500 MT',
    kycDocumentUrl: '',
    kycDocumentName: '',
    gstDocumentUrl: '',
    gstDocumentName: '',
    panDocumentUrl: '',
    panDocumentName: '',
    agreedToTerms: true,
  });

  const [errorMsg, setErrorMsg] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [demoOtpHint, setDemoOtpHint] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [sellerPendingReview, setSellerPendingReview] = useState(null);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleQuickDemoFill = () => {
    const randomSuffix = Math.floor(100 + Math.random() * 900);
    setFormData({
      firstName: 'Rajesh',
      lastName: 'Kumar',
      email: `rajesh.trader${randomSuffix}@gemtrading.in`,
      phone: '+91 98765 12345',
      password: 'Goeazy#Trade2026',
      confirmPassword: 'Goeazy#Trade2026',
      companyName: 'Bharat Agro Enterprises Pvt Ltd',
      shopName: 'Bharat Grain Hub',
      gstin: '27AABCB1234F1Z1',
      pan: 'AABCB1234F',
      address: 'Plot 12, APMC Market Yard Phase 1',
      city: 'Navi Mumbai',
      state: 'Maharashtra',
      zip: '400705',
      country: 'India',
      categories: ['soft', 'hard'],
      volume: '500 MT - 2000 MT',
      agreedToTerms: true,
    });
  };

  const handleKycDocUpload = async (docType, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const urlField = `${docType}DocumentUrl`;
    const nameField = `${docType}DocumentName`;
    try {
      const cloudRes = await api.uploadImage(file);
      if (cloudRes?.url) {
        setFormData((prev) => ({ ...prev, [urlField]: cloudRes.url, [nameField]: file.name }));
        return;
      }
    } catch (err) {
      // Fallback handled below
    }
    if (file.size <= 1.5 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        setFormData((prev) => ({ ...prev, [urlField]: reader.result || `doc://${file.name}`, [nameField]: file.name }));
      };
      reader.readAsDataURL(file);
      return;
    }
    setFormData((prev) => ({ ...prev, [urlField]: `doc://${file.name}`, [nameField]: file.name }));
  };

  const handleSendRegOtp = async () => {
    if (!formData.email) {
      setErrorMsg('Please enter your email address first in Step 2.');
      return;
    }
    setErrorMsg('');
    setOtpLoading(true);
    try {
      const res = await api.sendRegistrationOtp(formData.email);
      if (res?.success) {
        setOtpSent(true);
        setDemoOtpHint(res.demoOtp || '');
      }
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyRegOtp = async () => {
    setErrorMsg('');
    setOtpLoading(true);
    try {
      const res = await api.verifyOtp(formData.email, otpCode);
      if (res?.success) {
        setOtpVerified(true);
      } else {
        setErrorMsg(res?.message || 'Invalid OTP code.');
      }
    } finally {
      setOtpLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (formData.password !== formData.confirmPassword) {
      setErrorMsg('Passwords do not match');
      return;
    }

    if (!otpVerified) {
      setErrorMsg('Please verify your email/mobile via OTP before completing registration.');
      return;
    }

    const payload = {
      ...formData,
      role: selectedRole,
      commoditiesHandled: Array.isArray(formData.categories) ? formData.categories.join(', ') : 'soft, retail',
      otpVerified: true,
    };

    const res = await register(payload);
    if (res.success && res.user) {
      if (res.pendingApproval || (res.user.role || '').toLowerCase() === 'seller') {
        setSellerPendingReview(res.user);
      } else {
        const r = (res.user.role || 'buyer').toLowerCase();
        const roleHome = r === 'admin' ? '/admin-dashboard' : r === 'seller' ? '/seller-dashboard' : '/buyer-dashboard';
        const isDashboardRedirect = redirectUrl && (
          redirectUrl.includes('buyer-dashboard') ||
          redirectUrl.includes('seller-dashboard') ||
          redirectUrl.includes('admin-dashboard')
        );
        navigate(!redirectUrl || isDashboardRedirect ? roleHome : redirectUrl);
      }
    } else {
      setErrorMsg(res.message || 'Registration failed');
    }
  };

  return (
    <div className="min-vh-100 py-4" style={{ backgroundColor: colors.surfaceBg }}>
      <div className="container" style={{ maxWidth: '960px' }}>
        {/* Top Header */}
        <div className="d-flex justify-content-between align-items-center mb-4 pb-3 border-bottom">
          <Link to="/" className="text-decoration-none d-flex align-items-center" title="Goeazymart - Anywhere & Anytime">
            <BrandLogo surface="light" height="40px" />
          </Link>
          <div className="small text-muted">
            Already have an account?{' '}
            <Link
              to={redirectUrl ? `/login?redirect=${encodeURIComponent(redirectUrl)}` : '/login'}
              className="fw-semibold text-decoration-none"
              style={{ color: colors.primary }}
            >
              Sign In
            </Link>
          </div>
        </div>

        {/* Wizard Steps indicator */}
        <div className="card border-0 shadow-sm rounded-4 p-3 p-sm-4 mb-4" style={{ backgroundColor: colors.white }}>
          <div className="d-flex justify-content-between align-items-center position-relative">
            {(selectedRole === 'buyer'
              ? [
                  { num: 1, label: '1', title: 'Role' },
                  { num: 2, label: '2', title: 'Account' },
                  { num: 4, label: '3', title: 'Review' },
                ]
              : [
                  { num: 1, label: '1', title: 'Role' },
                  { num: 2, label: '2', title: 'Account' },
                  { num: 3, label: '3', title: 'KYC' },
                  { num: 4, label: '4', title: 'Review' },
                ]
            ).map((s) => {
              const isPast = currentStep > s.num;
              const isCurrent = currentStep === s.num;
              return (
                <div key={s.num} className="d-flex flex-column align-items-center text-center flex-1">
                  <div
                    className="rounded-circle d-flex align-items-center justify-content-center fw-bold mb-1 mb-sm-2 shadow-sm"
                    style={{
                      width: '36px',
                      height: '36px',
                      backgroundColor: isPast || isCurrent ? colors.primary : colors.surfaceBg,
                      color: isPast || isCurrent ? colors.white : colors.textMuted,
                      fontSize: '13px',
                      transition: 'all 0.3s',
                    }}
                  >
                    {isPast ? <i className="fas fa-check"></i> : s.label}
                  </div>
                  <span
                    className={`small ${isCurrent ? 'fw-bold text-dark' : 'text-muted'}`}
                    style={{ fontSize: '11.5px' }}
                  >
                    {s.title}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Form Container */}
        <div className="card border-0 shadow-sm rounded-4 p-3 p-sm-4 p-md-5" style={{ backgroundColor: colors.white }}>
          {/* Quick Demo Fill Banner */}
          <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2 p-3 rounded-3 mb-4 bg-light border small">
            <div>
              <i className="fas fa-magic text-warning me-2"></i>
              <span>Save time with auto-filled sample trade credentials.</span>
            </div>
            <button
              type="button"
              onClick={handleQuickDemoFill}
              className="btn btn-sm btn-outline-success fw-semibold text-nowrap align-self-end align-self-sm-auto"
            >
              1-Click Demo Fill
            </button>
          </div>

          {errorMsg && (
            <div className="alert alert-danger py-2 px-3 small d-flex align-items-center gap-2 mb-3">
              <i className="fas fa-exclamation-circle"></i>
              <span>{errorMsg}</span>
            </div>
          )}

          {/* STEP 1: Role Selection */}
          {currentStep === 1 && (
            <div>
              <h3 className="fw-bold mb-2 text-center" style={{ color: colors.darkBlue }}>
                Select Your Trading Role
              </h3>
              <p className="text-muted text-center small mb-4">
                Choose the profile that matches your commercial requirements on Goeazymart
              </p>

              <div className="row g-3 mb-4">
                {[
                  {
                    id: 'buyer',
                    icon: 'fa-shopping-bag',
                    title: 'Wholesale Buyer / Procurement',
                    desc: 'Source agricultural soft commodities, packaged goods, or raw materials with escrow guarantee.',
                  },
                  {
                    id: 'seller',
                    icon: 'fa-industry',
                    title: 'Producer / Mill / Manufacturer',
                    desc: 'List products, quote on bulk tenders, receive direct orders, and export globally.',
                  },
                  {
                    id: 'retailer',
                    icon: 'fa-store',
                    title: 'Retailer / Shopkeeper',
                    desc: 'Procure small-to-medium wholesale stock for local resale with fast domestic delivery.',
                  },
                  {
                    id: 'trader',
                    icon: 'fa-globe-americas',
                    title: 'International Import-Exporter',
                    desc: 'Trade multi-container commodities with letters of credit and trade finance backing.',
                  },
                ].map((role) => (
                  <div key={role.id} className="col-12 col-md-6">
                    <div
                      className="p-4 border rounded-3 h-100 cursor-pointer transition-transform"
                      style={{
                        borderColor: selectedRole === role.id ? colors.primary : colors.border,
                        backgroundColor: selectedRole === role.id ? colors.primarySubtle : colors.white,
                      }}
                      onClick={() => setSelectedRole(role.id)}
                    >
                      <div className="d-flex align-items-center gap-3 mb-2">
                        <div
                          className="rounded-circle d-flex align-items-center justify-content-center"
                          style={{
                            width: '42px',
                            height: '42px',
                            backgroundColor: selectedRole === role.id ? colors.primarySoft : colors.surfaceBg,
                            color: selectedRole === role.id ? colors.primary : colors.darkBlue,
                            fontSize: '18px',
                          }}
                        >
                          <i className={`fas ${role.icon}`}></i>
                        </div>
                        <div>
                          <h6 className="fw-bold mb-0 text-dark">{role.title}</h6>
                        </div>
                      </div>
                      <p className="small text-muted mb-0">{role.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="d-flex justify-content-end">
                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="btn text-white px-4 py-2 fw-semibold"
                  style={{ backgroundColor: colors.primary }}
                >
                  Continue to Credentials →
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Account & Credentials */}
          {currentStep === 2 && (
            <div>
              <h4 className="fw-bold mb-3" style={{ color: colors.darkBlue }}>
                Step 2: Account Information
              </h4>

              <div className="row g-3 mb-3">
                <div className="col-12 col-sm-6">
                  <label className="form-label small fw-semibold">First Name *</label>
                  <input
                    type="text"
                    className="form-control"
                    name="firstName"
                    value={formData.firstName}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="col-12 col-sm-6">
                  <label className="form-label small fw-semibold">Last Name *</label>
                  <input
                    type="text"
                    className="form-control"
                    name="lastName"
                    value={formData.lastName}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="row g-3 mb-3">
                <div className="col-12 col-sm-6">
                  <label className="form-label small fw-semibold">Email Address *</label>
                  <input
                    type="email"
                    className="form-control"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="col-12 col-sm-6">
                  <label className="form-label small fw-semibold">Phone Number *</label>
                  <input
                    type="tel"
                    className="form-control"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="row g-3 mb-4">
                <div className="col-12 col-sm-6">
                  <label className="form-label small fw-semibold">Password *</label>
                  <div className="position-relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className="form-control pe-5 shadow-none"
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      autoComplete="new-password"
                      data-lpignore="true"
                      placeholder="Enter strong password"
                      required
                    />
                    <button
                      type="button"
                      className="btn btn-link text-decoration-none p-0 position-absolute end-0 top-50 translate-middle-y me-3 border-0 d-flex align-items-center"
                      style={{
                        color: showPassword ? colors.primary : '#94a3b8',
                        fontSize: '15px',
                        zIndex: 5,
                        boxShadow: 'none',
                      }}
                      onClick={() => setShowPassword(!showPassword)}
                      title={showPassword ? 'Hide password' : 'Show password'}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      <i className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                    </button>
                  </div>
                </div>
                <div className="col-12 col-sm-6">
                  <label className="form-label small fw-semibold">Confirm Password *</label>
                  <div className="position-relative">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      className="form-control pe-5 shadow-none"
                      name="confirmPassword"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      autoComplete="new-password"
                      data-lpignore="true"
                      placeholder="Confirm password"
                      required
                    />
                    <button
                      type="button"
                      className="btn btn-link text-decoration-none p-0 position-absolute end-0 top-50 translate-middle-y me-3 border-0 d-flex align-items-center"
                      style={{
                        color: showConfirmPassword ? colors.primary : '#94a3b8',
                        fontSize: '15px',
                        zIndex: 5,
                        boxShadow: 'none',
                      }}
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      title={showConfirmPassword ? 'Hide password' : 'Show password'}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    >
                      <i className={`fas ${showConfirmPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                    </button>
                  </div>
                </div>
              </div>

              <div className="d-flex justify-content-between">
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="btn btn-outline-secondary px-4 py-2"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentStep(selectedRole === 'buyer' ? 4 : 3)}
                  className="btn text-white px-4 py-2 fw-semibold"
                  style={{ backgroundColor: colors.primary }}
                >
                  {selectedRole === 'buyer' ? 'Continue to Review →' : 'Continue to Business KYC →'}
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Business & Legal KYC */}
          {currentStep === 3 && (
            <div>
              <h4 className="fw-bold mb-3" style={{ color: colors.darkBlue }}>
                Step 3: Business Information & Legal Verification
              </h4>

              <div className="mb-3">
                <label className="form-label small fw-semibold">Registered Company / Business Entity Name *</label>
                <input
                  type="text"
                  className="form-control"
                  name="companyName"
                  placeholder="e.g. Apex Agri Mills Pvt Ltd"
                  value={formData.companyName}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="row g-3 mb-3">
                <div className="col-12 col-sm-6">
                  <label className="form-label small fw-semibold">GSTIN / Corporate Tax ID *</label>
                  <input
                    type="text"
                    className="form-control text-uppercase"
                    name="gstin"
                    placeholder="e.g. 27AABCP1234H1Z5"
                    value={formData.gstin}
                    onChange={handleChange}
                  />
                  <div className="mt-2">
                    <label className="form-label text-muted mb-1" style={{ fontSize: '12px' }}>
                      Upload GSTIN Document (Image / PDF)
                    </label>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      className="form-control form-control-sm"
                      onChange={(e) => handleKycDocUpload('gst', e)}
                    />
                    {formData.gstDocumentName && (
                      <div className="small text-success fw-semibold mt-1">
                        <i className="fas fa-check-circle me-1"></i> Attached: {formData.gstDocumentName}
                      </div>
                    )}
                  </div>
                </div>
                <div className="col-12 col-sm-6">
                  <label className="form-label small fw-semibold">PAN / Business Registration No *</label>
                  <input
                    type="text"
                    className="form-control text-uppercase"
                    name="pan"
                    placeholder="e.g. AABCP1234H"
                    value={formData.pan}
                    onChange={handleChange}
                  />
                  <div className="mt-2">
                    <label className="form-label text-muted mb-1" style={{ fontSize: '12px' }}>
                      Upload PAN Document (Image / PDF)
                    </label>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      className="form-control form-control-sm"
                      onChange={(e) => handleKycDocUpload('pan', e)}
                    />
                    {formData.panDocumentName && (
                      <div className="small text-success fw-semibold mt-1">
                        <i className="fas fa-check-circle me-1"></i> Attached: {formData.panDocumentName}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="mb-3">
                <label className="form-label small fw-semibold">Registered Commercial Address *</label>
                <input
                  type="text"
                  className="form-control"
                  name="address"
                  value={formData.address}
                  onChange={handleChange}
                />
              </div>

              <div className="row g-3 mb-4">
                <div className="col-12 col-sm-4">
                  <label className="form-label small fw-semibold">City *</label>
                  <input
                    type="text"
                    className="form-control"
                    name="city"
                    value={formData.city}
                    onChange={handleChange}
                  />
                </div>
                <div className="col-12 col-sm-4">
                  <label className="form-label small fw-semibold">State *</label>
                  <input
                    type="text"
                    className="form-control"
                    name="state"
                    value={formData.state}
                    onChange={handleChange}
                  />
                </div>
                <div className="col-12 col-sm-4">
                  <label className="form-label small fw-semibold">Country *</label>
                  <select
                    className="form-select"
                    name="country"
                    value={formData.country}
                    onChange={handleChange}
                  >
                    <option value="India">India</option>
                    <option value="UAE">UAE</option>
                    <option value="USA">USA</option>
                    <option value="UK">UK</option>
                  </select>
                </div>
              </div>

              <div className="d-flex justify-content-between">
                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="btn btn-outline-secondary px-4 py-2"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentStep(4)}
                  className="btn text-white px-4 py-2 fw-semibold"
                  style={{ backgroundColor: colors.primary }}
                >
                  Review Application →
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: OTP Verification + Review & Submit */}
          {sellerPendingReview ? (
            <div className="text-center py-4">
              <div
                className="rounded-circle mx-auto mb-3 d-flex align-items-center justify-content-center"
                style={{ width: '72px', height: '72px', backgroundColor: '#fffbeb', color: '#d97706', fontSize: '30px' }}
              >
                <i className="fas fa-hourglass-half"></i>
              </div>
              <span className="badge bg-warning text-dark px-3 py-2 mb-2 fw-bold">
                UNDER ADMIN REVIEW — KYC PENDING
              </span>
              <h3 className="fw-bold mb-2" style={{ color: colors.darkBlue }}>
                Seller Application Submitted!
              </h3>
              <p className="text-muted small mx-auto mb-4" style={{ maxWidth: '500px' }}>
                Your business profile (<strong>{sellerPendingReview.company || sellerPendingReview.name}</strong>) has been registered and submitted for Admin KYC verification. Until an Administrator activates your account, only Overview & Mill Profile/KYC are accessible.
              </p>
              <div className="d-flex justify-content-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="btn text-white px-4 py-2 fw-bold"
                  style={{ backgroundColor: colors.primary }}
                >
                  Go to Sign In →
                </button>
              </div>
            </div>
          ) : currentStep === 4 && (
            <form onSubmit={handleSubmit}>
              <h4 className="fw-bold mb-3" style={{ color: colors.darkBlue }}>
                Step 4: OTP Verification & Final Submission
              </h4>

              <div className="p-3 rounded-3 bg-light border mb-3 small">
                <div className="row g-2">
                  <div className="col-12 col-sm-6"><strong>Trading Role:</strong> <span className="text-uppercase text-success">{selectedRole}</span></div>
                  <div className="col-12 col-sm-6"><strong>Contact Name:</strong> {formData.firstName} {formData.lastName}</div>
                  <div className="col-12 col-sm-6"><strong>Email:</strong> {formData.email}</div>
                  <div className="col-12 col-sm-6"><strong>Phone:</strong> {formData.phone}</div>
                  {selectedRole === 'seller' && (
                    <>
                      <div className="col-12 col-sm-6"><strong>Company:</strong> {formData.companyName || 'Independent'}</div>
                      <div className="col-12 col-sm-6"><strong>GSTIN / Tax ID:</strong> {formData.gstin || 'Pending'}</div>
                      <div className="col-12"><strong>Address:</strong> {formData.address}, {formData.city}, {formData.country}</div>
                    </>
                  )}
                </div>
              </div>

              {/* OTP Verification Box */}
              <div className="p-3 rounded-3 border mb-4" style={{ backgroundColor: otpVerified ? '#ecfdf5' : '#f8fafc', borderColor: otpVerified ? '#86efac' : colors.border }}>
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                  <span className="small fw-bold text-dark">
                    <i className={`fas ${otpVerified ? 'fa-check-circle text-success' : 'fa-shield-alt text-primary'} me-2`}></i>
                    Email / Mobile OTP Verification *
                  </span>
                  {!otpVerified && (
                    <button
                      type="button"
                      onClick={handleSendRegOtp}
                      disabled={otpLoading}
                      className="btn btn-sm btn-outline-success fw-semibold"
                    >
                      {otpLoading ? 'Sending...' : otpSent ? 'Resend OTP' : 'Send 6-Digit OTP'}
                    </button>
                  )}
                </div>
                {demoOtpHint && !otpVerified && (
                  <div className="small text-primary mb-2">
                    Verification OTP: <strong><code>{demoOtpHint}</code></strong>
                  </div>
                )}
                {otpSent && !otpVerified && (
                  <div className="input-group input-group-sm">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Enter 6-digit OTP"
                      maxLength="6"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={handleVerifyRegOtp}
                      disabled={otpLoading || !otpCode}
                      className="btn btn-success fw-semibold"
                    >
                      Verify OTP
                    </button>
                  </div>
                )}
                {otpVerified && (
                  <div className="small text-success fw-semibold">
                    OTP Verified Successfully! You can now submit your registration.
                  </div>
                )}
              </div>

              <div className="form-check mb-4">
                <input
                  type="checkbox"
                  className="form-check-input"
                  id="agree"
                  name="agreedToTerms"
                  checked={formData.agreedToTerms}
                  onChange={handleChange}
                  required
                />
                <label className="form-check-label small text-muted cursor-pointer" htmlFor="agree">
                  I agree to the Goeazymart Global Trade Terms, Escrow Compliance Policy, and Code of Commercial Conduct.
                </label>
              </div>

              <div className="d-flex justify-content-between">
                <button
                  type="button"
                  onClick={() => setCurrentStep(selectedRole === 'buyer' ? 2 : 3)}
                  className="btn btn-outline-secondary px-4 py-2"
                >
                  ← Edit Information
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="btn text-white px-4 py-2 fw-bold"
                  style={{ backgroundColor: colors.primary }}
                >
                  {loading
                    ? selectedRole === 'seller'
                      ? 'Submitting for Review...'
                      : 'Creating Account...'
                    : selectedRole === 'seller'
                    ? 'Submit for Review'
                    : 'Complete & Open Account'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
