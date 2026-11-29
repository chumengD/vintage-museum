package cn.digitalmemory.museum.version;

import cn.digitalmemory.museum.auth.RegistrationService;
import cn.digitalmemory.museum.revision.RevisionService;
import java.net.URI;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
public class VersionController {
    private final VersionService versions;
    public VersionController(VersionService versions) { this.versions = versions; }
    @PostMapping(value = "/api/series/{seriesId}/versions", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<VersionResponse> create(@PathVariable UUID seriesId, @RequestBody VersionService.CreateRequest request,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        var created = versions.create(seriesId, request, user.id());
        return ResponseEntity.created(URI.create("/api/versions/" + created.id())).cacheControl(CacheControl.noStore())
                .body(new VersionResponse(created));
    }
    @GetMapping("/api/series/{seriesId}/versions")
    public ResponseEntity<VersionService.Listing> list(@PathVariable UUID seriesId,
            @RequestParam(required = false) String platform,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).header(HttpHeaders.VARY, "Cookie")
                .body(versions.list(seriesId, platform, page, size, user == null ? null : user.id()));
    }
    @GetMapping("/api/versions/{id}")
    public ResponseEntity<VersionService.Detail> detail(@PathVariable UUID id,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).header(HttpHeaders.VARY, "Cookie")
                .body(versions.detail(id, user == null ? null : user.id()));
    }
    @PatchMapping(value = "/api/versions/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<UpdateResponse> update(@PathVariable UUID id, @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        var result = versions.update(id, body, user.id());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new UpdateResponse(result.version(), result.revision()));
    }
    @PostMapping("/api/versions/{id}/publish")
    public ResponseEntity<VersionResponse> publish(@PathVariable UUID id,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new VersionResponse(versions.publish(id, user.id())));
    }
    @DeleteMapping("/api/versions/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        versions.delete(id, user.id());
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }
    public record VersionResponse(SoftwareVersion.View version) {}
    public record UpdateResponse(SoftwareVersion.View version, RevisionService.RevisionSummary revision) {}
}
