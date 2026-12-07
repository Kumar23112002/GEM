package com.goeazymart.model;

import jakarta.persistence.*;

@Entity
@Table(name = "orders")
public class Order {

    @Id
    private String id;

    private String customer;

    @Column(length = 100)
    private String customerId;

    @Column(length = 150)
    private String customerEmail;

    private String buyerCountry;
    private String seller;

    @Column(length = 100)
    private String sellerId;

    @Column(length = 150)
    private String sellerEmail;

    private String sellerCountry;

    @Column(columnDefinition = "TEXT")
    private String product;

    private Integer qty;
    private Double amount;
    private String status;
    private String date;
    private String payment;
    private String carrier;
    private String tracking;
    private String expected;
    private Double commission;

    @Column(length = 40)
    private String orderType;

    @Column(length = 100)
    private String rfqId;

    @Column(length = 100)
    private String negotiationId;

    @Column(columnDefinition = "TEXT")
    private String invoiceUrl;

    @Column(columnDefinition = "TEXT")
    private String lrDocumentUrl;

    @Column(columnDefinition = "TEXT")
    private String dispatchNotes;

    private Integer buyerRating;

    @Column(columnDefinition = "TEXT")
    private String buyerReview;

    public Order() {}

    public Order(String id, String customer, String buyerCountry, String seller, String sellerCountry, String product, Integer qty, Double amount, String status, String date, String payment, String carrier, String tracking, String expected, Double commission) {
        this.id = id;
        this.customer = customer;
        this.buyerCountry = buyerCountry;
        this.seller = seller;
        this.sellerCountry = sellerCountry;
        this.product = product;
        this.qty = qty;
        this.amount = amount;
        this.status = status;
        this.date = date;
        this.payment = payment;
        this.carrier = carrier;
        this.tracking = tracking;
        this.expected = expected;
        this.commission = commission;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getCustomer() { return customer; }
    public void setCustomer(String customer) { this.customer = customer; }

    public String getCustomerId() { return customerId; }
    public void setCustomerId(String customerId) { this.customerId = customerId; }

    public String getCustomerEmail() { return customerEmail; }
    public void setCustomerEmail(String customerEmail) { this.customerEmail = customerEmail; }

    public String getBuyerCountry() { return buyerCountry; }
    public void setBuyerCountry(String buyerCountry) { this.buyerCountry = buyerCountry; }

    public String getSeller() { return seller; }
    public void setSeller(String seller) { this.seller = seller; }

    public String getSellerId() { return sellerId; }
    public void setSellerId(String sellerId) { this.sellerId = sellerId; }

    public String getSellerEmail() { return sellerEmail; }
    public void setSellerEmail(String sellerEmail) { this.sellerEmail = sellerEmail; }

    public String getSellerCountry() { return sellerCountry; }
    public void setSellerCountry(String sellerCountry) { this.sellerCountry = sellerCountry; }

    public String getProduct() { return product; }
    public void setProduct(String product) { this.product = product; }

    public Integer getQty() { return qty; }
    public void setQty(Integer qty) { this.qty = qty; }

    public Double getAmount() { return amount; }
    public void setAmount(Double amount) { this.amount = amount; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getDate() { return date; }
    public void setDate(String date) { this.date = date; }

    public String getPayment() { return payment; }
    public void setPayment(String payment) { this.payment = payment; }

    public String getCarrier() { return carrier; }
    public void setCarrier(String carrier) { this.carrier = carrier; }

    public String getTracking() { return tracking; }
    public void setTracking(String tracking) { this.tracking = tracking; }

    public String getExpected() { return expected; }
    public void setExpected(String expected) { this.expected = expected; }

    public Double getCommission() { return commission; }
    public void setCommission(Double commission) { this.commission = commission; }

    public String getOrderType() { return orderType; }
    public void setOrderType(String orderType) { this.orderType = orderType; }

    public String getRfqId() { return rfqId; }
    public void setRfqId(String rfqId) { this.rfqId = rfqId; }

    public String getNegotiationId() { return negotiationId; }
    public void setNegotiationId(String negotiationId) { this.negotiationId = negotiationId; }

    public String getInvoiceUrl() { return invoiceUrl; }
    public void setInvoiceUrl(String invoiceUrl) { this.invoiceUrl = invoiceUrl; }

    public String getLrDocumentUrl() { return lrDocumentUrl; }
    public void setLrDocumentUrl(String lrDocumentUrl) { this.lrDocumentUrl = lrDocumentUrl; }

    public String getDispatchNotes() { return dispatchNotes; }
    public void setDispatchNotes(String dispatchNotes) { this.dispatchNotes = dispatchNotes; }

    public Integer getBuyerRating() { return buyerRating; }
    public void setBuyerRating(Integer buyerRating) { this.buyerRating = buyerRating; }

    public String getBuyerReview() { return buyerReview; }
    public void setBuyerReview(String buyerReview) { this.buyerReview = buyerReview; }
}
