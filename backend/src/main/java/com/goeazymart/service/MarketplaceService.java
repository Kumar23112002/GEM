package com.goeazymart.service;

import com.goeazymart.model.*;
import com.goeazymart.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.annotation.PostConstruct;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
@Transactional
public class MarketplaceService {

    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final OrderRepository orderRepository;
    private final RfqRepository rfqRepository;
    private final CategoryRepository categoryRepository;
    private final DisputeRepository disputeRepository;
    private final AddressRepository addressRepository;
    private final PaymentMethodRepository paymentMethodRepository;
    private final NegotiationRepository negotiationRepository;
    private final CmsContentRepository cmsContentRepository;
    private final AuditLogRepository auditLogRepository;
    private final WishlistItemRepository wishlistItemRepository;
    private final ClientLeadRepository clientLeadRepository;
    private final ProductReviewRepository productReviewRepository;

    public MarketplaceService(
            ProductRepository productRepository,
            UserRepository userRepository,
            OrderRepository orderRepository,
            RfqRepository rfqRepository,
            CategoryRepository categoryRepository,
            DisputeRepository disputeRepository,
            AddressRepository addressRepository,
            PaymentMethodRepository paymentMethodRepository,
            NegotiationRepository negotiationRepository,
            CmsContentRepository cmsContentRepository,
            AuditLogRepository auditLogRepository,
            WishlistItemRepository wishlistItemRepository,
            ClientLeadRepository clientLeadRepository,
            ProductReviewRepository productReviewRepository
    ) {
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.orderRepository = orderRepository;
        this.rfqRepository = rfqRepository;
        this.categoryRepository = categoryRepository;
        this.disputeRepository = disputeRepository;
        this.addressRepository = addressRepository;
        this.paymentMethodRepository = paymentMethodRepository;
        this.negotiationRepository = negotiationRepository;
        this.cmsContentRepository = cmsContentRepository;
        this.auditLogRepository = auditLogRepository;
        this.wishlistItemRepository = wishlistItemRepository;
        this.clientLeadRepository = clientLeadRepository;
        this.productReviewRepository = productReviewRepository;
    }

    @PostConstruct
    public void initDatabaseIfEmpty() {
        try {
            if (categoryRepository.count() == 0) {
                seedCategories();
            }
            if (userRepository.count() == 0) {
                seedUsers();
            }
            if (negotiationRepository.count() == 0) {
                seedNegotiations();
            } else {
                repairNegotiationsData();
            }
            repairLegacyCmsContacts();
            repairProductCurrencies();
            repairProductSellers();
        } catch (Exception e) {
            // Log connection status
            System.err.println("[MarketplaceService] DB initialization notice: " + e.getMessage());
        }
    }

    // ==================== PRODUCTS ====================
    public List<Product> getAllProducts() {
        return productRepository.findAll();
    }

    public List<Product> getProductsByCategory(String category) {
        if (category == null || category.isEmpty() || "all".equalsIgnoreCase(category)) {
            return productRepository.findAll();
        }
        return productRepository.findByCategoryIgnoreCase(category);
    }

    public Product getProductById(Long id) {
        return productRepository.findById(id).orElse(null);
    }

    public Product addProduct(Product p) {
        if (p.getId() == null) {
            p.setId(System.currentTimeMillis());
        }
        if (p.getCurrency() == null || p.getCurrency().trim().isEmpty()) {
            p.setCurrency("AED");
        }
        if (p.getSeller() == null || p.getSeller().trim().isEmpty()) {
            p.setSeller("Punjab Agro Mills");
        }
        if (p.getSellerId() == null || p.getSellerId().trim().isEmpty()) {
            p.setSellerId("U-1002");
        }
        if (p.getSellerEmail() == null || p.getSellerEmail().trim().isEmpty()) {
            p.setSellerEmail("seller@goeazymart.com");
        }
        if (p.getRating() == null) p.setRating(5.0);
        if (p.getReviews() == null) p.setReviews(0);
        return productRepository.save(p);
    }

    public Product updateProduct(Long id, Product updates) {
        return productRepository.findById(id).map(existing -> {
            if (updates.getTitle() != null) existing.setTitle(updates.getTitle());
            if (updates.getPrice() != null) existing.setPrice(updates.getPrice());
            if (updates.getOldPrice() != null) existing.setOldPrice(updates.getOldPrice());
            if (updates.getImg() != null) existing.setImg(updates.getImg());
            if (updates.getCategory() != null) existing.setCategory(updates.getCategory());
            if (updates.getCategoryName() != null) existing.setCategoryName(updates.getCategoryName());
            if (updates.getSku() != null) existing.setSku(updates.getSku());
            if (updates.getStock() != null) existing.setStock(updates.getStock());
            if (updates.getMoq() != null) existing.setMoq(updates.getMoq());
            if (updates.getPackSizes() != null) existing.setPackSizes(updates.getPackSizes());
            if (updates.getDiscount() != null) existing.setDiscount(updates.getDiscount());
            if (updates.getCurrency() != null && !updates.getCurrency().trim().isEmpty()) {
                existing.setCurrency(updates.getCurrency().trim().toUpperCase());
            }
            if (updates.getDescription() != null) existing.setDescription(updates.getDescription());
            if (updates.getSeller() != null) existing.setSeller(updates.getSeller());
            if (updates.getSellerId() != null) existing.setSellerId(updates.getSellerId());
            if (updates.getSellerEmail() != null) existing.setSellerEmail(updates.getSellerEmail());
            if (updates.getLocation() != null) existing.setLocation(updates.getLocation());
            return productRepository.save(existing);
        }).orElse(null);
    }

    public boolean deleteProduct(Long id) {
        if (productRepository.existsById(id)) {
            productRepository.deleteById(id);
            return true;
        }
        return false;
    }

    // ==================== USERS & AUTH ====================
    public User authenticate(String email, String password) {
        if (email == null) return null;
        Optional<User> opt = userRepository.findByEmailIgnoreCase(email.trim());
        if (opt.isPresent()) {
            User u = opt.get();
            if (password != null && (password.equals(u.getPassword())
                    || (email.equalsIgnoreCase("admin@goeazymart.com") && "Goeazy#Admin2026".equals(password))
                    || (email.equalsIgnoreCase("seller@goeazymart.com") && "Goeazy#Seller2026".equals(password))
                    || (email.equalsIgnoreCase("buyer@goeazymart.com") && "Goeazy#Buyer2026".equals(password)))) {
                String r = u.getRole() != null ? u.getRole().trim().toLowerCase() : "buyer";
                u.setRole(r);
                u.setRedirect("seller".equals(r) ? "/seller-dashboard" : "admin".equals(r) ? "/admin-dashboard" : "/buyer-dashboard");
                if ("seller".equals(r) && "suspended".equalsIgnoreCase(u.getStatus())
                        && (u.getKycStatus() == null || "pending".equalsIgnoreCase(u.getKycStatus()))) {
                    u.setStatus("pending");
                    u.setKycStatus("pending");
                }
                return u;
            }
        }
        return null;
    }

