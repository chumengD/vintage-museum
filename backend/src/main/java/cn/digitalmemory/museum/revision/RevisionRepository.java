package cn.digitalmemory.museum.revision;

import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RevisionRepository extends JpaRepository<ContentRevision, UUID> {
    Page<ContentRevision> findByTargetTypeAndTargetId(RevisionTargetType targetType, UUID targetId, Pageable pageable);

    @Query("""
            select coalesce(max(r.revisionNo), 0)
            from ContentRevision r
            where r.targetType = :targetType and r.targetId = :targetId
            """)
    int findMaxRevisionNo(@Param("targetType") RevisionTargetType targetType, @Param("targetId") UUID targetId);

    @Query("""
            select r.editorId, count(r), max(r.createdAt)
            from ContentRevision r
            where r.targetType = :targetType and r.targetId = :targetId
            group by r.editorId
            order by count(r) desc, max(r.createdAt) desc
            """)
    List<Object[]> findContributorRows(@Param("targetType") RevisionTargetType targetType,
                                       @Param("targetId") UUID targetId);

    void deleteByTargetTypeAndTargetId(RevisionTargetType targetType, UUID targetId);

    long countByEditorId(UUID editorId);

    @Query("""
            select r.targetId, max(r.createdAt)
            from ContentRevision r
            where r.editorId = :editorId and r.targetType = :targetType
            group by r.targetId
            """)
    List<Object[]> findEditorTargetActions(@Param("editorId") UUID editorId,
                                           @Param("targetType") RevisionTargetType targetType);
}
