package com.kaizenq.lms.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Map;

@Service
public class SupabaseService {
    private final ObjectMapper mapper = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    @Value("${supabase.url:}")
    private String supabaseUrl;

    @Value("${supabase.service-role-key:}")
    private String serviceRoleKey;

    public boolean isConfigured() {
        return supabaseUrl != null && !supabaseUrl.isBlank() && serviceRoleKey != null && !serviceRoleKey.isBlank();
    }

    public void insertRow(String table, Map<String, Object> payload) throws Exception {
        if (!isConfigured()) return;
        String base = supabaseUrl.replaceAll("/+$", "");
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(base + "/rest/v1/" + table))
                .header("apikey", serviceRoleKey)
                .header("Authorization", "Bearer " + serviceRoleKey)
                .header("Content-Type", "application/json")
                .header("Prefer", "resolution=merge-duplicates")
                .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(payload)))
                .build();
        http.send(req, HttpResponse.BodyHandlers.ofString());
    }

    public List<Map<String, Object>> selectBy(String table, String column, String value) throws Exception {
        if (!isConfigured()) return List.of();
        String base = supabaseUrl.replaceAll("/+$", "");
        String encoded = URLEncoder.encode(value, StandardCharsets.UTF_8);
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(base + "/rest/v1/" + table + "?" + column + "=eq." + encoded))
                .header("apikey", serviceRoleKey)
                .header("Authorization", "Bearer " + serviceRoleKey)
                .GET()
                .build();
        HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
        if (res.statusCode() >= 200 && res.statusCode() < 300 && res.body() != null && res.body().trim().startsWith("[")) {
            return mapper.readValue(res.body(), new TypeReference<>() {});
        }
        return List.of();
    }
}