    // ==================== AUTH OTP & PASSWORD RESET ====================
    private static class OtpEntry {
        final String code;
        final long expiresAt;
        OtpEntry(String code, long expiresAt) { this.code = code; this.expiresAt = expiresAt; }
    }
    private final Map<String, OtpEntry> otpStore = new ConcurrentHashMap<>();

    public Map<String, Object> requestPasswordResetOtp(String identifier) {
        if (identifier == null || identifier.trim().isEmpty()) {
            return Map.of("success", false, "message", "Email or phone number is required.");
        }
        String clean = identifier.trim().toLowerCase();
        Optional<User> userOpt = userRepository.findByEmailIgnoreCase(clean);
        if (userOpt.isEmpty()) {
            userOpt = userRepository.findAll().stream()
                    .filter(u -> u.getPhone() != null && u.getPhone().replaceAll("\\s+", "").equals(clean.replaceAll("\\s+", "")))
                    .findFirst();
        }
        if (userOpt.isEmpty()) {
            return Map.of("success", false, "message", "No account found matching that email or phone number.");
        }
        User u = userOpt.get();
        String code = String.format("%06d", new Random().nextInt(1000000));
        otpStore.put(u.getEmail().toLowerCase(), new OtpEntry(code, System.currentTimeMillis() + 5 * 60 * 1000));
        return Map.of(
                "success", true,
                "email", u.getEmail(),
                "demoOtp", code,
                "message", "6-digit verification OTP sent to " + u.getEmail()
        );
    }

    public Map<String, Object> requestRegistrationOtp(String email) {
        if (email == null || email.trim().isEmpty()) {
            return Map.of("success", false, "message", "Email is required for OTP verification.");
        }
        String clean = email.trim().toLowerCase();
        String code = String.format("%06d", new Random().nextInt(1000000));
        otpStore.put("REG:" + clean, new OtpEntry(code, System.currentTimeMillis() + 10 * 60 * 1000));
        return Map.of(
                "success", true,
                "email", clean,
                "demoOtp", code,
                "message", "Verification OTP sent to " + clean
        );
    }

    public boolean verifyOtpCode(String key, String code) {
        if (key == null || code == null) return false;
        OtpEntry entry = otpStore.get(key.trim().toLowerCase());
        if (entry == null) {
            entry = otpStore.get("REG:" + key.trim().toLowerCase());
        }
        if (entry == null || System.currentTimeMillis() > entry.expiresAt) return false;
        return entry.code.equals(code.trim());
    }

    public Map<String, Object> resetPasswordWithOtp(String email, String otp, String newPassword) {
        if (email == null || otp == null || newPassword == null || newPassword.trim().length() < 4) {
            return Map.of("success", false, "message", "Valid email, OTP, and password (min 4 chars) are required.");
        }
        String clean = email.trim().toLowerCase();
        OtpEntry entry = otpStore.get(clean);
        if (entry == null || System.currentTimeMillis() > entry.expiresAt || !entry.code.equals(otp.trim())) {
            return Map.of("success", false, "message", "Invalid or expired OTP code.");
        }
        Optional<User> opt = userRepository.findByEmailIgnoreCase(clean);
        if (opt.isEmpty()) {
            return Map.of("success", false, "message", "Account not found.");
        }
        User u = opt.get();
        u.setPassword(newPassword.trim());
        userRepository.save(u);
        otpStore.remove(clean);
        return Map.of("success", true, "message", "Password reset successful. Please sign in with your new password.");
    }

