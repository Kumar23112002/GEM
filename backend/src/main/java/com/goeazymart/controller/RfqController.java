package com.goeazymart.controller;

import com.goeazymart.model.Rfq;
import com.goeazymart.service.MarketplaceService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/rfqs")
public class RfqController {

    private final MarketplaceService service;

    public RfqController(MarketplaceService service) {
        this.service = service;
    }

    @GetMapping
    public List<Rfq> getRfqs() {
        return service.getAllRfqs();
    }

    @PostMapping
    public ResponseEntity<Rfq> createRfq(@RequestBody Rfq rfq) {
        Rfq created = service.addRfq(rfq);
        return ResponseEntity.ok(created);
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<Rfq> updateStatus(@PathVariable String id, @RequestBody Map<String, String> body) {
        String status = body.get("status");
        Rfq updated = service.updateRfqStatus(id, status);
        if (updated != null) return ResponseEntity.ok(updated);
        return ResponseEntity.notFound().build();
    }

    @PostMapping("/{id}/quote")
    public ResponseEntity<Rfq> submitQuote(@PathVariable String id, @RequestBody Map<String, Object> quoteBody) {
        Rfq updated = service.submitRfqQuote(id, quoteBody);
        if (updated != null) return ResponseEntity.ok(updated);
        return ResponseEntity.notFound().build();
    }

    @PostMapping("/{id}/quotes/{quoteId}/accept")
    public ResponseEntity<?> acceptQuote(@PathVariable String id, @PathVariable String quoteId) {
        Map<String, Object> result = service.acceptRfqQuote(id, quoteId);
        if (result != null) return ResponseEntity.ok(result);
        return ResponseEntity.notFound().build();
    }
}
