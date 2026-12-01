package cn.digitalmemory.museum.profile;

import cn.digitalmemory.museum.auth.RegistrationService;
import java.util.Map;
import java.util.UUID;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
public class ProfileController {
    private final ProfileService profiles;
    private final ContributionService contributions;

    public ProfileController(ProfileService profiles, ContributionService contributions) {
        this.profiles = profiles;
        this.contributions = contributions;
    }

    @PatchMapping(value = "/api/me/profile", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ProfileResponse> updateProfile(
            @AuthenticationPrincipal RegistrationService.UserView user, @RequestBody Map<String, Object> body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new ProfileResponse(profiles.update(user.id(), body)));
    }

    @PostMapping(value = "/api/me/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ProfileResponse> uploadAvatar(
            @AuthenticationPrincipal RegistrationService.UserView user, @RequestPart("image") MultipartFile image) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new ProfileResponse(profiles.uploadAvatar(user.id(), image)));
    }

    @DeleteMapping("/api/me/avatar")
    public ResponseEntity<Void> deleteAvatar(@AuthenticationPrincipal RegistrationService.UserView user) {
        profiles.deleteAvatar(user.id());
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }

    @GetMapping(value = "/api/users/{userId}/avatar", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<Resource> avatar(@PathVariable UUID userId) {
        return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG).cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff").body(profiles.avatar(userId));
    }

    @GetMapping("/api/users/{userId}")
    public ResponseEntity<ProfileService.PublicProfile> publicProfile(@PathVariable UUID userId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(profiles.publicProfile(userId));
    }

    @GetMapping("/api/users/{userId}/contributions")
    public ResponseEntity<ContributionService.Listing> publicContributions(
            @PathVariable UUID userId,
            @RequestParam(defaultValue = "VERSION") String type,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal RegistrationService.UserView viewer) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.VARY, "Cookie")
                .body(contributions.publicContributions(userId, type, page, size,
                        viewer == null ? null : viewer.id()));
    }

    @GetMapping("/api/me/contributions")
    public ResponseEntity<ContributionService.Listing> myContributions(
            @AuthenticationPrincipal RegistrationService.UserView user,
            @RequestParam(defaultValue = "VERSION") String type,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.VARY, "Cookie")
                .body(contributions.myContributions(user.id(), type, page, size));
    }

    public record ProfileResponse(ProfileService.PublicUser user) {}
}
