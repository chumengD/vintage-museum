package cn.digitalmemory.museum.favorite;

import cn.digitalmemory.museum.favorite.Favorite.TargetType;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FavoriteRepository extends JpaRepository<Favorite, UUID> {
    boolean existsByUserIdAndTargetTypeAndTargetId(UUID userId, TargetType targetType, UUID targetId);

    Page<Favorite> findByUserIdAndTargetType(UUID userId, TargetType targetType, Pageable pageable);

    Page<Favorite> findByUserIdAndTargetTypeAndTargetIdIn(
            UUID userId, TargetType targetType, Collection<UUID> targetIds, Pageable pageable);

    long countByTargetTypeAndTargetId(TargetType targetType, UUID targetId);

    long countByUserIdAndTargetType(UUID userId, TargetType targetType);

    void deleteByUserIdAndTargetTypeAndTargetId(UUID userId, TargetType targetType, UUID targetId);

    void deleteByTargetTypeAndTargetId(TargetType targetType, UUID targetId);

    @Query("""
            select f.targetId, count(f)
            from Favorite f
            where f.targetType = :targetType and f.targetId in :targetIds
            group by f.targetId
            """)
    List<Object[]> countByTargets(@Param("targetType") TargetType targetType,
                                  @Param("targetIds") Collection<UUID> targetIds);

    @Query("""
            select f.targetId
            from Favorite f
            where f.userId = :userId and f.targetType = :targetType
              and f.targetId in :targetIds
            """)
    List<UUID> findFavoritedTargetIds(@Param("userId") UUID userId,
                                      @Param("targetType") TargetType targetType,
                                      @Param("targetIds") Collection<UUID> targetIds);
}