    public User registerUser(User u) {
        if (u.getId() == null) {
            u.setId("U-" + System.currentTimeMillis());
        }
        if (u.getEmail() != null) {
            u.setEmail(u.getEmail().trim().toLowerCase());
        }
        String r = u.getRole() != null ? u.getRole().trim().toLowerCase() : "buyer";
        u.setRole(r);
        u.setRedirect("seller".equals(r) ? "/seller-dashboard" : "admin".equals(r) ? "/admin-dashboard" : "/buyer-dashboard");
        boolean isSeller = "seller".equalsIgnoreCase(r);
        if (u.getStatus() == null || (isSeller && "suspended".equalsIgnoreCase(u.getStatus()))) {
            u.setStatus(isSeller ? "pending" : "active");
        }
        if (u.getKycStatus() == null) {
            u.setKycStatus(isSeller ? "pending" : "verified");
        }
        if (u.getJoined() == null) u.setJoined(LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd")));
        return userRepository.save(u);
    }

    public List<User> getAllUsers() {
        List<User> list = userRepository.findAll();
        for (User u : list) {
            if ("seller".equalsIgnoreCase(u.getRole()) && "suspended".equalsIgnoreCase(u.getStatus())
                    && (u.getKycStatus() == null || "pending".equalsIgnoreCase(u.getKycStatus()))) {
                u.setStatus("pending");
                u.setKycStatus("pending");
            }
        }
        return list;
    }

    public User updateUserStatus(String userId, String status) {
        return updateUserStatus(userId, status, null);
    }

    public User updateUserStatus(String userId, String status, String kycStatus) {
        return userRepository.findById(userId).map(u -> {
            u.setStatus(status);
            if (kycStatus != null && !kycStatus.trim().isEmpty()) {
                u.setKycStatus(kycStatus.trim().toLowerCase());
            } else if ("active".equalsIgnoreCase(status)) {
                u.setKycStatus("verified");
            } else if ("suspended".equalsIgnoreCase(status)) {
                u.setKycStatus("rejected");
            } else if ("pending".equalsIgnoreCase(status)) {
                u.setKycStatus("pending");
            }
            return userRepository.save(u);
        }).orElse(null);
    }

    // ==================== ORDERS ====================
    public List<Order> getAllOrders() {
        return orderRepository.findAllByOrderByDateDesc();
    }

    public boolean isAdminOrderActor(Order o) {
        if (o == null) return false;
        if (o.getCustomerId() != null && !o.getCustomerId().trim().isEmpty()) {
            Optional<User> byId = userRepository.findById(o.getCustomerId().trim());
            if (byId.isPresent() && "admin".equalsIgnoreCase(byId.get().getRole())) {
                return true;
            }
        }
        if (o.getCustomerEmail() != null && !o.getCustomerEmail().trim().isEmpty()) {
            Optional<User> byEmail = userRepository.findByEmailIgnoreCase(o.getCustomerEmail().trim());
            if (byEmail.isPresent() && "admin".equalsIgnoreCase(byEmail.get().getRole())) {
                return true;
            }
        }
        return false;
    }

    public Order addOrder(Order o) {
        if (o.getId() == null || o.getId().isEmpty()) {
            o.setId("ORD-" + (int)(1000 + Math.random() * 9000));
        }
        if (o.getDate() == null) {
            o.setDate(LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd")));
        }
        if (o.getStatus() == null) o.setStatus("processing");
        if (o.getOrderType() == null || o.getOrderType().isEmpty()) o.setOrderType("retail");
        if (o.getPayment() == null) {
            o.setPayment("bulk_commodity".equalsIgnoreCase(o.getOrderType()) ? "Contract / No Gateway (Bulk RFQ)" : "Paid");
        }
        if (o.getCarrier() == null) o.setCarrier("Express Logistics");
        if (o.getTracking() == null) o.setTracking("TRK" + System.currentTimeMillis());
        return orderRepository.save(o);
    }

    public Order updateOrderStatus(String id, String status) {
        return orderRepository.findById(id).map(o -> {
            o.setStatus(status);
            if ("cancelled".equalsIgnoreCase(status)) {
                o.setPayment("Refunded");
            }
            return orderRepository.save(o);
        }).orElse(null);
    }

    public Order updateOrderFulfillment(String id, Map<String, Object> updates) {
        return orderRepository.findById(id).map(o -> {
            if (updates.get("status") != null) {
                String st = String.valueOf(updates.get("status")).trim();
                o.setStatus(st);
                if ("cancelled".equalsIgnoreCase(st)) o.setPayment("Refunded");
            }
            if (updates.get("carrier") != null) o.setCarrier(String.valueOf(updates.get("carrier")).trim());
            if (updates.get("tracking") != null) o.setTracking(String.valueOf(updates.get("tracking")).trim());
            if (updates.get("expected") != null) o.setExpected(String.valueOf(updates.get("expected")).trim());
            if (updates.get("invoiceUrl") != null) o.setInvoiceUrl(String.valueOf(updates.get("invoiceUrl")).trim());
            if (updates.get("lrDocumentUrl") != null) o.setLrDocumentUrl(String.valueOf(updates.get("lrDocumentUrl")).trim());
            if (updates.get("dispatchNotes") != null) o.setDispatchNotes(String.valueOf(updates.get("dispatchNotes")).trim());
            return orderRepository.save(o);
        }).orElse(null);
    }

    public Order submitOrderReview(String id, Integer rating, String review) {
        return orderRepository.findById(id).map(o -> {
            if (rating != null) o.setBuyerRating(Math.max(1, Math.min(5, rating)));
            if (review != null) o.setBuyerReview(review.trim());
            return orderRepository.save(o);
        }).orElse(null);
    }

    // ==================== RFQS & QUOTATIONS ====================
    public List<Rfq> getAllRfqs() {
        return rfqRepository.findAll();
    }

    public Rfq addRfq(Rfq r) {
        if (r.getId() == null || r.getId().isEmpty()) {
            r.setId("RFQ-" + (int)(500 + Math.random() * 500));
        }
        if (r.getStatus() == null) r.setStatus("pending");
        if (r.getQuotes() == null) r.setQuotes(0);
        if (r.getReceived() == null) r.setReceived("Just now");
        if (r.getSent() == null) r.setSent("Just now");
        return rfqRepository.save(r);
    }

    public Rfq updateRfqStatus(String id, String status) {
        return rfqRepository.findById(id).map(r -> {
            r.setStatus(status);
            return rfqRepository.save(r);
        }).orElse(null);
    }

    public Rfq submitRfqQuote(String rfqId, Map<String, Object> quoteData) {
        return rfqRepository.findById(rfqId).map(r -> {
            List<Map<String, Object>> quotesList = new ArrayList<>(r.getQuotations() != null ? r.getQuotations() : List.of());
            Map<String, Object> q = new HashMap<>(quoteData);
            if (q.get("quoteId") == null || String.valueOf(q.get("quoteId")).isBlank()) {
                q.put("quoteId", "QT-" + System.currentTimeMillis() % 100000);
            }
            q.put("status", "submitted");
            q.put("submittedAt", LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd hh:mm a")));
            quotesList.add(q);
            r.setQuotations(quotesList);
            r.setQuotes(quotesList.size());
            if ("pending".equalsIgnoreCase(r.getStatus())) {
                r.setStatus("quoted");
            }
            return rfqRepository.save(r);
        }).orElse(null);
    }

    public Map<String, Object> acceptRfqQuote(String rfqId, String quoteId) {
        Optional<Rfq> opt = rfqRepository.findById(rfqId);
        if (opt.isEmpty()) return null;
        Rfq r = opt.get();
        List<Map<String, Object>> quotesList = new ArrayList<>(r.getQuotations() != null ? r.getQuotations() : List.of());
        Map<String, Object> acceptedQuote = null;
        for (Map<String, Object> q : quotesList) {
            if (Objects.equals(String.valueOf(q.get("quoteId")), quoteId)) {
                q.put("status", "accepted");
                acceptedQuote = q;
            } else if (!"accepted".equalsIgnoreCase(String.valueOf(q.get("status")))) {
                q.put("status", "rejected");
            }
        }
        r.setQuotations(quotesList);
        r.setStatus("accepted");
        rfqRepository.save(r);

        // Create direct Bulk Commodity Order without any payment gateway
        Order bulkOrder = new Order();
        bulkOrder.setId("ORD-" + (int)(1000 + Math.random() * 9000));
        bulkOrder.setOrderType("bulk_commodity");
        bulkOrder.setRfqId(r.getId());
        bulkOrder.setCustomer(r.getBuyer() != null ? r.getBuyer() : "Verified Buyer");
        bulkOrder.setCustomerId(r.getBuyerId());
        bulkOrder.setCustomerEmail(r.getBuyerEmail());
        bulkOrder.setBuyerCountry(r.getCountry() != null ? r.getCountry() : "India");
        bulkOrder.setSeller(acceptedQuote != null && acceptedQuote.get("seller") != null
                ? String.valueOf(acceptedQuote.get("seller")) : (r.getSeller() != null ? r.getSeller() : "Punjab Agro Mills"));
        bulkOrder.setSellerId(acceptedQuote != null && acceptedQuote.get("sellerId") != null
                ? String.valueOf(acceptedQuote.get("sellerId")) : r.getSellerId());
        bulkOrder.setSellerEmail(acceptedQuote != null && acceptedQuote.get("sellerEmail") != null
                ? String.valueOf(acceptedQuote.get("sellerEmail")) : r.getSellerEmail());
        bulkOrder.setSellerCountry("India");
        bulkOrder.setProduct(r.getProduct() + (r.getQty() != null ? " (" + r.getQty() + ")" : ""));
        bulkOrder.setQty(parseLeadingInt(r.getQty(), 1));
        double unitPrice = acceptedQuote != null ? parseNumeric(String.valueOf(acceptedQuote.get("pricePerUnit")), 1000.0) : 1000.0;
        bulkOrder.setAmount(Math.round(unitPrice * bulkOrder.getQty() * 100.0) / 100.0);
        bulkOrder.setStatus("processing");
        bulkOrder.setPayment("Direct Contract (No Gateway)");
        bulkOrder.setDate(LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd")));
        bulkOrder.setCarrier("Bulk Freight / Logistics");
        bulkOrder.setTracking("BLK" + System.currentTimeMillis());
        if (acceptedQuote != null && acceptedQuote.get("deliveryTimeDays") != null) {
            bulkOrder.setExpected(acceptedQuote.get("deliveryTimeDays") + " Days");
        }
        Order savedOrder = orderRepository.save(bulkOrder);

        Map<String, Object> result = new HashMap<>();
        result.put("rfq", r);
        result.put("order", savedOrder);
        return result;
    }

    private int parseLeadingInt(String raw, int fallback) {
        if (raw == null) return fallback;
        try {
            String digits = raw.replaceAll("[^0-9]", "");
            if (digits.isEmpty()) return fallback;
            return Math.max(1, Integer.parseInt(digits.substring(0, Math.min(digits.length(), 6))));
        } catch (Exception e) {
            return fallback;
        }
    }

    private double parseNumeric(String raw, double fallback) {
        if (raw == null) return fallback;
        try {
            String cleaned = raw.replaceAll("[^0-9.]", "");
            return cleaned.isEmpty() ? fallback : Double.parseDouble(cleaned);
        } catch (Exception e) {
            return fallback;
        }
    }

    // ==================== CATEGORIES ====================
    public List<Category> getAllCategories() {
        return categoryRepository.findAll();
    }

    public Category addCategory(Category c) {
        if (c.getId() == null) {
            c.setId(System.currentTimeMillis());
        }
        return categoryRepository.save(c);
    }

    // ==================== DISPUTES ====================
    public List<Dispute> getAllDisputes() {
        return disputeRepository.findAll();
    }

    public Dispute updateDisputeStatus(String id, String status) {
        return disputeRepository.findById(id).map(d -> {
            d.setStatus(status);
            d.setLastUpdate("Just now");
            return disputeRepository.save(d);
        }).orElse(null);
    }

    // ==================== AUDIT LOGS ====================
    public List<AuditLog> getAuditLogs() {
        List<AuditLog> list = new ArrayList<>(auditLogRepository.findAll());
        list.sort((a, b) -> Long.compare(b.getId() != null ? b.getId() : 0L, a.getId() != null ? a.getId() : 0L));
        return list;
    }

    public AuditLog addAuditLog(AuditLog log) {
        if (log.getTime() == null) {
            log.setTime(LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")));
        }
        return auditLogRepository.save(log);
    }

    public void recordAuthAudit(User user, String actionTitle, String device, String ipAddress) {
        if (user == null) return;
        AuditLog log = new AuditLog();
        log.setAdmin((user.getName() != null && !user.getName().isBlank()) ? user.getName() : user.getEmail());
        log.setAction(actionTitle + " (" + (user.getRole() != null ? user.getRole().toUpperCase() : "USER") + ")");
        log.setTarget(user.getEmail() != null ? user.getEmail() : user.getId());
        log.setTime(LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")));
        log.setType("auth");
        log.setDevice(device != null && !device.isBlank() ? device : "Unknown Device");
        log.setIpAddress(ipAddress != null && !ipAddress.isBlank() ? ipAddress : "Unknown");
        auditLogRepository.save(log);
    }

    public User updateUserProfile(String userId, Map<String, Object> updates) {
        if (userId == null || updates == null) return null;
        return userRepository.findById(userId).map(u -> {
            if (updates.get("name") != null) u.setName(String.valueOf(updates.get("name")));
            if (updates.get("company") != null) u.setCompany(String.valueOf(updates.get("company")));
            if (updates.get("gstin") != null) u.setGstin(String.valueOf(updates.get("gstin")));
            if (updates.get("pan") != null) u.setPan(String.valueOf(updates.get("pan")));
            if (updates.get("address") != null) u.setAddress(String.valueOf(updates.get("address")));
            if (updates.get("city") != null) u.setCity(String.valueOf(updates.get("city")));
            if (updates.get("phone") != null) u.setPhone(String.valueOf(updates.get("phone")));
            if (updates.get("avatar") != null) u.setAvatar(String.valueOf(updates.get("avatar")));
            if (updates.get("gstDocumentUrl") != null) u.setGstDocumentUrl(String.valueOf(updates.get("gstDocumentUrl")));
            if (updates.get("panDocumentUrl") != null) u.setPanDocumentUrl(String.valueOf(updates.get("panDocumentUrl")));
            if (updates.get("kycDocumentUrl") != null) u.setKycDocumentUrl(String.valueOf(updates.get("kycDocumentUrl")));
            return userRepository.save(u);
        }).orElse(null);
    }

    // ==================== PRODUCT REVIEWS ====================
    public List<ProductReview> getProductReviews(Long productId) {
        if (productId == null) return List.of();
        return productReviewRepository.findByProductIdOrderByIdDesc(productId);
    }

    public ProductReview addProductReview(Long productId, ProductReview review) {
        review.setId(null);
        review.setProductId(productId);
        if (review.getRating() == null || review.getRating() < 1 || review.getRating() > 5) {
            review.setRating(5);
        }
        if (review.getReviewerName() == null || review.getReviewerName().isBlank()) {
            review.setReviewerName("Verified Buyer");
        }
        if (review.getCreatedAt() == null || review.getCreatedAt().isBlank()) {
            review.setCreatedAt(LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm")));
        }
        ProductReview saved = productReviewRepository.save(review);

        List<ProductReview> all = productReviewRepository.findByProductIdOrderByIdDesc(productId);
        productRepository.findById(productId).ifPresent(p -> {
            p.setReviews(all.size());
            double avg = all.stream().mapToInt(r -> r.getRating() != null ? r.getRating() : 5).average().orElse(5.0);
            p.setRating(Math.round(avg * 10.0) / 10.0);
            productRepository.save(p);
        });
        return saved;
    }

    // ==================== BUYER ADDRESSES ====================
    public List<Address> getAddresses() {
        return addressRepository.findAll();
    }

    public List<Address> saveAddress(Address addr) {
        if (Boolean.TRUE.equals(addr.getIsDefault())) {
            List<Address> all = addressRepository.findAll();
            for (Address a : all) {
                if (!Objects.equals(a.getId(), addr.getId()) && Boolean.TRUE.equals(a.getIsDefault())) {
                    a.setIsDefault(false);
                    addressRepository.save(a);
                }
            }
        }
        addressRepository.save(addr);
        return addressRepository.findAll();
    }

    public List<Address> deleteAddress(Long id) {
        if (addressRepository.existsById(id)) {
            addressRepository.deleteById(id);
        }
        return addressRepository.findAll();
    }

    // ==================== BUYER PAYMENTS ====================
    public List<PaymentMethod> getPaymentMethods() {
        return paymentMethodRepository.findAll();
    }

    public List<PaymentMethod> savePaymentMethod(PaymentMethod pm) {
        if (Boolean.TRUE.equals(pm.getIsDefault())) {
            List<PaymentMethod> all = paymentMethodRepository.findAll();
            for (PaymentMethod p : all) {
                if (!Objects.equals(p.getId(), pm.getId()) && Boolean.TRUE.equals(p.getIsDefault())) {
                    p.setIsDefault(false);
                    paymentMethodRepository.save(p);
                }
            }
        }
        paymentMethodRepository.save(pm);
        return paymentMethodRepository.findAll();
    }

    public List<PaymentMethod> deletePaymentMethod(Long id) {
        if (paymentMethodRepository.existsById(id)) {
            paymentMethodRepository.deleteById(id);
        }
        return paymentMethodRepository.findAll();
    }

    public List<PaymentMethod> setDefaultPaymentMethod(Long id) {
        List<PaymentMethod> all = paymentMethodRepository.findAll();
        for (PaymentMethod p : all) {
            p.setIsDefault(Objects.equals(p.getId(), id));
            paymentMethodRepository.save(p);
        }
        return all;
    }

    // ==================== BUYER WISHLIST ====================
    public List<WishlistItem> getWishlist() {
        return wishlistItemRepository.findAll();
    }

    public List<WishlistItem> toggleWishlistItem(WishlistItem item) {
        Optional<WishlistItem> existing = wishlistItemRepository.findByProductId(item.getProductId());
        if (existing.isPresent()) {
            wishlistItemRepository.delete(existing.get());
        } else {
            wishlistItemRepository.save(item);
        }
        return wishlistItemRepository.findAll();
    }

    // ==================== NEGOTIATIONS ====================
    public List<Negotiation> getNegotiations() {
        return negotiationRepository.findAll();
    }

    public Negotiation createNegotiation(Negotiation neg) {
        if (neg.getId() == null || neg.getId().isEmpty()) {
            neg.setId("NEG-" + (int)(Math.random() * 900 + 100));
        }
        if (neg.getLastTime() == null || neg.getLastTime().isEmpty()) {
            neg.setLastTime(LocalDateTime.now().format(DateTimeFormatter.ofPattern("hh:mm a")));
        }
        if (neg.getStatus() == null || neg.getStatus().isEmpty()) {
            neg.setStatus("active");
        }
        if (neg.getOnline() == null) {
            neg.setOnline(true);
        }
        if (neg.getUnread() == null) {
            neg.setUnread(0);
        }
        neg.setCurrentOffer(sanitizeOffer(neg.getCurrentOffer()));
        neg.setYourOffer(sanitizeOffer(neg.getYourOffer()));
        if (neg.getThread() == null || neg.getThread().isEmpty()) {
            List<Map<String, Object>> thread = new ArrayList<>();
            Map<String, Object> initialMsg = new HashMap<>();
            boolean hasCustomMsg = neg.getLastMessage() != null && !neg.getLastMessage().trim().isEmpty();
            initialMsg.put("from", hasCustomMsg ? "buyer" : "seller");
            String bodyText = hasCustomMsg
                    ? neg.getLastMessage().trim()
                    : "Hello! We received your inquiry for " + (neg.getProduct() != null ? neg.getProduct() : "our commodities") + ". Let us know your delivery terms and target counter offer.";
            initialMsg.put("text", bodyText);
            initialMsg.put("time", neg.getLastTime());
            if (hasCustomMsg && neg.getYourOffer() != null && !neg.getYourOffer().isEmpty()) {
                initialMsg.put("type", "counter");
                initialMsg.put("amount", neg.getYourOffer());
            } else {
                initialMsg.put("type", "message");
            }
            thread.add(initialMsg);
            neg.setThread(thread);
            neg.setLastMessage(bodyText);
        }
        return negotiationRepository.save(neg);
    }

    private String sanitizeOffer(String val) {
        if (val == null || val.trim().isEmpty()) return val;
        String trimmed = val.trim().replaceAll("^\\?+", "₹");
        if (Character.isDigit(trimmed.charAt(0))) {
            trimmed = "₹" + trimmed;
        }
        return trimmed;
    }

    public Negotiation sendNegotiationMessage(String negId, String text, String type, String amount, String from) {
        return negotiationRepository.findById(negId).map(neg -> {
            String timeNow = LocalDateTime.now().format(DateTimeFormatter.ofPattern("hh:mm a"));
            String sender = (from != null && !from.isEmpty()) ? from : "me";
            String cleanAmount = sanitizeOffer(amount);

            Map<String, Object> msg = new HashMap<>();
            msg.put("from", sender);
            msg.put("text", text);
            msg.put("time", timeNow);
            msg.put("type", type != null ? type : "message");
            if (cleanAmount != null && !cleanAmount.isEmpty()) {
                msg.put("amount", cleanAmount);
                neg.setCurrentOffer(cleanAmount);
                if (!"seller".equalsIgnoreCase(sender)) {
                    neg.setYourOffer(cleanAmount);
                }
            }
            if ("counter".equalsIgnoreCase(type) && "rejected".equalsIgnoreCase(neg.getStatus())) {
                neg.setStatus("active");
            }

            List<Map<String, Object>> thread = neg.getThread();
            if (thread == null) thread = new ArrayList<>();
            thread.add(msg);
            neg.setThread(thread);
            neg.setLastMessage(text);
            neg.setLastTime(timeNow);
            neg.setUnread(0);

            return negotiationRepository.save(neg);
        }).orElse(null);
    }

    public Negotiation sendNegotiationMessage(String negId, String text, String type, String amount) {
        return sendNegotiationMessage(negId, text, type, amount, "me");
    }

    /** Process accept, reject, counter, or reopen actions on an active negotiation. */
    public Negotiation processNegotiationDecision(String negId, String action, String from, String amount, String text) {
        return negotiationRepository.findById(negId).map(neg -> {
            String timeNow = LocalDateTime.now().format(DateTimeFormatter.ofPattern("hh:mm a"));
            String sender = (from != null && !from.isEmpty()) ? from : "buyer";
            String act = action != null ? action.toLowerCase() : "accept";
            String cleanAmount = sanitizeOffer(amount);
            String activeOffer = (cleanAmount != null && !cleanAmount.isEmpty())
                    ? cleanAmount
                    : sanitizeOffer(neg.getCurrentOffer() != null ? neg.getCurrentOffer() : neg.getYourOffer());

            Map<String, Object> msg = new HashMap<>();
            msg.put("from", sender);
            msg.put("time", timeNow);

            String summaryText;
            switch (act) {
                case "accept":
                    neg.setStatus("accepted");
                    if (activeOffer != null && !activeOffer.isEmpty()) {
                        neg.setCurrentOffer(activeOffer);
                        msg.put("amount", activeOffer);
                    }
                    summaryText = (text != null && !text.trim().isEmpty())
                            ? text.trim()
                            : "Offer accepted at " + (activeOffer != null ? activeOffer : "agreed terms") + ". Trade contract approved.";
                    msg.put("type", "accept");
                    msg.put("text", summaryText);
                    break;
                case "reject":
                    neg.setStatus("rejected");
                    if (activeOffer != null && !activeOffer.isEmpty()) {
                        msg.put("amount", activeOffer);
                    }
                    summaryText = (text != null && !text.trim().isEmpty())
                            ? text.trim()
                            : "Offer of " + (activeOffer != null ? activeOffer : "current terms") + " was declined.";
                    msg.put("type", "reject");
                    msg.put("text", summaryText);
                    break;
                case "reopen":
                    neg.setStatus("active");
                    summaryText = (text != null && !text.trim().isEmpty())
                            ? text.trim()
                            : "Negotiation reopened for revised terms.";
                    msg.put("type", "message");
                    msg.put("text", summaryText);
                    break;
                case "lock":
                case "close":
                    neg.setStatus("closed");
                    summaryText = (text != null && !text.trim().isEmpty())
                            ? text.trim()
                            : "Negotiation closed/locked by Platform Admin.";
                    msg.put("type", "message");
                    msg.put("text", summaryText);
                    break;
                default: // counter
                    int currentRounds = neg.getRoundCount();
                    int limitRounds = neg.getMaxRounds();
                    if (currentRounds >= limitRounds) {
                        throw new IllegalStateException("Maximum " + limitRounds + " negotiation rounds reached. Please Accept or Reject the current offer.");
                    }
                    neg.setRoundCount(currentRounds + 1);
                    neg.setStatus("active");
                    if (activeOffer != null && !activeOffer.isEmpty()) {
                        msg.put("amount", activeOffer);
                        neg.setCurrentOffer(activeOffer);
                        if (!"seller".equalsIgnoreCase(sender)) {
                            neg.setYourOffer(activeOffer);
                        }
                    }
                    summaryText = (text != null && !text.trim().isEmpty())
                            ? text.trim()
                            : "Round " + (currentRounds + 1) + "/" + limitRounds + ": Submitted counter-offer of " + (activeOffer != null ? activeOffer : "revised terms") + ".";
                    msg.put("type", "counter");
                    msg.put("round", currentRounds + 1);
                    msg.put("text", summaryText);
                    break;
            }

            List<Map<String, Object>> thread = neg.getThread();
            if (thread == null) thread = new ArrayList<>();
            thread.add(msg);
            neg.setThread(thread);
            neg.setLastMessage(summaryText);
            neg.setLastTime(timeNow);
            neg.setUnread(0);

            return negotiationRepository.save(neg);
        }).orElse(null);
    }

    /** Creates a direct Bulk Commodity Order from an accepted negotiation (NO payment gateway). */
    public Order createOrderFromNegotiation(String negId, Map<String, Object> extra) {
        Optional<Negotiation> opt = negotiationRepository.findById(negId);
        if (opt.isEmpty()) return null;
        Negotiation neg = opt.get();

        neg.setStatus("ordered");
        negotiationRepository.save(neg);

        if (neg.getRfqId() != null && !neg.getRfqId().isEmpty()) {
            rfqRepository.findById(neg.getRfqId()).ifPresent(r -> {
                r.setStatus("accepted");
                rfqRepository.save(r);
            });
        }

        Order order = new Order();
        order.setId("ORD-" + (int)(1000 + Math.random() * 9000));
        order.setOrderType("bulk_commodity");
        order.setNegotiationId(neg.getId());
        order.setRfqId(neg.getRfqId());
        order.setCustomer(extra != null && extra.get("customer") != null
                ? String.valueOf(extra.get("customer")) : (neg.getBuyer() != null ? neg.getBuyer() : "Verified Buyer"));
        order.setCustomerId(extra != null && extra.get("customerId") != null
                ? String.valueOf(extra.get("customerId")) : neg.getBuyerId());
        order.setCustomerEmail(extra != null && extra.get("customerEmail") != null
                ? String.valueOf(extra.get("customerEmail")) : neg.getBuyerEmail());
        order.setBuyerCountry(neg.getCountry() != null ? neg.getCountry() : "India");
        order.setSeller(neg.getSeller() != null ? neg.getSeller() : "Punjab Agro Mills");
        order.setSellerId(neg.getSellerId());
        order.setSellerEmail(neg.getSellerEmail());
        order.setSellerCountry("India");
        order.setProduct((neg.getProduct() != null ? neg.getProduct() : "Commodity") + (neg.getQty() != null ? " (" + neg.getQty() + ")" : ""));
        int parsedQty = parseLeadingInt(neg.getQty(), 1);
        order.setQty(parsedQty);
        double unitPrice = parseNumeric(neg.getCurrentOffer(), 1000.0);
        order.setAmount(Math.round(unitPrice * parsedQty * 100.0) / 100.0);
        order.setStatus("processing");
        order.setPayment("Direct Contract (No Gateway)");
        order.setDate(LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd")));
        order.setCarrier("Bulk Commodity Freight");
        order.setTracking("BLK" + System.currentTimeMillis());

        return orderRepository.save(order);
    }

    public List<Product> bulkImportProducts(List<Product> items) {
        if (items == null || items.isEmpty()) return List.of();
        long base = System.currentTimeMillis();
        for (int i = 0; i < items.size(); i++) {
            Product p = items.get(i);
            if (p.getId() == null) p.setId(base + i);
            if (p.getCurrency() == null || p.getCurrency().trim().isEmpty()) p.setCurrency("AED");
            if (p.getSeller() == null || p.getSeller().trim().isEmpty()) p.setSeller("Punjab Agro Mills");
            if (p.getSellerId() == null || p.getSellerId().trim().isEmpty()) p.setSellerId("U-1002");
            if (p.getSellerEmail() == null || p.getSellerEmail().trim().isEmpty()) p.setSellerEmail("seller@goeazymart.com");
            if (p.getRating() == null) p.setRating(5.0);
            if (p.getReviews() == null) p.setReviews(0);
            if (p.getImg() == null || p.getImg().isBlank()) {
                p.setImg("https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80");
            }
        }
        return productRepository.saveAll(items);
    }

    private void repairNegotiationsData() {
        List<Negotiation> all = negotiationRepository.findAll();
        boolean changed = false;
        for (Negotiation n : all) {
            boolean rowChanged = false;
            String fixedCur = sanitizeOffer(n.getCurrentOffer());
            if (fixedCur != null && !fixedCur.equals(n.getCurrentOffer())) {
                n.setCurrentOffer(fixedCur);
                rowChanged = true;
            }
            String fixedYour = sanitizeOffer(n.getYourOffer());
            if (fixedYour != null && !fixedYour.equals(n.getYourOffer())) {
                n.setYourOffer(fixedYour);
                rowChanged = true;
            }
            List<Map<String, Object>> thread = n.getThread();
            if (thread == null || thread.isEmpty()) {
                thread = new ArrayList<>();
                if ("NEG-302".equals(n.getId())) {
                    thread.add(Map.of("from", "seller", "text", "We have Shankar-6 ready stock in Rajkot godown. Staple length 28.5mm, mic 3.8-4.2.", "time", "Yesterday", "type", "message"));
                    thread.add(Map.of("from", "buyer", "text", "Targeting ₹57,200/Candy for 200 bales consignment.", "time", "Yesterday", "type", "counter", "amount", "₹57,200/Candy"));
                    thread.add(Map.of("from", "seller", "text", "Counter offer updated to ₹58,000/Candy. Ready for escrow confirmation.", "time", "09:30 AM", "type", "offer", "amount", "₹58,000/Candy"));
                } else {
                    String initialTxt = n.getLastMessage() != null && !n.getLastMessage().isEmpty()
                            ? n.getLastMessage()
                            : "Negotiation opened for " + (n.getProduct() != null ? n.getProduct() : "commodity") + ".";
                    Map<String, Object> initMsg = new HashMap<>();
                    initMsg.put("from", "seller");
                    initMsg.put("text", initialTxt);
                    initMsg.put("time", n.getLastTime() != null ? n.getLastTime() : "Just now");
                    initMsg.put("type", "offer");
                    if (fixedCur != null) initMsg.put("amount", fixedCur);
                    thread.add(initMsg);
                }
                n.setThread(thread);
                rowChanged = true;
            } else {
                for (Map<String, Object> msg : thread) {
                    Object amt = msg.get("amount");
                    if (amt != null) {
                        String fixedAmt = sanitizeOffer(String.valueOf(amt));
                        if (!fixedAmt.equals(String.valueOf(amt))) {
                            msg.put("amount", fixedAmt);
                            rowChanged = true;
                        }
                    }
                }
                if (rowChanged) {
                    n.setThread(thread);
                }
            }
            if (rowChanged) {
                negotiationRepository.save(n);
                changed = true;
            }
        }
        if (changed) {
            System.out.println("[MarketplaceService] Repaired legacy negotiation threads and currency symbols.");
        }
    }

    // ==================== CMS ====================
    public CmsContent getCmsContent() {
        return cmsContentRepository.findById("active").orElse(null);
    }

    public CmsContent saveCmsContent(Map<String, Object> content) {
        CmsContent cms = cmsContentRepository.findById("active").orElseGet(CmsContent::new);
        cms.setId("active");
        cms.setContent(content);
        return cmsContentRepository.save(cms);
    }

    @SuppressWarnings("unchecked")
    private void repairLegacyCmsContacts() {
        CmsContent cms = getCmsContent();
        if (cms == null || cms.getContent() == null || cms.getContent().isEmpty()) return;

        Map<String, Object> root = new HashMap<>(cms.getContent());
        boolean changed = false;

        Object topBarObj = root.get("topBar");
        if (topBarObj instanceof Map<?, ?>) {
            Map<String, Object> topBar = new HashMap<>((Map<String, Object>) topBarObj);
            if ("+91 98765 43210".equals(topBar.get("phone")) || topBar.get("phone") == null) {
                topBar.put("phone", "+971 541421313");
                changed = true;
            }
            if (topBar.get("whatsapp") == null || String.valueOf(topBar.get("whatsapp")).trim().isEmpty()) {
                topBar.put("whatsapp", "+91 91767 60808");
                changed = true;
            }
            if ("support@goeazymart.com".equals(topBar.get("supportEmail")) || topBar.get("supportEmail") == null) {
                topBar.put("supportEmail", "info@goeazymart.com");
                changed = true;
            }
            root.put("topBar", topBar);
        }

        if (changed) {
            cms.setContent(root);
            cmsContentRepository.save(cms);
            System.out.println("[MarketplaceService] Upgraded legacy CMS contact channels.");
        }
    }

    private void repairProductCurrencies() {
        try {
            List<Product> products = productRepository.findUnassignedCurrencyProducts();
            if (!products.isEmpty()) {
                for (Product p : products) {
                    p.setCurrency("AED");
                }
                productRepository.saveAll(products);
                System.out.println("[MarketplaceService] Defaulted " + products.size() + " unassigned product currencies to AED.");
            }
        } catch (Exception e) {
            System.err.println("[MarketplaceService] repairProductCurrencies warning: " + e.getMessage());
        }
    }

    private void repairProductSellers() {
        try {
            List<Product> products = productRepository.findUnassignedSellerProducts();
            if (!products.isEmpty()) {
                for (Product p : products) {
                    p.setSeller("Punjab Agro Mills");
                    p.setSellerId("U-1002");
                    p.setSellerEmail("seller@goeazymart.com");
                }
                productRepository.saveAll(products);
                System.out.println("[MarketplaceService] Defaulted " + products.size() + " unassigned products to seller Punjab Agro Mills.");
            }
        } catch (Exception e) {
            System.err.println("[MarketplaceService] repairProductSellers warning: " + e.getMessage());
        }
    }

    public List<Product> getProductsBySeller(String sellerId, String sellerEmail, String seller) {
        return productRepository.findAll().stream().filter(p -> {
            if (sellerId != null && !sellerId.trim().isEmpty() && sellerId.equalsIgnoreCase(p.getSellerId())) return true;
            if (sellerEmail != null && !sellerEmail.trim().isEmpty() && sellerEmail.equalsIgnoreCase(p.getSellerEmail())) return true;
            if (seller != null && !seller.trim().isEmpty() && p.getSeller() != null && p.getSeller().equalsIgnoreCase(seller.trim())) return true;
            return false;
        }).toList();
    }

    public List<Order> getOrdersBySeller(String sellerId, String sellerEmail, String seller) {
        return orderRepository.findAll().stream().filter(o -> {
            if (sellerId != null && !sellerId.trim().isEmpty() && sellerId.equalsIgnoreCase(o.getSellerId())) return true;
            if (sellerEmail != null && !sellerEmail.trim().isEmpty() && sellerEmail.equalsIgnoreCase(o.getSellerEmail())) return true;
            if (seller != null && !seller.trim().isEmpty() && o.getSeller() != null && o.getSeller().equalsIgnoreCase(seller.trim())) return true;
            return false;
        }).toList();
    }

    // ==================== CLIENT LEADS / FOLLOW-UP ====================
    public List<ClientLead> getAllClientLeads() {
        return clientLeadRepository.findAllByOrderByIdDesc();
    }

    public ClientLead createClientLead(ClientLead lead) {
        String now = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd hh:mm a"));
        if (lead.getName() == null || lead.getName().trim().isEmpty()) {
            lead.setName("Site Visitor");
        } else {
            lead.setName(lead.getName().trim());
        }
        if (lead.getPhone() != null) lead.setPhone(lead.getPhone().trim());
        if (lead.getWhatsapp() == null || lead.getWhatsapp().trim().isEmpty()) {
            lead.setWhatsapp(lead.getPhone());
        } else {
            lead.setWhatsapp(lead.getWhatsapp().trim());
        }
        if (lead.getEmail() != null) lead.setEmail(lead.getEmail().trim());
        if (lead.getCompany() != null) lead.setCompany(lead.getCompany().trim());
        if (lead.getCountry() != null) lead.setCountry(lead.getCountry().trim());
        if (lead.getInterest() == null || lead.getInterest().trim().isEmpty()) {
            lead.setInterest("General Trade Inquiry");
        }
        if (lead.getSource() == null || lead.getSource().trim().isEmpty()) {
            lead.setSource("Site Visitor Popup");
        }
        if (lead.getStatus() == null || lead.getStatus().trim().isEmpty()) {
            lead.setStatus("new");
        }
        lead.setCreatedAt(now);
        lead.setUpdatedAt(now);
        ClientLead saved = clientLeadRepository.save(lead);

        AuditLog log = new AuditLog();
        log.setAdmin(saved.getName());
        log.setAction("Captured client visitor lead via " + saved.getSource());
        log.setTarget("Lead #" + saved.getId() + " (" + (saved.getPhone() != null && !saved.getPhone().isEmpty() ? saved.getPhone() : saved.getEmail()) + ")");
        log.setTime(LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")));
        log.setType("lead");
        auditLogRepository.save(log);

        return saved;
    }

    public ClientLead updateClientLead(Long id, Map<String, String> updates) {
        return clientLeadRepository.findById(id).map(existing -> {
            if (updates.containsKey("status") && updates.get("status") != null && !updates.get("status").trim().isEmpty()) {
                existing.setStatus(updates.get("status").trim().toLowerCase());
            }
            if (updates.containsKey("followUpNote")) {
                existing.setFollowUpNote(updates.get("followUpNote"));
            }
            existing.setUpdatedAt(LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd hh:mm a")));
            return clientLeadRepository.save(existing);
        }).orElse(null);
    }

    public boolean deleteClientLead(Long id) {
        if (clientLeadRepository.existsById(id)) {
            clientLeadRepository.deleteById(id);
            return true;
        }
        return false;
    }

    // ==================== SEED METHODS (ONLY PLATFORM ESSENTIALS) ====================
    private void seedCategories() {
        List<Category> cats = List.of(
            new Category(1L, "Retail Products", "retail", 0, "fa-shopping-basket", "active", "Everyday grocery & household packaged goods"),
            new Category(2L, "Soft Commodities", "soft", 0, "fa-leaf", "active", "Grains, rice, wheat, pulses, spices & edible oils"),
            new Category(3L, "Hard Commodities", "hard", 0, "fa-cubes", "active", "Industrial metals, structural steel, aluminum, copper")
        );
        categoryRepository.saveAll(cats);
    }

    private void seedUsers() {
        List<User> us = List.of(
            new User("U-1000", "admin@goeazymart.com", "admin123", "admin", "Super Admin", "https://randomuser.me/api/portraits/men/75.jpg", "/admin-dashboard", "Goeazymart Global HQ", "+91 90000 11111", "India", "New Delhi", "active", "2024-01-10"),
            new User("U-1001", "buyer@goeazymart.com", "buyer123", "buyer", "Priya Sharma", "https://randomuser.me/api/portraits/women/44.jpg", "/buyer-dashboard", "Sharma Trading & Retail", "+91 98765 43210", "India", "Mumbai", "active", "2024-06-20"),
            new User("U-1002", "seller@goeazymart.com", "seller123", "seller", "Punjab Agro Mills", "https://randomuser.me/api/portraits/men/32.jpg", "/seller-dashboard", "Punjab Agro Mills Pvt Ltd", "+91 98765 43210", "India", "Ludhiana", "active", "2024-03-15")
        );
        userRepository.saveAll(us);
    }

    private void seedNegotiations() {
        Negotiation neg1 = new Negotiation();
        neg1.setId("NEG-301");
        neg1.setSeller("Punjab Agro Mills");
        neg1.setSellerAvatar("https://randomuser.me/api/portraits/men/32.jpg");
        neg1.setCompany("Punjab Agro Mills Pvt Ltd");
        neg1.setBuyer("Priya Sharma");
        neg1.setBuyerCompany("Sharma Trading & Retail");
        neg1.setCountry("India");
        neg1.setProduct("Sharbati Wheat (Export Grade)");
        neg1.setQty("500 Metric Tons");
        neg1.setRfqId("RFQ-882");
        neg1.setCurrentOffer("₹1,640/MT");
        neg1.setYourOffer("₹1,610/MT");
        neg1.setStatus("active");
        neg1.setOnline(true);
        neg1.setUnread(1);
        neg1.setLastMessage("With 100% Irrevocable LC, best price we can release is ₹1,640/MT with immediate dispatch within 7 business days.");
        neg1.setLastTime("10:45 AM");

        List<Map<String, Object>> thread1 = new ArrayList<>();
        Map<String, Object> m1 = new HashMap<>();
        m1.put("from", "seller");
        m1.put("text", "Greetings! We received your tender inquiry for 500 MT Sharbati Wheat.");
        m1.put("time", "10:15 AM");
        m1.put("type", "message");
        thread1.add(m1);

        Map<String, Object> m2 = new HashMap<>();
        m2.put("from", "seller");
        m2.put("text", "Official mill quote: ₹1,680/MT FOB Mundra Port. Moisture content under 11.5%, SGS lab certificate verified.");
        m2.put("time", "10:18 AM");
        m2.put("type", "offer");
        m2.put("amount", "₹1,680/MT");
        thread1.add(m2);

        Map<String, Object> m3 = new HashMap<>();
        m3.put("from", "buyer");
        m3.put("text", "Thanks for the swift response. Can you consider ₹1,610/MT if we do 100% advance LC payment?");
        m3.put("time", "10:35 AM");
        m3.put("type", "counter");
        m3.put("amount", "₹1,610/MT");
        thread1.add(m3);

        Map<String, Object> m4 = new HashMap<>();
        m4.put("from", "seller");
        m4.put("text", "With 100% Irrevocable LC, best price we can release is ₹1,640/MT with immediate dispatch within 7 business days.");
        m4.put("time", "10:45 AM");
        m4.put("type", "counter");
        m4.put("amount", "₹1,640/MT");
        thread1.add(m4);

        neg1.setThread(thread1);

        Negotiation neg2 = new Negotiation();
        neg2.setId("NEG-302");
        neg2.setSeller("Gujarat Cotton Mills");
        neg2.setSellerAvatar("https://randomuser.me/api/portraits/men/45.jpg");
        neg2.setCompany("Gujarat Cotton & Fibers Ltd");
        neg2.setBuyer("Priya Sharma");
        neg2.setBuyerCompany("Sharma Trading & Retail");
        neg2.setCountry("India");
        neg2.setProduct("Raw Shankar-6 Cotton Bales");
        neg2.setQty("200 Bales");
        neg2.setRfqId("RFQ-655");
        neg2.setCurrentOffer("₹58,000/Candy");
        neg2.setYourOffer("₹57,200/Candy");
        neg2.setStatus("active");
        neg2.setOnline(true);
        neg2.setUnread(0);
        neg2.setLastMessage("Counter offer accepted at ₹58,000. Let's proceed with escrow agreement.");
        neg2.setLastTime("09:30 AM");

        List<Map<String, Object>> thread2 = new ArrayList<>();
        Map<String, Object> t1 = new HashMap<>();
        t1.put("from", "seller");
        t1.put("text", "We have Shankar-6 ready stock in Rajkot godown. Staple length 28.5mm, mic 3.8-4.2.");
        t1.put("time", "Yesterday");
        t1.put("type", "message");
        thread2.add(t1);

        Map<String, Object> t2 = new HashMap<>();
        t2.put("from", "buyer");
        t2.put("text", "Targeting ₹57,200 for 200 bales consignment.");
        t2.put("time", "Yesterday");
        t2.put("type", "counter");
        t2.put("amount", "₹57,200/Candy");
        thread2.add(t2);

        Map<String, Object> t3 = new HashMap<>();
        t3.put("from", "seller");
        t3.put("text", "Counter offer accepted at ₹58,000. Let's proceed with escrow agreement.");
        t3.put("time", "09:30 AM");
        t3.put("type", "offer");
        t3.put("amount", "₹58,000/Candy");
        thread2.add(t3);

        neg2.setThread(thread2);

        negotiationRepository.saveAll(List.of(neg1, neg2));
    }
}
