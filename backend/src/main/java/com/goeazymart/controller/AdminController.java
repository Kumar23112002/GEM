package com.goeazymart.controller;

import com.goeazymart.model.AuditLog;
import com.goeazymart.model.Dispute;
import com.goeazymart.model.User;
import com.goeazymart.service.MarketplaceService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final MarketplaceService service;

    public AdminController(MarketplaceService service) {
        this.service = service;
    }

    @GetMapping("/stats")
    public Map<String, Object> getStats() {
        Map<String, Object> stats = new HashMap<>();
        List<User> users = service.getAllUsers();
        stats.put("totalUsers", users.size());
        stats.put("buyers", users.stream().filter(u -> "buyer".equalsIgnoreCase(u.getRole())).count());
        stats.put("sellers", users.stream().filter(u -> "seller".equalsIgnoreCase(u.getRole())).count());
        stats.put("openDisputes", service.getAllDisputes().stream()
                .filter(d -> "open".equalsIgnoreCase(d.getStatus()) || "escalated".equalsIgnoreCase(d.getStatus()))
                .count());
        stats.put("totalRevenue", 24000000);
        return stats;
    }

    @GetMapping("/users")
    public List<User> getUsers() {
        return service.getAllUsers();
    }

    @PutMapping("/users/{id}/status")
    public ResponseEntity<User> updateUserStatus(@PathVariable(name = "id") String id, @RequestBody Map<String, String> body) {
        String status = body.get("status");
        String kycStatus = body.get("kycStatus");
        User updated = service.updateUserStatus(id, status, kycStatus);
        if (updated != null) return ResponseEntity.ok(updated);
        return ResponseEntity.notFound().build();
    }

    @GetMapping("/disputes")
    public List<Dispute> getDisputes() {
        return service.getAllDisputes();
    }

    @PutMapping("/disputes/{id}/status")
    public ResponseEntity<Dispute> updateDisputeStatus(@PathVariable(name = "id") String id, @RequestBody Map<String, String> body) {
        String status = body.get("status");
        Dispute updated = service.updateDisputeStatus(id, status);
        if (updated != null) return ResponseEntity.ok(updated);
        return ResponseEntity.notFound().build();
    }

    @GetMapping("/audit")
    public List<AuditLog> getAuditLogs() {
        return service.getAuditLogs();
    }

    @GetMapping("/rfqs")
    public List<com.goeazymart.model.Rfq> getAllRfqs() {
        return service.getAllRfqs();
    }

    @PutMapping("/rfqs/{id}/status")
    public ResponseEntity<?> updateRfqStatus(@PathVariable(name = "id") String id, @RequestBody Map<String, String> body) {
        com.goeazymart.model.Rfq updated = service.updateRfqStatus(id, body.get("status"));
        if (updated != null) return ResponseEntity.ok(updated);
        return ResponseEntity.notFound().build();
    }

    @PostMapping("/products/bulk")
    public ResponseEntity<?> bulkImportProducts(@RequestBody List<com.goeazymart.model.Product> products) {
        return ResponseEntity.ok(service.bulkImportProducts(products));
    }

    @PostMapping("/negotiations/{id}/lock")
    public ResponseEntity<?> lockNegotiation(@PathVariable(name = "id") String id, @RequestBody(required = false) Map<String, String> body) {
        String reason = body != null ? body.get("reason") : "Negotiation locked/closed by Admin.";
        com.goeazymart.model.Negotiation updated = service.processNegotiationDecision(id, "lock", "admin", null, reason);
        if (updated != null) return ResponseEntity.ok(updated);
        return ResponseEntity.notFound().build();
    }
}
