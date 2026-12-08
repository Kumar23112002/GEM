package com.goeazymart.controller;

import com.goeazymart.model.User;
import com.goeazymart.service.MarketplaceService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final MarketplaceService service;

    public AuthController(MarketplaceService service) {
        this.service = service;
    }

    private String extractClientIp(HttpServletRequest request) {
        if (request == null) return "Unknown";
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.trim().isEmpty()) {
            return xff.split(",")[0].trim();
        }
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.trim().isEmpty()) {
            return realIp.trim();
        }
        String ip = request.getRemoteAddr();
        if ("0:0:0:0:0:0:0:1".equals(ip) || "::1".equals(ip)) {
            return "127.0.0.1";
        }
        return ip != null ? ip : "Unknown";
    }

    private String parseDeviceFromUserAgent(String ua, String explicitDevice) {
        if (explicitDevice != null && !explicitDevice.trim().isEmpty()) {
            return explicitDevice.trim();
        }
        if (ua == null || ua.isBlank()) return "Unknown Device";
        String os = ua.contains("Windows") ? "Windows"
                : ua.contains("Android") ? "Android"
                : (ua.contains("iPhone") || ua.contains("iPad")) ? "iOS"
                : ua.contains("Mac OS") ? "macOS"
                : ua.contains("Linux") ? "Linux" : "Desktop";
        String browser = ua.contains("Edg/") ? "Edge"
                : ua.contains("Chrome/") ? "Chrome"
                : ua.contains("Firefox/") ? "Firefox"
                : ua.contains("Safari/") ? "Safari" : "Browser";
        return browser + " on " + os;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> credentials, HttpServletRequest request) {
        String email = credentials.get("email");
        String password = credentials.get("password");

        User user = service.authenticate(email, password);
        Map<String, Object> resp = new HashMap<>();

        if (user != null) {
            String device = parseDeviceFromUserAgent(request != null ? request.getHeader("User-Agent") : null, credentials.get("device"));
            String ip = extractClientIp(request);
            service.recordAuthAudit(user, "User Sign-In", device, ip);
            resp.put("success", true);
            resp.put("user", user);
            resp.put("device", device);
            resp.put("ipAddress", ip);
            return ResponseEntity.ok(resp);
        } else {
            resp.put("success", false);
            resp.put("message", "Invalid email or password");
            return ResponseEntity.status(401).body(resp);
        }
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody User user, HttpServletRequest request) {
        User created = service.registerUser(user);
        String device = parseDeviceFromUserAgent(request != null ? request.getHeader("User-Agent") : null, null);
        String ip = extractClientIp(request);
        service.recordAuthAudit(created, "Account Registered", device, ip);
        Map<String, Object> resp = new HashMap<>();
        resp.put("success", true);
        resp.put("user", created);
        return ResponseEntity.ok(resp);
    }

    @PutMapping("/users/{id}")
    public ResponseEntity<?> updateProfile(@PathVariable(name = "id") String id, @RequestBody Map<String, Object> updates) {
        User updated = service.updateUserProfile(id, updates);
        if (updated != null) {
            return ResponseEntity.ok(Map.of("success", true, "user", updated));
        }
        return ResponseEntity.notFound().build();
    }

    @PostMapping("/send-otp")
    public ResponseEntity<?> sendRegistrationOtp(@RequestBody Map<String, String> body) {
        return ResponseEntity.ok(service.requestRegistrationOtp(body.get("email")));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(@RequestBody Map<String, String> body) {
        Map<String, Object> res = service.requestPasswordResetOtp(body.get("identifier"));
        if (Boolean.TRUE.equals(res.get("success"))) {
            return ResponseEntity.ok(res);
        }
        return ResponseEntity.badRequest().body(res);
    }

    @PostMapping("/verify-otp")
    public ResponseEntity<?> verifyOtp(@RequestBody Map<String, String> body) {
        boolean valid = service.verifyOtpCode(body.get("email"), body.get("otp"));
        if (valid) {
            return ResponseEntity.ok(Map.of("success", true, "message", "OTP verified successfully."));
        }
        return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Invalid or expired OTP code."));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(@RequestBody Map<String, String> body) {
        Map<String, Object> res = service.resetPasswordWithOtp(body.get("email"), body.get("otp"), body.get("newPassword"));
        if (Boolean.TRUE.equals(res.get("success"))) {
            return ResponseEntity.ok(res);
        }
        return ResponseEntity.badRequest().body(res);
    }
}
