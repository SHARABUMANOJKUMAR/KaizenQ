import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;

/**
 * Zero-dependency Java 21 JSON Backend Server for KaizenQ LMS.
 * Handles courses, internships, certificates, inquiries, and Razorpay signature verification
 * backed cleanly by JSON files under ../data.
 *
 * Run directly with JDK 21:
 *   java backend-java/standalone/KaizenQJsonServer.java
 */
public class KaizenQJsonServer {
    private static final int PORT = Integer.parseInt(System.getenv().getOrDefault("PORT", "8080"));
    private static final Path DATA_DIR = resolveDataDir();
    private static final Path COURSES_DIR = DATA_DIR.resolve("courses");
    private static final Path CERTS_DIR = DATA_DIR.resolve("certificates");
    private static final String RAZORPAY_SECRET = System.getenv().getOrDefault("RAZORPAY_KEY_SECRET", "");
    private static final Map<String, String> CERT_CACHE = new ConcurrentHashMap<>();

    private static Path resolveDataDir() {
        String override = System.getenv("DATA_DIR");
        if (override != null && !override.isBlank()) {
            return Path.of(override).toAbsolutePath().normalize();
        }
        Path cwdData = Path.of("data").toAbsolutePath().normalize();
        if (Files.isDirectory(cwdData)) return cwdData;
        return Path.of("../data").toAbsolutePath().normalize();
    }

    public static void main(String[] args) throws IOException {
        Files.createDirectories(CERTS_DIR);
        HttpServer server = HttpServer.create(new InetSocketAddress(PORT), 0);
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());

        server.createContext("/api/health", exchange -> {
            if (handleCors(exchange)) return;
            String json = "{\"status\":\"ok\",\"backend\":\"java-21-json\",\"dataDir\":\""
                    + escapeJson(DATA_DIR.toString()) + "\",\"timestamp\":\"" + Instant.now() + "\"}";
            sendJson(exchange, 200, json);
        });

        server.createContext("/api/courses", exchange -> {
            if (handleCors(exchange)) return;
            String path = exchange.getRequestURI().getPath();
            if ("/api/courses".equals(path) || "/api/courses/".equals(path)) {
                Path indexFile = COURSES_DIR.resolve("index.json");
                if (!Files.exists(indexFile)) {
                    sendJson(exchange, 404, "{\"success\":false,\"message\":\"index.json not found\"}");
                    return;
                }
                String arr = Files.readString(indexFile, StandardCharsets.UTF_8);
                sendJson(exchange, 200, "{\"success\":true,\"data\":{\"courses\":" + arr + "}}");
                return;
            }
            String sub = path.substring("/api/courses/".length());
            boolean wantsModules = sub.endsWith("/modules");
            String slug = (wantsModules ? sub.substring(0, sub.length() - "/modules".length()) : sub)
                    .replaceAll("[^a-zA-Z0-9_-]", "");
            Path courseFile = COURSES_DIR.resolve(slug + ".json");
            if (!Files.exists(courseFile)) {
                sendJson(exchange, 404, "{\"success\":false,\"message\":\"Course not found\"}");
                return;
            }
            String courseJson = Files.readString(courseFile, StandardCharsets.UTF_8);
            if (wantsModules) {
                int mIdx = courseJson.indexOf("\"modules\"");
                if (mIdx >= 0) {
                    int bStart = courseJson.indexOf('[', mIdx);
                    int bEnd = findMatchingBracket(courseJson, bStart, '[', ']');
                    if (bStart >= 0 && bEnd > bStart) {
                        sendJson(exchange, 200, "{\"success\":true,\"data\":" + courseJson.substring(bStart, bEnd + 1) + "}");
                        return;
                    }
                }
                sendJson(exchange, 200, "{\"success\":true,\"data\":[]}");
                return;
            }
            sendJson(exchange, 200, "{\"success\":true,\"data\":" + courseJson + "}");
        });

        server.createContext("/api/careers", exchange -> {
            if (handleCors(exchange)) return;
            Path internshipsFile = DATA_DIR.resolve("internships.json");
            if (!Files.exists(internshipsFile)) {
                sendJson(exchange, 200, "{\"success\":true,\"data\":{\"content\":[],\"totalElements\":0,\"totalPages\":1}}");
                return;
            }
            String raw = Files.readString(internshipsFile, StandardCharsets.UTF_8).trim();
            if (raw.startsWith("[")) {
                sendJson(exchange, 200, "{\"success\":true,\"data\":{\"content\":" + raw + ",\"totalPages\":1}}");
            } else {
                sendJson(exchange, 200, "{\"success\":true,\"data\":" + raw + "}");
            }
        });

        server.createContext("/api/internships", exchange -> {
            if (handleCors(exchange)) return;
            Path internshipsFile = DATA_DIR.resolve("internships.json");
            if (!Files.exists(internshipsFile)) {
                sendJson(exchange, 404, "{\"success\":false,\"message\":\"internships.json not found\"}");
                return;
            }
            String arr = Files.readString(internshipsFile, StandardCharsets.UTF_8);
            sendJson(exchange, 200, "{\"success\":true,\"data\":{\"internships\":" + arr + "}}");
        });

