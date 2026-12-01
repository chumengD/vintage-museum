package cn.digitalmemory.museum.comment;

import cn.digitalmemory.museum.auth.RegistrationService;
import java.net.URI;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class CommentController {
    private final CommentService comments;

    public CommentController(CommentService comments) {
        this.comments = comments;
    }

    @GetMapping("/api/versions/{versionId}/comments")
    public CommentService.CommentList list(@PathVariable UUID versionId,
            @RequestParam(defaultValue = "OLDEST") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        return comments.listTopLevel(versionId, sort, page, size, user == null ? null : user.id());
    }

    @PostMapping(value = "/api/versions/{versionId}/comments", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<CommentResponse> create(@PathVariable UUID versionId,
            @RequestBody CommentService.CreateCommentRequest request,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        var created = comments.create(versionId, request, user.id());
        return ResponseEntity.created(URI.create("/api/comments/" + created.id()))
                .cacheControl(CacheControl.noStore())
                .body(new CommentResponse(created));
    }

    @GetMapping("/api/comments/{commentId}/replies")
    public CommentService.CommentList replies(@PathVariable UUID commentId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        return comments.listReplies(commentId, page, size, user == null ? null : user.id());
    }

    @DeleteMapping("/api/comments/{commentId}")
    public ResponseEntity<Void> delete(@PathVariable UUID commentId,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        comments.delete(commentId, user.id());
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }

    public record CommentResponse(CommentService.CommentView comment) {}
}
