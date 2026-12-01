package cn.digitalmemory.museum.version;

import cn.digitalmemory.museum.content.ContentStatus;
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
    Page<SoftwareVersion> findBySeriesIdAndStatus(UUID seriesId, ContentStatus status, Pageable pageable);
    Page<SoftwareVersion> findBySeriesIdAndPlatformAndStatus(UUID seriesId, String platform,
                                                             ContentStatus status, Pageable pageable);
    List<SoftwareVersion> findAllBySeriesId(UUID seriesId);
    List<SoftwareVersion> findByCreatedBy(UUID createdBy);
    List<SoftwareVersion> findByCreatedByAndStatusOrderByUpdatedAtDescIdDesc(UUID createdBy, ContentStatus status);
    Page<SoftwareVersion> findByCreatedByAndStatus(UUID createdBy, ContentStatus status, Pageable pageable);

    boolean existsBySeriesIdAndPlatformAndPublishedNormalizedNumber(UUID seriesId, String platform,
                                                                    String publishedNormalizedNumber);
    boolean existsBySeriesIdAndPlatformAndPublishedNormalizedNumberAndIdNot(UUID seriesId, String platform,
                                                                            String publishedNormalizedNumber,
                                                                            UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select v from SoftwareVersion v where v.id = :id")
    Optional<SoftwareVersion> findByIdForUpdate(@Param("id") UUID id);

    long countBySeriesId(UUID seriesId);
    long countBySeriesIdAndStatus(UUID seriesId, ContentStatus status);
    long countByCreatedBy(UUID createdBy);
    long countByCreatedByAndStatus(UUID createdBy, ContentStatus status);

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
            select v.seriesId, count(v)
            from SoftwareVersion v
            where v.seriesId in :seriesIds and v.status = :status
            group by v.seriesId
            """)
    List<Object[]> countBySeriesIdsAndStatus(@Param("seriesIds") Collection<UUID> seriesIds,
                                             @Param("status") ContentStatus status);

    @Query("""
            select v.id
            from SoftwareVersion v
            where lower(v.versionNumber) like :pattern escape '!'
            """)
    List<UUID> findIdsByVersionNumberContaining(@Param("pattern") String pattern);
}
