package cn.digitalmemory.museum.favorite;

import cn.digitalmemory.museum.favorite.Favorite.TargetType;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class FavoriteCounts {
    private final FavoriteRepository favorites;

    public FavoriteCounts(FavoriteRepository favorites) {
        this.favorites = favorites;
    }

    public long count(TargetType targetType, UUID targetId) {
        return favorites.countByTargetTypeAndTargetId(targetType, targetId);
    }

    public Map<UUID, Long> counts(TargetType targetType, Collection<UUID> targetIds) {
        if (targetIds.isEmpty()) return Map.of();
        var result = new HashMap<UUID, Long>();
        for (var row : favorites.countByTargets(targetType, targetIds)) {
            result.put((UUID) row[0], ((Number) row[1]).longValue());
        }
        return result;
    }

    public Set<UUID> favoritedBy(UUID userId, TargetType targetType, Collection<UUID> targetIds) {
        if (userId == null || targetIds.isEmpty()) return Set.of();
        return new HashSet<>(favorites.findFavoritedTargetIds(userId, targetType, targetIds));
    }
}
