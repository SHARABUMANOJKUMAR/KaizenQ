package com.kaizenq.lms.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class CourseJsonService {
    private final ObjectMapper mapper = new ObjectMapper();
    private final Path coursesDir;

    public CourseJsonService(@Value("${kaizenq.courses-dir:../data/courses}") String coursesDirPath) {
        this.coursesDir = Path.of(coursesDirPath).normalize();
    }

    public List<Map<String, Object>> listCourses() throws IOException {
        Path indexFile = coursesDir.resolve("index.json");
        if (!Files.exists(indexFile)) {
            return Collections.emptyList();
        }
        return mapper.readValue(indexFile.toFile(), new TypeReference<>() {});
    }

    public Optional<Map<String, Object>> getCourseBySlugOrId(String slugOrId) throws IOException {
        Path directFile = coursesDir.resolve(slugOrId + ".json");
        if (Files.exists(directFile)) {
            return Optional.of(mapper.readValue(directFile.toFile(), new TypeReference<>() {}));
        }
        for (Map<String, Object> summary : listCourses()) {
            String id = String.valueOf(summary.getOrDefault("id", ""));
            String slug = String.valueOf(summary.getOrDefault("slug", ""));
            if (id.equalsIgnoreCase(slugOrId) || slug.equalsIgnoreCase(slugOrId)) {
                Path matched = coursesDir.resolve(slug + ".json");
                if (Files.exists(matched)) {
                    return Optional.of(mapper.readValue(matched.toFile(), new TypeReference<>() {}));
                }
                return Optional.of(summary);
            }
        }
        return Optional.empty();
    }
}
