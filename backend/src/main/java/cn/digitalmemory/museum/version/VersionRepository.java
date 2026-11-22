package cn.digitalmemory.museum.version;

import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface VersionRepository extends JpaRepository<SoftwareVersion, UUID> {
    Page<SoftwareVersion> findBySeriesId(UUID seriesId, Pageable pageable);
    Page<SoftwareVersion> findBySeriesIdAndPlatform(UUID seriesId, String platform, Pageable pageable);
    boolean existsBySeriesIdAndPlatformAndNormalizedNumber(UUID seriesId, String platform, String normalizedNumber);
    boolean existsBySeriesIdAndPlatformAndNormalizedNumberAndIdNot(UUID seriesId, String platform, String normalizedNumber, UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select v from SoftwareVersion v where v.id = :id")
    Optional<SoftwareVersion> findByIdForUpdate(@Param("id") UUID id);

    long countBySeriesId(UUID seriesId);

    @Query("""
            select distinct v.platform
            from SoftwareVersion v
            where v.seriesId = :seriesId
            """)
    List<String> findDistinctPlatformsBySeriesId(@Param("seriesId") UUID seriesId);

    @Query("""
            select v.seriesId, count(v)
            from SoftwareVersion v
            where v.seriesId in :seriesIds
            group by v.seriesId
            """)
    List<Object[]> countBySeriesIds(@Param("seriesIds") Collection<UUID> seriesIds);

    @Query("""
            select v.id
            from SoftwareVersion v
            where lower(v.versionNumber) like :pattern escape '!'
            """)
    List<UUID> findIdsByVersionNumberContaining(@Param("pattern") String pattern);
}
