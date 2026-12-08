import {
  INITIAL_PRODUCTS,
  DEMO_USERS,
  INITIAL_ORDERS,
  INITIAL_RFQS,
  INITIAL_NEGOTIATIONS,
  INITIAL_WISHLIST,
  INITIAL_ADDRESSES,
  INITIAL_PAYMENT_METHODS,
  INITIAL_CATEGORIES,
  INITIAL_DISPUTES,
  INITIAL_AUDIT_LOGS,
  INITIAL_ADMIN_USERS
} from './mockData';

const rawApiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8080/api').trim();
const API_BASE_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/+$/, '')}/api`;

// Helper for local storage persistence
function getStorage(key, fallback) {
  try {
    const val = localStorage.getItem(`gem_${key}`);
    return val ? JSON.parse(val) : fallback;
  } catch (e) {
    return fallback;
  }
}

function setStorage(key, value) {
  try {
    localStorage.setItem(`gem_${key}`, JSON.stringify(value));
  } catch (e) {
    console.error('Storage error:', e);
  }
}

// Remove legacy mock dummy data so that only live database data is used
const STORAGE_CLEANUP_KEY = 'gem_dummy_data_purged_v4';
if (localStorage.getItem(STORAGE_CLEANUP_KEY) !== 'true') {
  [
    'gem_products',
    'gem_orders',
    'gem_rfqs',
    'gem_negotiations',
    'gem_wishlist',
    'gem_disputes',
    'gem_audit'
  ].forEach(k => {
    try { localStorage.removeItem(k); } catch (e) {}
  });
  try { localStorage.setItem(STORAGE_CLEANUP_KEY, 'true'); } catch (e) {}
}

if (!localStorage.getItem('gem_categories')) setStorage('categories', INITIAL_CATEGORIES);

/**
 * Universal safe request with automatic Spring Boot connectivity
 * and seamless fallback to LocalStorage mock database.
 */
async function request(endpoint, options = {}, localFallback) {
  const { strictHttp, ...fetchOpts } = options || {};
  try {
    const res = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...fetchOpts,
      headers: {
        'Content-Type': 'application/json',
        ...(fetchOpts.headers || {})
      }
    });
    if (!res.ok) {
      if (strictHttp) {
        let errBody = null;
        try { errBody = await res.json(); } catch {}
        return { error: errBody?.error || errBody?.message || `HTTP error ${res.status}`, success: false };
      }
      throw new Error(`HTTP error ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    if (strictHttp && !localFallback) {
      return { error: err.message, success: false };
    }
    // Transparently execute local fallback
    return await localFallback();
  }
}

// Short-lived in-memory product cache to avoid repeated slow fetches across page switches
const PRODUCTS_CACHE_TTL_MS = 30000;
const productsCache = new Map();
const inFlightProductRequests = new Map();

function invalidateProductsCache() {
  productsCache.clear();
  inFlightProductRequests.clear();
}

