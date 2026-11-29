package cn.digitalmemory.museum.screenshot;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ScreenshotRepository extends JpaRepository<VersionScreenshot, UUID> {
    Page<VersionScreenshot> findByVersionId(UUID versionId, Pageable pageable);
    List<VersionScreenshot> findAllByVersionId(UUID versionId);

    long countByVersionId(UUID versionId);

    @Query("""
            select s.versionId, count(s)
            from VersionScreenshot s
            where s.versionId in :versionIds
            group by s.versionId
            """)
    List<Object[]> countByVersionIdIn(@Param("versionIds") Collection<UUID> versionIds);
}
