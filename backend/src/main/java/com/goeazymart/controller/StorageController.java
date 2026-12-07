package com.goeazymart.controller;

import com.goeazymart.service.SupabaseStorageService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/upload")
public class StorageController {

    private final SupabaseStorageService storageService;

    public StorageController(SupabaseStorageService storageService) {
        this.storageService = storageService;
    }

    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> getStatus() {
        return ResponseEntity.ok(Map.of(
                "configured", storageService.isConfigured(),
                "bucket", storageService.getBucketName()
        ));
    }

    @PostMapping("/image")
    public ResponseEntity<?> uploadProductImage(@RequestParam("file") MultipartFile file) {
        if (file == null || file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "No image file provided."));
        }
        String contentType = file.getContentType();
        if (contentType == null || (!contentType.startsWith("image/") && !"application/pdf".equalsIgnoreCase(contentType))) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid file format. Upload an image or PDF."));
        }
        if (!storageService.isConfigured()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of(
                    "configured", false,
                    "error", "Supabase Storage service key not configured."
            ));
        }

        try {
            String publicUrl = storageService.uploadImage(file.getBytes(), contentType, file.getOriginalFilename());
            return ResponseEntity.ok(Map.of(
                    "url", publicUrl,
                    "format", contentType,
                    "bucket", storageService.getBucketName()
            ));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "error", "Failed to upload image: " + e.getMessage()
            ));
        }
    }
}
