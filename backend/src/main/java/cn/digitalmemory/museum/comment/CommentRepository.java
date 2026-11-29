package cn.digitalmemory.museum.comment;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CommentRepository extends JpaRepository<VersionComment, UUID> {
    Page<VersionComment> findByVersionIdAndParentIdIsNull(UUID versionId, Pageable pageable);

    Page<VersionComment> findByParentId(UUID parentId, Pageable pageable);

    long countByVersionId(UUID versionId);

    Page<VersionComment> findByAuthorId(UUID authorId, Pageable pageable);

    long countByAuthorId(UUID authorId);

    List<VersionComment> findByParentIdIn(Collection<UUID> parentIds);

    long deleteByParentId(UUID parentId);

    long deleteByVersionId(UUID versionId);

    @Query("""
            select c.versionId, count(c)
            from VersionComment c
            where c.versionId in :versionIds
            group by c.versionId
            """)
    List<Object[]> countByVersionIds(@Param("versionIds") Collection<UUID> versionIds);
}