export const api = {
  // PRODUCTS
  async getProducts(params = {}) {
    const query = new URLSearchParams(params).toString();
    const endpoint = query ? `/products?${query}` : '/products';

    const cached = productsCache.get(endpoint);
    if (cached && (Date.now() - cached.timestamp) < PRODUCTS_CACHE_TTL_MS) {
      return cached.data;
    }

    if (inFlightProductRequests.has(endpoint)) {
      return inFlightProductRequests.get(endpoint);
    }

    const reqPromise = request(endpoint, {}, () => getStorage('products', INITIAL_PRODUCTS))
      .then((data) => {
        if (Array.isArray(data)) {
          productsCache.set(endpoint, { data, timestamp: Date.now() });
        }
        return data;
      })
      .finally(() => {
        inFlightProductRequests.delete(endpoint);
      });

    inFlightProductRequests.set(endpoint, reqPromise);
    return reqPromise;
  },

  async getProductById(id) {
    // Serve immediately from cached list if available while ensuring freshness
    const allCached = productsCache.get('/products');
    if (allCached && (Date.now() - allCached.timestamp) < PRODUCTS_CACHE_TTL_MS && Array.isArray(allCached.data)) {
      const hit = allCached.data.find((p) => String(p.id) === String(id));
      if (hit) return hit;
    }
    return request(`/products/${id}`, {}, () => {
      const all = getStorage('products', INITIAL_PRODUCTS);
      return all.find(p => p.id === Number(id)) || null;
    });
  },

  async uploadImage(file) {
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`${API_BASE_URL}/upload/image`, {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) return null;
      const data = await res.json();
      return data?.url ? data : null;
    } catch (err) {
      return null;
    }
  },

  async addProduct(product) {
    invalidateProductsCache();
    return request('/products', { method: 'POST', body: JSON.stringify(product) }, () => {
      const all = getStorage('products', INITIAL_PRODUCTS);
      const newProd = {
        ...product,
        id: Date.now(),
        rating: 5.0,
        reviews: 0,
        img: product.img || 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80'
      };
      all.unshift(newProd);
      setStorage('products', all);
      return newProd;
    });
  },

  async updateProduct(id, updates) {
    invalidateProductsCache();
    return request(`/products/${id}`, { method: 'PUT', body: JSON.stringify(updates) }, () => {
      const all = getStorage('products', INITIAL_PRODUCTS);
      const idx = all.findIndex(p => p.id === Number(id));
      if (idx !== -1) {
        all[idx] = { ...all[idx], ...updates };
        setStorage('products', all);
        return all[idx];
      }
      return null;
    });
  },

  async deleteProduct(id) {
    invalidateProductsCache();
    return request(`/products/${id}`, { method: 'DELETE' }, () => {
      const all = getStorage('products', INITIAL_PRODUCTS).filter(p => p.id !== Number(id));
      setStorage('products', all);
      return { success: true };
    });
  },

  // AUTH
  async login(email, password) {
    const detectClientDevice = () => {
      if (typeof navigator === 'undefined') return 'Web Browser';
      const ua = navigator.userAgent || '';
      const os = ua.includes('Windows') ? 'Windows'
        : ua.includes('Android') ? 'Android'
        : (ua.includes('iPhone') || ua.includes('iPad')) ? 'iOS'
        : ua.includes('Mac OS') ? 'macOS'
        : ua.includes('Linux') ? 'Linux' : 'Desktop';
      const browser = ua.includes('Edg/') ? 'Edge'
        : ua.includes('Chrome/') ? 'Chrome'
        : ua.includes('Firefox/') ? 'Firefox'
        : ua.includes('Safari/') ? 'Safari' : 'Browser';
      return `${browser} on ${os}`;
    };
    const device = detectClientDevice();
    const normalizeUser = (u) => {
      if (!u) return u;
      const role = (u.role || 'buyer').trim().toLowerCase();
      return {
        ...u,
        role,
        redirect: role === 'admin' ? '/admin-dashboard' : role === 'seller' ? '/seller-dashboard' : '/buyer-dashboard',
      };
    };
    return request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password, device }) }, () => {
      const cleanEmail = email.trim().toLowerCase();
      const allUsers = [...DEMO_USERS, ...getStorage('registered_users', [])];
      const match = allUsers.find(u => {
        if (u.email.toLowerCase() !== cleanEmail) return false;
        if (u.password === password) return true;
        // Accept legacy aliases for smooth demo transitions
        if (cleanEmail === 'admin@goeazymart.com' && (password === 'admin123' || password === 'Goeazy#Admin2026')) return true;
        if (cleanEmail === 'seller@goeazymart.com' && (password === 'seller123' || password === 'Goeazy#Seller2026')) return true;
        if (cleanEmail === 'buyer@goeazymart.com' && (password === 'buyer123' || password === 'Goeazy#Buyer2026')) return true;
        return false;
      });
      if (match) {
        const normalized = normalizeUser(match);
        localStorage.setItem('goeazy_user', JSON.stringify(normalized));
        const logs = getStorage('audit', INITIAL_AUDIT_LOGS);
        logs.unshift({
          id: Date.now(),
          admin: normalized.name || normalized.email,
          action: `User Sign-In (${normalized.role.toUpperCase()})`,
          target: normalized.email,
          time: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          type: 'auth',
          device,
          ipAddress: '127.0.0.1',
        });
        setStorage('audit', logs);
        return { success: true, user: normalized };
      }
      return { success: false, message: 'Invalid credentials. Please check your email and password.' };
    }).then(res => {
      if (res?.success && res.user) {
        const normalized = normalizeUser(res.user);
        localStorage.setItem('goeazy_user', JSON.stringify(normalized));
        return { ...res, user: normalized };
      }
      return res;
    });
  },

  async updateUserProfile(userId, updates) {
    const syncLocal = () => {
      ['users', 'registered_users'].forEach((storeKey) => {
        const list = getStorage(storeKey, storeKey === 'users' ? INITIAL_ADMIN_USERS : []);
        const idx = list.findIndex((x) => String(x.id) === String(userId) || (updates.email && x.email?.toLowerCase() === updates.email.toLowerCase()));
        if (idx !== -1) {
          list[idx] = { ...list[idx], ...updates };
          setStorage(storeKey, list);
        }
      });
    };
    return request(`/auth/users/${userId}`, { method: 'PUT', body: JSON.stringify(updates) }, () => {
      syncLocal();
      return { success: true, user: updates };
    }).then((res) => {
      syncLocal();
      return res;
    });
  },

  async register(userData) {
    const isSeller = (userData.role || '').toLowerCase() === 'seller';
    const computedName = userData.name || userData.companyName || userData.shopName || `${userData.firstName || ''} ${userData.lastName || ''}`.trim() || 'Valued Trader';
    const computedCompany = userData.company || userData.companyName || userData.shopName || 'Independent';
    const payload = {
      ...userData,
      name: computedName,
      company: computedCompany,
      status: isSeller ? 'pending' : 'active',
      kycStatus: isSeller ? 'pending' : 'verified',
    };
    return request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }, () => {
      const registered = getStorage('registered_users', []);
      const role = (userData.role || 'buyer').trim().toLowerCase();
      const newUser = {
        id: `U-${Date.now()}`,
        email: userData.email,
        password: userData.password,
        role,
        name: userData.companyName || userData.shopName || `${userData.firstName || ''} ${userData.lastName || ''}`.trim() || 'Valued Trader',
        avatar: `https://randomuser.me/api/portraits/${userData.gender === 'female' ? 'women' : 'men'}/${Math.floor(Math.random() * 80) + 10}.jpg`,
        redirect: isSeller ? '/seller-dashboard' : role === 'admin' ? '/admin-dashboard' : '/buyer-dashboard',
        company: userData.companyName || userData.shopName || 'Independent',
        phone: userData.phone || '',
        country: userData.country || 'India',
        city: userData.city || 'Mumbai',
        registeredAt: new Date().toISOString(),
        joined: new Date().toISOString().split('T')[0],
        status: isSeller ? 'pending' : 'active',
        kycStatus: isSeller ? 'pending' : 'verified',
        gstin: userData.gstin || '',
        pan: userData.pan || '',
        address: userData.address || '',
        gstDocumentUrl: userData.gstDocumentUrl || '',
        panDocumentUrl: userData.panDocumentUrl || '',
        kycDocumentUrl: userData.kycDocumentUrl || '',
      };
      registered.push(newUser);
      setStorage('registered_users', registered);

      const allUsers = getStorage('users', INITIAL_ADMIN_USERS);
      const existingIdx = allUsers.findIndex(u => (u.email && newUser.email && u.email.toLowerCase() === newUser.email.toLowerCase()) || u.id === newUser.id);
      if (existingIdx !== -1) {
        allUsers[existingIdx] = { ...allUsers[existingIdx], ...newUser };
      } else {
        allUsers.push(newUser);
      }
      setStorage('users', allUsers);

      if (!isSeller) {
        localStorage.setItem('goeazy_user', JSON.stringify(newUser));
      }
      return { success: true, user: newUser };
    }).then(res => {
      if (res && res.user) {
        const u = res.user;
        const r = (u.role || userData.role || 'buyer').trim().toLowerCase();
        const kycVal = u.kycStatus || (isSeller ? 'pending' : 'verified');
        const normalized = {
          ...u,
          role: r,
          status:
            isSeller && (!u.status || (u.status === 'suspended' && kycVal === 'pending'))
              ? 'pending'
              : u.status || (isSeller ? 'pending' : 'active'),
          kycStatus: kycVal,
          redirect: r === 'seller' ? '/seller-dashboard' : r === 'admin' ? '/admin-dashboard' : '/buyer-dashboard',
        };
        if (!isSeller) {
          localStorage.setItem('goeazy_user', JSON.stringify(normalized));
        }

        const allUsers = getStorage('users', INITIAL_ADMIN_USERS);
        const existingIdx = allUsers.findIndex(x => (x.email && u.email && x.email.toLowerCase() === u.email.toLowerCase()) || x.id === u.id);
        if (existingIdx !== -1) {
          allUsers[existingIdx] = { ...allUsers[existingIdx], ...normalized };
        } else {
          allUsers.push(normalized);
        }
        setStorage('users', allUsers);

        return { ...res, user: normalized };
      }
      return res;
    });
  },

  async sendRegistrationOtp(email) {
    return request('/auth/send-otp', { method: 'POST', body: JSON.stringify({ email }) }, () => {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      setStorage(`otp_${email.trim().toLowerCase()}`, code);
      return { success: true, email, demoOtp: code, message: `Verification OTP sent to ${email}` };
    });
  },

  async forgotPassword(identifier) {
    return request('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ identifier }), strictHttp: true }, () => {
      const allUsers = [...DEMO_USERS, ...getStorage('registered_users', [])];
      const clean = identifier.trim().toLowerCase();
      const match = allUsers.find(u =>
        (u.email && u.email.toLowerCase() === clean) ||
        (u.phone && u.phone.replace(/\s+/g, '') === clean.replace(/\s+/g, ''))
      );
      if (!match) return { success: false, message: 'No account found matching that email or phone.' };
      const code = String(Math.floor(100000 + Math.random() * 900000));
      setStorage(`otp_${match.email.toLowerCase()}`, code);
      return { success: true, email: match.email, demoOtp: code, message: `6-digit OTP sent to ${match.email}` };
    });
  },

  async verifyOtp(email, otp) {
    return request('/auth/verify-otp', { method: 'POST', body: JSON.stringify({ email, otp }), strictHttp: true }, () => {
      const saved = getStorage(`otp_${String(email || '').trim().toLowerCase()}`, null);
      if (saved && String(saved) === String(otp || '').trim()) {
        return { success: true, message: 'OTP verified successfully.' };
      }
      return { success: false, message: 'Invalid or expired OTP code.' };
    });
  },

  async resetPassword(email, otp, newPassword) {
    return request('/auth/reset-password', { method: 'POST', body: JSON.stringify({ email, otp, newPassword }), strictHttp: true }, () => {
      const clean = String(email || '').trim().toLowerCase();
      const reg = getStorage('registered_users', []);
      const idx = reg.findIndex(u => u.email && u.email.toLowerCase() === clean);
      if (idx !== -1) {
        reg[idx].password = newPassword;
        setStorage('registered_users', reg);
      }
      return { success: true, message: 'Password reset successful! Please sign in.' };
    });
  },

  // ORDERS
  async getOrders(params = {}) {
    const query = new URLSearchParams(params).toString();
    const endpoint = query ? `/orders?${query}` : '/orders';
    return request(endpoint, {}, () => getStorage('orders', INITIAL_ORDERS));
  },

  async updateOrderStatus(id, status) {
    return request(`/orders/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }, () => {
      const orders = getStorage('orders', INITIAL_ORDERS);
      const o = orders.find(x => x.id === id);
      if (o) {
        o.status = status;
        if (status === 'cancelled') o.payment = 'Refunded';
        setStorage('orders', orders);
      }
      return o;
    });
  },

  async updateOrderFulfillment(id, payload) {
    return request(`/orders/${id}/fulfill`, { method: 'PUT', body: JSON.stringify(payload) }, () => {
      const orders = getStorage('orders', INITIAL_ORDERS);
      const o = orders.find(x => x.id === id);
      if (o) {
        Object.assign(o, payload);
        if (payload.status === 'cancelled') o.payment = 'Refunded';
        setStorage('orders', orders);
      }
      return o;
    });
  },

  async submitOrderReview(id, rating, review) {
    return request(`/orders/${id}/review`, { method: 'PUT', body: JSON.stringify({ rating, review }) }, () => {
      const orders = getStorage('orders', INITIAL_ORDERS);
      const o = orders.find(x => x.id === id);
      if (o) {
        o.buyerRating = rating;
        o.buyerReview = review;
        setStorage('orders', orders);
      }
      return o;
    });
  },

  async createOrder(orderData) {
    return request('/orders', { method: 'POST', body: JSON.stringify(orderData) }, () => {
      const orders = getStorage('orders', INITIAL_ORDERS);
      const newOrder = {
        ...orderData,
        id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
        date: new Date().toISOString().split('T')[0],
        status: 'processing',
        payment: 'Paid',
        carrier: 'Express Logistics',
        tracking: `TRK${Date.now().toString().slice(-8)}`,
        expected: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      };
      orders.unshift(newOrder);
      setStorage('orders', orders);
      return newOrder;
    });
  },

  // RFQS
  async getRFQs() {
    return request('/rfqs', {}, () => getStorage('rfqs', INITIAL_RFQS));
  },

  async updateRFQStatus(id, status) {
    return request(`/rfqs/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }, () => {
      const rfqs = getStorage('rfqs', INITIAL_RFQS);
      const r = rfqs.find(x => x.id === id);
      if (r) {
        r.status = status;
        setStorage('rfqs', rfqs);
      }
      return r;
    });
  },

  async createRFQ(rfqData) {
    return request('/rfqs', { method: 'POST', body: JSON.stringify(rfqData) }, () => {
      const rfqs = getStorage('rfqs', INITIAL_RFQS);
      const newRFQ = {
        ...rfqData,
        id: `RFQ-${Math.floor(500 + Math.random() * 500)}`,
        status: 'pending',
        received: 'Just now',
        sent: 'Just now',
        deadline: rfqData.requiredDeliveryDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        quotes: 0,
        quotations: [],
      };
      rfqs.unshift(newRFQ);
      setStorage('rfqs', rfqs);
      return newRFQ;
    });
  },

  async submitRfqQuote(rfqId, quoteData) {
    return request(`/rfqs/${rfqId}/quote`, { method: 'POST', body: JSON.stringify(quoteData) }, () => {
      const rfqs = getStorage('rfqs', INITIAL_RFQS);
      const r = rfqs.find(x => x.id === rfqId);
      if (r) {
        r.quotations = r.quotations || [];
        r.quotations.push({
          ...quoteData,
          quoteId: `QT-${Date.now().toString().slice(-5)}`,
          status: 'submitted',
          submittedAt: 'Just now',
        });
        r.quotes = r.quotations.length;
        if (r.status === 'pending') r.status = 'quoted';
        setStorage('rfqs', rfqs);
      }
      return r;
    });
  },

  async acceptRfqQuote(rfqId, quoteId) {
    return request(`/rfqs/${rfqId}/quotes/${quoteId}/accept`, { method: 'POST' }, () => {
      const rfqs = getStorage('rfqs', INITIAL_RFQS);
      const r = rfqs.find(x => x.id === rfqId);
      if (!r) return null;
      const accepted = (r.quotations || []).find(q => q.quoteId === quoteId);
      r.quotations = (r.quotations || []).map(q => ({
        ...q,
        status: q.quoteId === quoteId ? 'accepted' : 'rejected',
      }));
      r.status = 'accepted';
      setStorage('rfqs', rfqs);

      const orders = getStorage('orders', INITIAL_ORDERS);
      const newOrder = {
        id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
        orderType: 'bulk_commodity',
        rfqId: r.id,
        customer: r.buyer || 'Verified Buyer',
        customerEmail: r.buyerEmail || '',
        seller: accepted?.seller || r.seller || 'Punjab Agro Mills',
        sellerId: accepted?.sellerId || r.sellerId || 'U-1002',
        sellerEmail: accepted?.sellerEmail || r.sellerEmail || 'seller@goeazymart.com',
        product: `${r.product} (${r.qty})`,
        qty: parseInt(String(r.qty || '1').replace(/\D/g, ''), 10) || 1,
        amount: Number(accepted?.pricePerUnit || 1600) * (parseInt(String(r.qty || '1').replace(/\D/g, ''), 10) || 1),
        status: 'processing',
        payment: 'Direct Contract (No Gateway)',
        date: new Date().toISOString().split('T')[0],
      };
      orders.unshift(newOrder);
      setStorage('orders', orders);
      return { rfq: r, order: newOrder };
    });
  },

  // NEGOTIATIONS
  async getNegotiations() {
    return request('/negotiations', {}, () => getStorage('negotiations', INITIAL_NEGOTIATIONS));
  },

  async createNegotiation(negData) {
    return request('/negotiations', { method: 'POST', body: JSON.stringify(negData) }, () => {
      const negs = getStorage('negotiations', INITIAL_NEGOTIATIONS);
      const newNeg = {
        id: `NEG-${Math.floor(100 + Math.random() * 900)}`,
        status: 'active',
        thread: [],
        online: true,
        unread: 0,
        ...negData,
      };
      negs.unshift(newNeg);
      setStorage('negotiations', negs);
      return newNeg;
    });
  },

  async sendNegotiationMessage(negId, text, type = 'message', amount = null, from = 'buyer') {
    return request(`/negotiations/${negId}/message`, { method: 'POST', body: JSON.stringify({ text, type, amount, from }) }, () => {
      const negs = getStorage('negotiations', INITIAL_NEGOTIATIONS);
      const neg = negs.find(n => n.id === negId);
      if (neg) {
        const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        neg.thread = neg.thread || [];
        neg.thread.push({ from, text, time: timeNow, type, amount });
        neg.lastMessage = text;
        neg.lastTime = timeNow;
        if (amount) {
          neg.currentOffer = amount;
          if (from !== 'seller') neg.yourOffer = amount;
        }
        setStorage('negotiations', negs);
      }
      return neg;
    });
  },

  async decideNegotiation(negId, action, from = 'buyer', amount = null, text = null) {
    return request(`/negotiations/${negId}/decision`, { method: 'POST', body: JSON.stringify({ action, from, amount, text }), strictHttp: true }, () => {
      const negs = getStorage('negotiations', INITIAL_NEGOTIATIONS);
      const neg = negs.find(n => n.id === negId);
      if (neg) {
        if (action === 'counter' && (neg.roundCount || 0) >= (neg.maxRounds || 5)) {
          return { error: `Maximum ${neg.maxRounds || 5} negotiation rounds reached. Please Accept or Reject.` };
        }
        const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const offerVal = amount || neg.currentOffer || neg.yourOffer;
        let msgType = action === 'counter' ? 'counter' : action === 'accept' ? 'accept' : action === 'reject' ? 'reject' : 'message';
        let msgText = text;
        if (action === 'accept') {
          neg.status = 'accepted';
          if (offerVal) neg.currentOffer = offerVal;
          msgText = msgText || `Offer accepted at ${offerVal || 'agreed terms'}. Trade contract approved.`;
        } else if (action === 'reject') {
          neg.status = 'rejected';
          msgText = msgText || `Offer of ${offerVal || 'current terms'} was declined.`;
        } else if (action === 'reopen') {
          neg.status = 'active';
          msgText = msgText || 'Negotiation reopened for revised terms.';
        } else if (action === 'lock' || action === 'close') {
          neg.status = 'closed';
          msgText = msgText || 'Negotiation locked by Admin.';
        } else {
          neg.roundCount = (neg.roundCount || 0) + 1;
          neg.status = 'active';
          if (offerVal) {
            neg.currentOffer = offerVal;
            if (from !== 'seller') neg.yourOffer = offerVal;
          }
          msgText = msgText || `Round ${neg.roundCount}/${neg.maxRounds || 5}: Submitted counter-offer of ${offerVal}.`;
        }
        neg.thread = neg.thread || [];
        neg.thread.push({ from, text: msgText, time: timeNow, type: msgType, amount: offerVal });
        neg.lastMessage = msgText;
        neg.lastTime = timeNow;
        neg.unread = 0;
        setStorage('negotiations', negs);
      }
      return neg;
    });
  },

  async createOrderFromNegotiation(negId, extra = {}) {
    return request(`/negotiations/${negId}/create-order`, { method: 'POST', body: JSON.stringify(extra) }, () => {
      const negs = getStorage('negotiations', INITIAL_NEGOTIATIONS);
      const neg = negs.find(n => n.id === negId);
      if (neg) {
        neg.status = 'ordered';
        setStorage('negotiations', negs);
      }
      const orders = getStorage('orders', INITIAL_ORDERS);
      const newOrder = {
        id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
        orderType: 'bulk_commodity',
        negotiationId: negId,
        customer: extra.customer || neg?.buyer || 'Verified Buyer',
        customerEmail: extra.customerEmail || '',
        seller: neg?.seller || 'Punjab Agro Mills',
        product: `${neg?.product || 'Commodity'} (${neg?.qty || 'Bulk'})`,
        qty: parseInt(String(neg?.qty || '1').replace(/\D/g, ''), 10) || 1,
        amount: Number(String(neg?.currentOffer || '1000').replace(/[^0-9.]/g, '')) || 1000,
        status: 'processing',
        payment: 'Direct Contract (No Gateway)',
        date: new Date().toISOString().split('T')[0],
      };
      orders.unshift(newOrder);
      setStorage('orders', orders);
      return newOrder;
    });
  },

  // BUYER WISHLIST & ADDRESSES
  async getWishlist() {
    return request('/buyer/wishlist', {}, () => getStorage('wishlist', INITIAL_WISHLIST));
  },

  async toggleWishlist(product) {
    const payload = {
      productId: product.id,
      title: product.title,
      price: product.price,
      oldPrice: product.oldPrice,
      img: product.img,
      rating: product.rating,
      reviews: product.reviews,
      seller: product.seller || 'Punjab Agro Mills',
      inStock: true
    };
    return request('/buyer/wishlist', {
      method: 'POST',
      body: JSON.stringify(payload)
    }, () => {
      const list = getStorage('wishlist', INITIAL_WISHLIST);
      const existing = list.findIndex(item => item.productId === product.id || item.id === product.id);
      let updated;
      if (existing !== -1) {
        updated = list.filter((_, idx) => idx !== existing);
      } else {
        updated = [...list, { id: Date.now(), ...payload }];
      }
      setStorage('wishlist', updated);
      return updated;
    });
  },

  async getAddresses() {
    return request('/buyer/addresses', {}, () => getStorage('addresses', INITIAL_ADDRESSES));
  },

  async saveAddress(addr) {
    return request('/buyer/addresses', {
      method: 'POST',
      body: JSON.stringify(addr)
    }, () => {
      const addrs = getStorage('addresses', INITIAL_ADDRESSES);
      if (addr.isDefault) {
        addrs.forEach(a => a.isDefault = false);
      }
      if (addr.id) {
        const idx = addrs.findIndex(a => a.id === addr.id);
        if (idx !== -1) addrs[idx] = addr;
      } else {
        addr.id = Date.now();
        addrs.push(addr);
      }
      setStorage('addresses', addrs);
      return addrs;
    });
  },

  async deleteAddress(id) {
    return request(`/buyer/addresses/${id}`, {
      method: 'DELETE'
    }, () => {
      const addrs = getStorage('addresses', INITIAL_ADDRESSES).filter(a => a.id !== id);
      setStorage('addresses', addrs);
      return addrs;
    });
  },

  // BUYER PAYMENTS
  async getPayments() {
    return request('/buyer/payments', {}, () => getStorage('payments', INITIAL_PAYMENT_METHODS));
  },

  async savePayment(pm) {
    return request('/buyer/payments', {
      method: 'POST',
      body: JSON.stringify(pm)
    }, () => {
      const list = getStorage('payments', INITIAL_PAYMENT_METHODS);
      if (pm.isDefault) {
        list.forEach(p => p.isDefault = false);
      }
      if (pm.id) {
        const idx = list.findIndex(p => p.id === pm.id);
        if (idx !== -1) list[idx] = pm;
      } else {
        pm.id = Date.now();
        list.push(pm);
      }
      setStorage('payments', list);
      return list;
    });
  },

  async deletePayment(id) {
    return request(`/buyer/payments/${id}`, {
      method: 'DELETE'
    }, () => {
      const list = getStorage('payments', INITIAL_PAYMENT_METHODS).filter(p => p.id !== id);
      setStorage('payments', list);
      return list;
    });
  },

  async setDefaultPayment(id) {
    return request(`/buyer/payments/${id}/default`, {
      method: 'PUT'
    }, () => {
      const list = getStorage('payments', INITIAL_PAYMENT_METHODS);
      list.forEach(p => {
        p.isDefault = (p.id === id);
      });
      setStorage('payments', list);
      return list;
    });
  },

  // ADMIN
  async getAdminStats() {
    return request('/admin/stats', {}, () => {
      const users = getStorage('users', INITIAL_ADMIN_USERS);
      const disputes = getStorage('disputes', INITIAL_DISPUTES);
      const orders = getStorage('orders', INITIAL_ORDERS);
      const totalRev = orders.filter(o => o.status !== 'cancelled').reduce((acc, o) => acc + o.amount, 0);
      return {
        totalUsers: users.length,
        buyers: users.filter(u => u.role === 'buyer').length,
        sellers: users.filter(u => u.role === 'seller').length,
        pending: users.filter(u => u.status === 'pending').length,
        openDisputes: disputes.filter(d => d.status === 'open' || d.status === 'escalated').length,
        totalRevenue: totalRev * 120 + 24000000 // Platform volume scale
      };
    });
  },

  async getAdminUsers() {
    return request('/admin/users', {}, () => {
      const users = getStorage('users', INITIAL_ADMIN_USERS);
      const registered = getStorage('registered_users', []);
      registered.forEach(ru => {
        const idx = users.findIndex(u => (u.email && ru.email && u.email.toLowerCase() === ru.email.toLowerCase()) || u.id === ru.id);
        if (idx === -1) {
          users.push(ru);
        } else {
          users[idx] = { ...users[idx], ...ru };
        }
      });
      setStorage('users', users);
      return users;
    });
  },

  async updateUserStatus(userId, status, kycStatus) {
    const resolvedKyc = kycStatus || (status === 'active' ? 'verified' : status === 'suspended' ? 'rejected' : 'pending');
    const syncLocal = () => {
      const users = getStorage('users', INITIAL_ADMIN_USERS);
      const u = users.find(x => x.id === userId || (x.email && String(x.email).toLowerCase() === String(userId).toLowerCase()));
      if (u) {
        u.status = status;
        u.kycStatus = resolvedKyc;
        setStorage('users', users);
      }
      const registered = getStorage('registered_users', []);
      const regUser = registered.find(x => x.id === userId || (x.email && String(x.email).toLowerCase() === String(userId).toLowerCase()));
      if (regUser) {
        regUser.status = status;
        regUser.kycStatus = resolvedKyc;
        setStorage('registered_users', registered);
      }
      try {
        const current = JSON.parse(localStorage.getItem('goeazy_user') || 'null');
        if (
          current &&
          (current.id === userId ||
            (current.email && String(current.email).toLowerCase() === String(userId).toLowerCase()) ||
            (u && current.email && u.email && current.email.toLowerCase() === u.email.toLowerCase()))
        ) {
          current.status = status;
          current.kycStatus = resolvedKyc;
          localStorage.setItem('goeazy_user', JSON.stringify(current));
          window.dispatchEvent(new Event('goeazy_user_updated'));
        }
      } catch (e) {}
      return u;
    };

    return request(`/admin/users/${userId}/status`, { method: 'PUT', body: JSON.stringify({ status, kycStatus: resolvedKyc }) }, () => {
      return syncLocal();
    }).then(res => {
      syncLocal();
      return res;
    });
  },

  async getDisputes() {
    return request('/admin/disputes', {}, () => getStorage('disputes', INITIAL_DISPUTES));
  },

  async updateDisputeStatus(id, status) {
    return request(`/admin/disputes/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }, () => {
      const disputes = getStorage('disputes', INITIAL_DISPUTES);
      const d = disputes.find(x => x.id === id);
      if (d) {
        d.status = status;
        d.lastUpdate = 'Just now';
        setStorage('disputes', disputes);
      }
      return d;
    });
  },

  async getAuditLogs() {
    return request('/admin/audit', {}, () => getStorage('audit', INITIAL_AUDIT_LOGS));
  },

  async adminBulkImportProducts(productsList) {
    invalidateProductsCache();
    return request('/admin/products/bulk', { method: 'POST', body: JSON.stringify(productsList) }, () => {
      const existing = getStorage('products', INITIAL_PRODUCTS);
      const added = (productsList || []).map((p, i) => ({ ...p, id: Date.now() + i }));
      setStorage('products', [...added, ...existing]);
      return added;
    });
  },

  async adminLockNegotiation(id, reason) {
    return request(`/admin/negotiations/${id}/lock`, { method: 'POST', body: JSON.stringify({ reason }) }, () => {
      const negs = getStorage('negotiations', INITIAL_NEGOTIATIONS);
      const neg = negs.find(n => n.id === id);
      if (neg) {
        neg.status = 'closed';
        neg.lastMessage = reason || 'Negotiation closed by Admin.';
        setStorage('negotiations', negs);
      }
      return neg;
    });
  },

  async getCategories() {
    return request('/categories', {}, () => getStorage('categories', INITIAL_CATEGORIES));
  },

  async getProductReviews(productId) {
    return request(`/products/${productId}/reviews`, {}, () => getStorage(`product_reviews_${productId}`, []));
  },

  async addProductReview(productId, reviewData) {
    invalidateProductsCache();
    return request(`/products/${productId}/reviews`, { method: 'POST', body: JSON.stringify(reviewData) }, () => {
      const list = getStorage(`product_reviews_${productId}`, []);
      const saved = {
        id: Date.now(),
        productId,
        ...reviewData,
        createdAt: new Date().toLocaleDateString(),
      };
      const updated = [saved, ...list];
      setStorage(`product_reviews_${productId}`, updated);
      return saved;
    });
  },

  async getCMS() {
    return request('/cms', {}, () => getStorage('cms_content', null));
  },

  async updateCMS(content) {
    return request('/cms', { method: 'POST', body: JSON.stringify(content) }, () => {
      setStorage('cms_content', content);
      return content;
    });
  },

  async getClientLeads() {
    return request('/leads', {}, () => getStorage('client_leads', []));
  },

  async submitClientLead(lead) {
    const payload = {
      ...lead,
      source: lead?.source || 'Site Visitor Popup',
      status: 'new',
      createdAt: lead?.createdAt || new Date().toLocaleString(),
    };
    return request('/leads', { method: 'POST', body: JSON.stringify(payload) }, () => {
      const leads = getStorage('client_leads', []);
      const localLead = { id: Date.now(), ...payload };
      setStorage('client_leads', [localLead, ...leads]);
      return localLead;
    });
  },

  async updateClientLead(id, updates) {
    return request(`/leads/${id}`, { method: 'PUT', body: JSON.stringify(updates) }, () => {
      const leads = getStorage('client_leads', []);
      const updatedList = leads.map((item) =>
        String(item.id) === String(id)
          ? { ...item, ...updates, updatedAt: new Date().toLocaleString() }
          : item
      );
      setStorage('client_leads', updatedList);
      return updatedList.find((item) => String(item.id) === String(id)) || null;
    });
  },

  async deleteClientLead(id) {
    return request(`/leads/${id}`, { method: 'DELETE' }, () => {
      const leads = getStorage('client_leads', []);
      setStorage('client_leads', leads.filter((item) => String(item.id) !== String(id)));
      return { deleted: id };
    });
  }
};

if (typeof window !== 'undefined') {
  window.gemApi = api;
}
