package com.kaizenq.lms.controller;

import com.kaizenq.lms.service.CourseJsonService;
import com.kaizenq.lms.service.RazorpayService;
import com.kaizenq.lms.service.SupabaseService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
public class LmsApiController {
    private final CourseJsonService courseJsonService;
    private final RazorpayService razorpayService;
    private final SupabaseService supabaseService;

    public LmsApiController(CourseJsonService courseJsonService, RazorpayService razorpayService, SupabaseService supabaseService) {
        this.courseJsonService = courseJsonService;
        this.razorpayService = razorpayService;
        this.supabaseService = supabaseService;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of(
                "status", "ok",
                "backend", "java-21-spring-boot",
                "database", "supabase",
                "storage", "supabase-buckets",
                "timestamp", Instant.now().toString()
        );
    }

    @GetMapping("/courses")
    public ResponseEntity<?> listCourses() throws Exception {
        List<Map<String, Object>> courses = courseJsonService.listCourses();
        return ResponseEntity.ok(Map.of("success", true, "data", Map.of("courses", courses, "total", courses.size())));
    }

    @GetMapping("/courses/{slugOrId}")
    public ResponseEntity<?> getCourse(@PathVariable String slugOrId) throws Exception {
        return courseJsonService.getCourseBySlugOrId(slugOrId)
                .<ResponseEntity<?>>map(course -> ResponseEntity.ok(Map.of("success", true, "data", course)))
                .orElseGet(() -> ResponseEntity.status(404).body(Map.of("success", false, "message", "Course not found")));
    }

    @PostMapping("/payments/create-order")
    public ResponseEntity<?> createOrder(@RequestBody Map<String, Object> body) throws Exception {
        String courseId = String.valueOf(body.getOrDefault("courseId", ""));
        var courseOpt = courseJsonService.getCourseBySlugOrId(courseId);
        if (courseOpt.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Course not found"));
        }
        Map<String, Object> course = courseOpt.get();
        double price = Double.parseDouble(String.valueOf(course.getOrDefault("price", 0)));
        if (price <= 0) {
            return ResponseEntity.ok(Map.of("success", true, "freeCourse", true, "amount", 0));
        }
        if (!razorpayService.isConfigured()) {
            return ResponseEntity.status(503).body(Map.of("success", false, "message", "Razorpay keys not configured on backend"));
        }
        long paise = Math.round(price * 100);
        String receipt = "kq_" + UUID.randomUUID().toString().substring(0, 12);
        Map<String, Object> order = razorpayService.createOrder(paise, receipt, Map.of("courseId", courseId));
        return ResponseEntity.ok(Map.of(
                "success", true,
                "razorpayOrderId", order.get("id"),
                "keyId", razorpayService.getPublicKeyId(),
                "amount", price,
                "amountInPaise", paise,
                "currency", "INR"
        ));
    }

    @PostMapping("/payments/verify")
    public ResponseEntity<?> verifyPayment(@RequestBody Map<String, Object> body) throws Exception {
        String orderId = String.valueOf(body.getOrDefault("razorpay_order_id", ""));
        String paymentId = String.valueOf(body.getOrDefault("razorpay_payment_id", ""));
        String signature = String.valueOf(body.getOrDefault("razorpay_signature", ""));
        if (!razorpayService.verifySignature(orderId, paymentId, signature)) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Invalid Razorpay signature"));
        }
        supabaseService.insertRow("payments", Map.of(
                "razorpay_order_id", orderId,
                "razorpay_payment_id", paymentId,
                "razorpay_signature", signature,
                "course_id", String.valueOf(body.getOrDefault("courseId", "")),
                "user_id", String.valueOf(body.getOrDefault("studentId", "")),
                "status", "paid"
        ));
        return ResponseEntity.ok(Map.of("success", true, "verified", true));
    }

    @GetMapping("/certificates/verify/{verificationId}")
    public ResponseEntity<?> verifyCertificate(@PathVariable String verificationId) throws Exception {
        List<Map<String, Object>> found = supabaseService.selectBy("certificates", "verification_id", verificationId);
        if (found.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("success", false, "error", "Certificate Not Found"));
        }
        return ResponseEntity.ok(Map.of("success", true, "data", found.get(0)));
    }

    @PostMapping("/certificates/register")
    public ResponseEntity<?> registerCertificate(@RequestBody Map<String, Object> body) throws Exception {
        String verificationId = String.valueOf(body.getOrDefault("verificationId", ""));
        if (verificationId.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "verificationId required"));
        }
        supabaseService.insertRow("certificates", Map.of(
                "verification_id", verificationId,
                "course_id", String.valueOf(body.getOrDefault("courseId", "")),
                "student_name", String.valueOf(body.getOrDefault("studentName", "")),
                "course_title", String.valueOf(body.getOrDefault("courseTitle", ""))
        ));
        return ResponseEntity.ok(Map.of("success", true, "verificationId", verificationId));
    }

    @PostMapping("/inquiries")
    public ResponseEntity<?> submitInquiry(@RequestBody Map<String, Object> body) throws Exception {
        supabaseService.insertRow("inquiries", Map.of(
                "full_name", String.valueOf(body.getOrDefault("fullName", "")),
                "work_email", String.valueOf(body.getOrDefault("workEmail", "")),
                "institution_details", String.valueOf(body.getOrDefault("institutionDetails", "")),
                "inquiry_type", String.valueOf(body.getOrDefault("inquiryType", "institutional"))
        ));
        return ResponseEntity.ok(Map.of("success", true, "message", "Inquiry saved"));
    }
}
