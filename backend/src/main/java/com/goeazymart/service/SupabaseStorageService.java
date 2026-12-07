package com.goeazymart.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.UUID;

@Service
public class SupabaseStorageService {

    @Value("${supabase.url:https://hnlmhelhswjehgrtpabq.supabase.co}")
    private String supabaseUrl;

    @Value("${supabase.service-key:}")
    private String supabaseServiceKey;

    @Value("${supabase.bucket:product-images}")
    private String bucketName;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    private volatile boolean bucketVerified = false;

    public boolean isConfigured() {
        return supabaseUrl != null && !supabaseUrl.trim().isEmpty()
                && supabaseServiceKey != null && !supabaseServiceKey.trim().isEmpty();
    }

    public String getBucketName() {
        return bucketName;
    }

    /**
     * Ensures the configured Supabase Storage bucket exists and is public.
     */
    public synchronized void ensureBucketExists() {
        if (!isConfigured() || bucketVerified) {
            return;
        }
        String baseUrl = supabaseUrl.replaceAll("/+$", "");
        try {
            HttpRequest checkReq = HttpRequest.newBuilder()
                    .uri(URI.create(baseUrl + "/storage/v1/bucket/" + bucketName))
                    .timeout(Duration.ofSeconds(10))
                    .header("Authorization", "Bearer " + supabaseServiceKey)
                    .header("apikey", supabaseServiceKey)
                    .GET()
                    .build();

            HttpResponse<String> checkRes = httpClient.send(checkReq, HttpResponse.BodyHandlers.ofString());
            if (checkRes.statusCode() >= 200 && checkRes.statusCode() < 300) {
                bucketVerified = true;
                return;
            }

            String payload = "{\"id\":\"" + bucketName + "\",\"name\":\"" + bucketName + "\",\"public\":true}";
            HttpRequest createReq = HttpRequest.newBuilder()
                    .uri(URI.create(baseUrl + "/storage/v1/bucket"))
                    .timeout(Duration.ofSeconds(10))
                    .header("Authorization", "Bearer " + supabaseServiceKey)
                    .header("apikey", supabaseServiceKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(payload))
                    .build();

            HttpResponse<String> createRes = httpClient.send(createReq, HttpResponse.BodyHandlers.ofString());
            if (createRes.statusCode() >= 200 && createRes.statusCode() < 300) {
                bucketVerified = true;
            }
        } catch (Exception e) {
            System.err.println("[SupabaseStorageService] Bucket check notice: " + e.getMessage());
        }
    }

    /**
     * Uploads image bytes to Supabase Storage and returns its public CDN URL.
     */
    public String uploadImage(byte[] bytes, String contentType, String originalFilename) throws Exception {
        if (!isConfigured()) {
            throw new IllegalStateException("Supabase Storage key is not configured.");
        }
        ensureBucketExists();

        String safeContentType = (contentType != null && (contentType.startsWith("image/") || "application/pdf".equalsIgnoreCase(contentType)))
                ? contentType
                : "image/webp";
        String ext = extensionFrom(safeContentType, originalFilename);
        String objectPath = "uploads/" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 8) + "." + ext;
        String baseUrl = supabaseUrl.replaceAll("/+$", "");

        HttpRequest uploadReq = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/storage/v1/object/" + bucketName + "/" + objectPath))
                .timeout(Duration.ofSeconds(25))
                .header("Authorization", "Bearer " + supabaseServiceKey)
                .header("apikey", supabaseServiceKey)
                .header("Content-Type", safeContentType)
                .header("x-upsert", "true")
                .header("cache-control", "public, max-age=31536000")
                .POST(HttpRequest.BodyPublishers.ofByteArray(bytes))
                .build();

        HttpResponse<String> res = httpClient.send(uploadReq, HttpResponse.BodyHandlers.ofString());
        if (res.statusCode() < 200 || res.statusCode() >= 300) {
            throw new RuntimeException("Supabase upload failed (" + res.statusCode() + "): " + res.body());
        }

        return baseUrl + "/storage/v1/object/public/" + bucketName + "/" + objectPath;
    }

    private String extensionFrom(String contentType, String originalFilename) {
        if (contentType.contains("pdf")) return "pdf";
        if (contentType.contains("webp")) return "webp";
        if (contentType.contains("png")) return "png";
        if (contentType.contains("gif")) return "gif";
        if (contentType.contains("jpeg") || contentType.contains("jpg")) return "jpg";
        if (originalFilename != null && originalFilename.contains(".")) {
            String ext = originalFilename.substring(originalFilename.lastIndexOf('.') + 1).toLowerCase().replaceAll("[^a-z0-9]", "");
            if (!ext.isEmpty() && ext.length() <= 5) return ext;
        }
        return "webp";
    }
}
