package com.goeazymart.model;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.*;
import java.util.*;

@Entity
@Table(name = "rfqs")
public class Rfq {

    @Id
    private String id;

    private String buyer;

    @Column(length = 100)
    private String buyerId;

    @Column(length = 150)
    private String buyerEmail;

    private String company;
    private String country;
    private String seller;

    @Column(length = 100)
    private String sellerId;

    @Column(length = 150)
    private String sellerEmail;

    private Long productId;

    @Column(columnDefinition = "TEXT")
    private String product;

    private String qty;
    private String grade;
    private String deliveryLocation;
    private String requiredDeliveryDate;
    private String packaging;

    @Column(length = 10)
    private String currency;

    private String targetPrice;
    private String yourTarget;
    private String status;
    private String received;
    private String sent;
    private String deadline;
    private Integer quotes;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(columnDefinition = "TEXT")
    private String quotationsJson;

    @Transient
    private List<Map<String, Object>> quotations = new ArrayList<>();

    private static final ObjectMapper mapper = new ObjectMapper();

    public Rfq() {}

    public Rfq(String id, String buyer, String company, String country, String seller, String product, String qty, String targetPrice, String yourTarget, String status, String received, String sent, String deadline, Integer quotes) {
        this.id = id;
        this.buyer = buyer;
        this.company = company;
        this.country = country;
        this.seller = seller;
        this.product = product;
        this.qty = qty;
        this.targetPrice = targetPrice;
        this.yourTarget = yourTarget;
        this.status = status;
        this.received = received;
        this.sent = sent;
        this.deadline = deadline;
        this.quotes = quotes;
    }

    @PostLoad
    public void onLoad() {
        if (quotationsJson != null && !quotationsJson.isEmpty()) {
            try {
                this.quotations = mapper.readValue(quotationsJson, new TypeReference<List<Map<String, Object>>>() {});
            } catch (Exception e) {
                this.quotations = new ArrayList<>();
            }
        }
    }

    @PrePersist
    @PreUpdate
    public void onSave() {
        if (quotations != null && !quotations.isEmpty()) {
            try {
                this.quotationsJson = mapper.writeValueAsString(quotations);
            } catch (Exception e) {
                this.quotationsJson = "[]";
            }
        } else if (this.quotationsJson == null || this.quotationsJson.isEmpty()) {
            this.quotationsJson = "[]";
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getBuyer() { return buyer; }
    public void setBuyer(String buyer) { this.buyer = buyer; }

    public String getBuyerId() { return buyerId; }
    public void setBuyerId(String buyerId) { this.buyerId = buyerId; }

    public String getBuyerEmail() { return buyerEmail; }
    public void setBuyerEmail(String buyerEmail) { this.buyerEmail = buyerEmail; }

    public String getCompany() { return company; }
    public void setCompany(String company) { this.company = company; }

    public String getCountry() { return country; }
    public void setCountry(String country) { this.country = country; }

    public String getSeller() { return seller; }
    public void setSeller(String seller) { this.seller = seller; }

    public String getSellerId() { return sellerId; }
    public void setSellerId(String sellerId) { this.sellerId = sellerId; }

    public String getSellerEmail() { return sellerEmail; }
    public void setSellerEmail(String sellerEmail) { this.sellerEmail = sellerEmail; }

    public Long getProductId() { return productId; }
    public void setProductId(Long productId) { this.productId = productId; }

    public String getProduct() { return product; }
    public void setProduct(String product) { this.product = product; }

    public String getQty() { return qty; }
    public void setQty(String qty) { this.qty = qty; }

    public String getGrade() { return grade; }
    public void setGrade(String grade) { this.grade = grade; }

    public String getDeliveryLocation() { return deliveryLocation; }
    public void setDeliveryLocation(String deliveryLocation) { this.deliveryLocation = deliveryLocation; }

    public String getRequiredDeliveryDate() { return requiredDeliveryDate; }
    public void setRequiredDeliveryDate(String requiredDeliveryDate) { this.requiredDeliveryDate = requiredDeliveryDate; }

    public String getPackaging() { return packaging; }
    public void setPackaging(String packaging) { this.packaging = packaging; }

    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }

    public String getTargetPrice() { return targetPrice; }
    public void setTargetPrice(String targetPrice) { this.targetPrice = targetPrice; }

    public String getYourTarget() { return yourTarget; }
    public void setYourTarget(String yourTarget) { this.yourTarget = yourTarget; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getReceived() { return received; }
    public void setReceived(String received) { this.received = received; }

    public String getSent() { return sent; }
    public void setSent(String sent) { this.sent = sent; }

    public String getDeadline() { return deadline; }
    public void setDeadline(String deadline) { this.deadline = deadline; }

    public Integer getQuotes() { return quotes; }
    public void setQuotes(Integer quotes) { this.quotes = quotes; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public String getQuotationsJson() { return quotationsJson; }
    public void setQuotationsJson(String quotationsJson) { this.quotationsJson = quotationsJson; }

    public List<Map<String, Object>> getQuotations() {
        if ((this.quotations == null || this.quotations.isEmpty())
                && this.quotationsJson != null && !this.quotationsJson.isEmpty() && !"[]".equals(this.quotationsJson)) {
            onLoad();
        }
        return quotations;
    }

    public void setQuotations(List<Map<String, Object>> quotations) {
        this.quotations = quotations != null ? quotations : new ArrayList<>();
        try {
            this.quotationsJson = mapper.writeValueAsString(this.quotations);
        } catch (Exception e) {
            this.quotationsJson = "[]";
        }
    }
}
