package cn.digitalmemory.museum.favorite;

import cn.digitalmemory.museum.auth.RegistrationService;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class FavoriteController {
    private final FavoriteService favorites;

    public FavoriteController(FavoriteService favorites) {
        this.favorites = favorites;
    }

    @PutMapping("/api/series/{seriesId}/favorite")
    public ResponseEntity<Void> favoriteSeries(@PathVariable UUID seriesId,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        favorites.favoriteSeries(seriesId, user.id());
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }

    @DeleteMapping("/api/series/{seriesId}/favorite")
    public ResponseEntity<Void> unfavoriteSeries(@PathVariable UUID seriesId,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        favorites.unfavoriteSeries(seriesId, user.id());
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }

    @PutMapping("/api/versions/{versionId}/favorite")
    public ResponseEntity<Void> favoriteVersion(@PathVariable UUID versionId,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        favorites.favoriteVersion(versionId, user.id());
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }

    @DeleteMapping("/api/versions/{versionId}/favorite")
    public ResponseEntity<Void> unfavoriteVersion(@PathVariable UUID versionId,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        favorites.unfavoriteVersion(versionId, user.id());
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }

    @GetMapping("/api/me/favorites")
    public ResponseEntity<FavoriteService.FavoriteListing> list(
            @RequestParam(required = false) String target,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal RegistrationService.UserView user) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).header(HttpHeaders.VARY, "Cookie")
                .body(favorites.list(user.id(), target, q, page, size));
    }
}
