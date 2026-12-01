package cn.digitalmemory.museum.revision;

import cn.digitalmemory.museum.auth.RegistrationService;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class RevisionController {
    private final RevisionService revisions;

    public RevisionController(RevisionService revisions) { this.revisions = revisions; }

    @GetMapping("/series/{seriesId}/revisions")
    public ResponseEntity<RevisionService.RevisionListing> seriesRevisions(@PathVariable UUID seriesId,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(revisions.list(RevisionTargetType.SERIES, seriesId, page, size,
                        user == null ? null : user.id()));
    }

    @GetMapping("/versions/{versionId}/revisions")
    public ResponseEntity<RevisionService.RevisionListing> versionRevisions(@PathVariable UUID versionId,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(revisions.list(RevisionTargetType.VERSION, versionId, page, size,
                        user == null ? null : user.id()));
    }

    @GetMapping("/revisions/{revisionId}")
    public ResponseEntity<DetailResponse> revision(@PathVariable UUID revisionId,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new DetailResponse(revisions.detail(revisionId, user == null ? null : user.id())));
    }

    @GetMapping("/series/{seriesId}/contributors")
    public ResponseEntity<RevisionService.ContributorListing> seriesContributors(@PathVariable UUID seriesId,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(revisions.contributors(RevisionTargetType.SERIES, seriesId,
                        user == null ? null : user.id()));
    }

    @GetMapping("/versions/{versionId}/contributors")
    public ResponseEntity<RevisionService.ContributorListing> versionContributors(@PathVariable UUID versionId,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(revisions.contributors(RevisionTargetType.VERSION, versionId,
                        user == null ? null : user.id()));
    }

    public record DetailResponse(RevisionService.RevisionDetail revision) {}
}
