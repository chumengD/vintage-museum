package cn.digitalmemory.museum.series;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SeriesRepository extends JpaRepository<SoftwareSeries, UUID> {
    boolean existsByNormalizedName(String normalizedName);
    boolean existsByNormalizedNameAndIdNot(String normalizedName, UUID id);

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
