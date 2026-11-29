package cn.digitalmemory.museum.series;

import cn.digitalmemory.museum.auth.RegistrationService;
import cn.digitalmemory.museum.revision.RevisionService;
import java.io.IOException;
import java.net.URI;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/series")
public class SeriesController {
    private final SeriesService series;
    public SeriesController(SeriesService series) { this.series = series; }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<SeriesResponse> create(@RequestPart("metadata") SeriesService.CreateRequest request,
            @RequestPart(value = "icon", required = false) MultipartFile icon,
            @AuthenticationPrincipal RegistrationService.UserView user) throws IOException {
        var created = series.create(request, icon, user.id());
        return ResponseEntity.created(URI.create("/api/series/" + created.id())).cacheControl(CacheControl.noStore())
                .body(new SeriesResponse(created));
    }
    @GetMapping
    public ResponseEntity<SeriesService.Listing> list(@RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).header(HttpHeaders.VARY, "Cookie")
                .body(series.list(page, size, user == null ? null : user.id()));
    }
    @GetMapping("/{id}")
    public ResponseEntity<SeriesResponse> detail(@PathVariable UUID id,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).header(HttpHeaders.VARY, "Cookie")
                .body(new SeriesResponse(series.detail(id, user == null ? null : user.id())));
    }
    @GetMapping(value = "/{id}/icon", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<byte[]> icon(@PathVariable UUID id,
            @AuthenticationPrincipal RegistrationService.UserView user) throws IOException {
        return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG)
                .header("X-Content-Type-Options", "nosniff")
                .body(series.readIcon(id, user == null ? null : user.id()));
    }
    @PostMapping("/{id}/publish")
    public ResponseEntity<SeriesResponse> publish(@PathVariable UUID id,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new SeriesResponse(series.publish(id, user.id())));
    }
    @PatchMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<UpdateResponse> update(@PathVariable UUID id, @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        var result = series.update(id, body, user.id());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new UpdateResponse(result.series(), result.revision()));
    }
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        series.delete(id, user.id());
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }
    public record SeriesResponse(SoftwareSeries.View series) {}
    public record UpdateResponse(SoftwareSeries.View series, RevisionService.RevisionSummary revision) {}
}
