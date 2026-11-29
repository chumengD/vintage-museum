package cn.digitalmemory.museum.series;

import cn.digitalmemory.museum.content.ContentStatus;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SeriesRepository extends JpaRepository<SoftwareSeries, UUID> {
    boolean existsByPublishedNormalizedName(String publishedNormalizedName);
    boolean existsByPublishedNormalizedNameAndIdNot(String publishedNormalizedName, UUID id);

    Page<SoftwareSeries> findByStatus(ContentStatus status, Pageable pageable);
    Page<SoftwareSeries> findByCreatedByAndStatus(UUID createdBy, ContentStatus status, Pageable pageable);
    List<SoftwareSeries> findByCreatedByAndStatusOrderByUpdatedAtDescIdDesc(UUID createdBy, ContentStatus status);
    List<SoftwareSeries> findByCreatedBy(UUID createdBy);

    long countByCreatedBy(UUID createdBy);
    long countByCreatedByAndStatus(UUID createdBy, ContentStatus status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from SoftwareSeries s where s.id = :id")
    Optional<SoftwareSeries> findByIdForUpdate(@Param("id") UUID id);

    @Query("""
            select s.id
            from SoftwareSeries s
            where lower(s.name) like :pattern escape '!'
            """)
    List<UUID> findIdsByNameContaining(@Param("pattern") String pattern);
}