        server.createContext("/api/certificates/register", exchange -> {
            if (handleCors(exchange)) return;
            if (!"POST".equalsIgnoreCase(exchange.getRequestMethod())) {
                sendJson(exchange, 405, "{\"success\":false,\"message\":\"Method not allowed\"}");
                return;
            }
            String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            String certId = extractJsonField(body, "verificationId");
            if (certId.isBlank()) certId = extractJsonField(body, "certificateId");
            if (certId.isBlank()) {
                sendJson(exchange, 400, "{\"success\":false,\"message\":\"verificationId is required\"}");
                return;
            }
            String safeId = certId.replaceAll("[^a-zA-Z0-9_-]", "_");
            CERT_CACHE.put(safeId, body);
            Files.writeString(CERTS_DIR.resolve(safeId + ".json"), body, StandardCharsets.UTF_8);
            sendJson(exchange, 200, "{\"success\":true,\"verificationId\":\"" + escapeJson(certId) + "\"}");
        });

        server.createContext("/api/certificates/verify/", exchange -> {
            if (handleCors(exchange)) return;
            String rawId = exchange.getRequestURI().getPath().substring("/api/certificates/verify/".length());
            String certId = URLDecoder.decode(rawId, StandardCharsets.UTF_8);
            String safeId = certId.replaceAll("[^a-zA-Z0-9_-]", "_");
            String payload = CERT_CACHE.get(safeId);
            if (payload == null) {
                Path file = CERTS_DIR.resolve(safeId + ".json");
                if (Files.exists(file)) {
                    payload = Files.readString(file, StandardCharsets.UTF_8);
                    CERT_CACHE.put(safeId, payload);
                }
            }
            if (payload == null) {
                sendJson(exchange, 404, "{\"success\":false,\"error\":\"Certificate Not Found\"}");
                return;
            }
            sendJson(exchange, 200, "{\"success\":true,\"data\":" + payload + "}");
        });

        server.createContext("/api/payments/verify", exchange -> {
            if (handleCors(exchange)) return;
            if (!"POST".equalsIgnoreCase(exchange.getRequestMethod())) {
                sendJson(exchange, 405, "{\"success\":false,\"message\":\"Method not allowed\"}");
                return;
            }
            String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            String orderId = extractJsonField(body, "razorpay_order_id");
            String paymentId = extractJsonField(body, "razorpay_payment_id");
            String signature = extractJsonField(body, "razorpay_signature");
            boolean valid = verifyHmac(orderId, paymentId, signature);
            sendJson(exchange, valid ? 200 : 400, "{\"success\":" + valid + ",\"verified\":" + valid + "}");
        });

        server.start();
        System.out.println("KaizenQ Java 21 JSON Server listening on http://localhost:" + PORT + " (data: " + DATA_DIR + ")");
    }

    private static int findMatchingBracket(String text, int start, char open, char close) {
        if (start < 0 || start >= text.length()) return -1;
        int depth = 0;
        boolean inString = false;
        for (int i = start; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c == '"' && (i == 0 || text.charAt(i - 1) != '\\')) {
                inString = !inString;
                continue;
            }
            if (inString) continue;
            if (c == open) depth++;
            else if (c == close && --depth == 0) return i;
        }
        return -1;
    }

    private static boolean verifyHmac(String orderId, String paymentId, String signature) {
        if (RAZORPAY_SECRET.isBlank() || orderId.isEmpty() || paymentId.isEmpty() || signature.isEmpty()) {
            return false;
        }
        try {
            Mac sha256 = Mac.getInstance("HmacSHA256");
            sha256.init(new SecretKeySpec(RAZORPAY_SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] hash = sha256.doFinal((orderId + "|" + paymentId).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash).equalsIgnoreCase(signature);
        } catch (Exception e) {
            return false;
        }
    }

    private static String extractJsonField(String json, String key) {
        String needle = "\"" + key + "\"";
        int idx = json.indexOf(needle);
        if (idx < 0) return "";
        int colon = json.indexOf(':', idx + needle.length());
        int q1 = json.indexOf('"', colon + 1);
        int q2 = json.indexOf('"', q1 + 1);
        return (q1 >= 0 && q2 > q1) ? json.substring(q1 + 1, q2) : "";
    }

    private static String escapeJson(String s) {
        return s.replace("\\", "\\\\").replace("\"", "\\\"");
    }

    private static boolean handleCors(HttpExchange exchange) throws IOException {
        exchange.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
        exchange.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        exchange.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type, Authorization");
        if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
            exchange.sendResponseHeaders(204, -1);
            return true;
        }
        return false;
    }

    private static void sendJson(HttpExchange exchange, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }
}
