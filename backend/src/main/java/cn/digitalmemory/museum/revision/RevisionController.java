package cn.digitalmemory.museum.revision;

import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class RevisionController {
    private final RevisionService revisions;

    public RevisionController(RevisionService revisions) { this.revisions = revisions; }

    @GetMapping("/series/{seriesId}/revisions")
    public ResponseEntity<RevisionService.RevisionListing> seriesRevisions(@PathVariable UUID seriesId,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(revisions.list(RevisionTargetType.SERIES, seriesId, page, size));
    }

    @GetMapping("/versions/{versionId}/revisions")
    public ResponseEntity<RevisionService.RevisionListing> versionRevisions(@PathVariable UUID versionId,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(revisions.list(RevisionTargetType.VERSION, versionId, page, size));
    }

    @GetMapping("/revisions/{revisionId}")
    public ResponseEntity<DetailResponse> revision(@PathVariable UUID revisionId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new DetailResponse(revisions.detail(revisionId)));
    }

    @GetMapping("/series/{seriesId}/contributors")
    public ResponseEntity<RevisionService.ContributorListing> seriesContributors(@PathVariable UUID seriesId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(revisions.contributors(RevisionTargetType.SERIES, seriesId));
    }

    @GetMapping("/versions/{versionId}/contributors")
    public ResponseEntity<RevisionService.ContributorListing> versionContributors(@PathVariable UUID versionId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(revisions.contributors(RevisionTargetType.VERSION, versionId));
    }

    public record DetailResponse(RevisionService.RevisionDetail revision) {}
}
