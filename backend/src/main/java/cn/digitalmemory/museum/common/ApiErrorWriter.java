package cn.digitalmemory.museum.common;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

@Component
public class ApiErrorWriter {
    private final ObjectMapper objectMapper;

    public ApiErrorWriter(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public String write(HttpServletResponse response, int status, String code, String message,
                        Map<String, String> fieldErrors) throws IOException {
        return write(response, status, code, message, fieldErrors, Map.of());
    }

    public String write(HttpServletResponse response, int status, String code, String message,
                        Map<String, String> fieldErrors, Map<String, Object> details) throws IOException {
        var requestId = UUID.randomUUID().toString();
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setHeader("Cache-Control", "no-store");
        response.setHeader("X-Request-Id", requestId);
        if (details.get("retryAfterSeconds") instanceof Number retryAfter) {
            response.setHeader("Retry-After", Long.toString(retryAfter.longValue()));
        }
        var body = new LinkedHashMap<String, Object>();
        body.put("code", code);
        body.put("message", message);
        body.put("requestId", requestId);
        body.put("fieldErrors", fieldErrors);
        if (!details.isEmpty()) body.put("details", details);
        objectMapper.writeValue(response.getOutputStream(), body);
        return requestId;
    }
}
