package cn.digitalmemory.museum.revision;

import cn.digitalmemory.museum.common.ApiException;
import cn.digitalmemory.museum.content.ContentVisibility;
import cn.digitalmemory.museum.series.SeriesRepository;
import cn.digitalmemory.museum.series.SoftwareSeries;
import cn.digitalmemory.museum.user.User;
import cn.digitalmemory.museum.user.UserRepository;
import cn.digitalmemory.museum.version.SoftwareVersion;
import cn.digitalmemory.museum.version.VersionRepository;
import java.time.Instant;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
public class RevisionService {
    private static final Logger log = LoggerFactory.getLogger(RevisionService.class);
    private final RevisionRepository revisions;
    private final SeriesRepository series;
    private final VersionRepository versions;
    private final UserRepository users;
    private final ObjectMapper json;
    private final ContentVisibility visibility;

    public RevisionService(RevisionRepository revisions, SeriesRepository series, VersionRepository versions,
                           UserRepository users, ObjectMapper json, ContentVisibility visibility) {
        this.revisions = revisions;
        this.series = series;
        this.versions = versions;
        this.users = users;
        this.json = json;
        this.visibility = visibility;
    }

    public RevisionSummary record(RevisionTargetType targetType, UUID targetId, UUID editorId,
                                  List<Change> changes, String note) {
        if (changes == null || changes.isEmpty()) return null;
        int revisionNo = revisions.findMaxRevisionNo(targetType, targetId) + 1;
        var revision = new ContentRevision(targetType, targetId, revisionNo, editorId,
                writeChanges(changes), note);
        var saved = revisions.save(revision);
        return new RevisionSummary(saved.getId(), saved.getRevisionNo(), saved.getCreatedAt());
    }

    public RevisionListing list(RevisionTargetType targetType, UUID targetId, int page, int size) {
        return list(targetType, targetId, page, size, null);
    }

    public RevisionListing list(RevisionTargetType targetType, UUID targetId, int page, int size, UUID viewer) {
        validatePage(page, size);
        requireTarget(targetType, targetId, viewer);
        var result = revisions.findByTargetTypeAndTargetId(targetType, targetId,
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("revisionNo"))));
        var editorIds = result.getContent().stream().map(ContentRevision::getEditorId).distinct().toList();
        var editors = editors(editorIds);
        var items = result.getContent().stream()
                .map(revision -> view(revision, editors.get(revision.getEditorId())))
                .toList();
        return new RevisionListing(items, page, size, result.getTotalElements(), result.getTotalPages());
    }

    public RevisionDetail detail(UUID revisionId) {
        return detail(revisionId, null);
    }

    public RevisionDetail detail(UUID revisionId, UUID viewer) {
        var revision = revisions.findById(revisionId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "REVISION_NOT_FOUND", "修订不存在"));
        var target = requireTarget(revision.getTargetType(), revision.getTargetId(), viewer);
        var editor = editors(List.of(revision.getEditorId())).get(revision.getEditorId());
        return new RevisionDetail(revision.getId(), revision.getTargetType().name(), revision.getTargetId(),
                target.label(), revision.getRevisionNo(), editor, parseChanges(revision.getChanges()),
                revision.getNote(), revision.getCreatedAt());
    }

    public ContributorListing contributors(RevisionTargetType targetType, UUID targetId) {
        return contributors(targetType, targetId, null);
    }

    public ContributorListing contributors(RevisionTargetType targetType, UUID targetId, UUID viewer) {
        var target = requireTarget(targetType, targetId, viewer);
        var rows = revisions.findContributorRows(targetType, targetId);
        var editorIds = rows.stream().map(row -> (UUID) row[0]).toList();
        var editors = editors(editorIds);
        var items = new ArrayList<ContributorView>();
        var seen = new HashSet<UUID>();
        for (var row : rows) {
            var editorId = (UUID) row[0];
            seen.add(editorId);
            items.add(new ContributorView(editors.get(editorId), ((Number) row[1]).longValue(), (Instant) row[2]));
        }
        if (!seen.contains(target.createdBy())) {
            var creator = editors(List.of(target.createdBy())).get(target.createdBy());
            items.add(new ContributorView(creator, 1, target.createdAt()));
            seen.add(target.createdBy());
        }
        var total = seen.size();
        return new ContributorListing(items.stream().limit(50).toList(), total);
    }

    public void deleteAll(RevisionTargetType targetType, UUID targetId) {
        revisions.deleteByTargetTypeAndTargetId(targetType, targetId);
    }

    private RevisionView view(ContentRevision revision, EditorView editor) {
        return new RevisionView(revision.getId(), revision.getRevisionNo(), editor,
                parseChanges(revision.getChanges()), revision.getNote(), revision.getCreatedAt());
    }

    private TargetInfo requireTarget(RevisionTargetType targetType, UUID targetId, UUID viewer) {
        if (targetType == RevisionTargetType.SERIES) {
            var record = visibility.requireSeries(targetId, viewer);
            return new TargetInfo(record.getName(), record.getCreatedBy(), record.getCreatedAt());
        }
        var record = visibility.requireVersion(targetId, viewer);
        String number = record.getVersionNumber() == null ? "未命名版本" : record.getVersionNumber();
        String label = series.findById(record.getSeriesId())
                .map(parent -> parent.getName() + " " + number + " 版本记录")
                .orElse(number + " 版本记录");
        return new TargetInfo(label, record.getCreatedBy(), record.getCreatedAt());
    }

    private Map<UUID, EditorView> editors(List<UUID> ids) {
        var result = new HashMap<UUID, EditorView>();
        if (ids.isEmpty()) return result;
        for (var user : users.findAllById(ids)) {
            result.put(user.getId(), new EditorView(user.getId(), displayName(user), avatarUrl(user)));
        }
        for (var id : ids) {
            result.putIfAbsent(id, new EditorView(id, "已注销用户", null));
        }
        return result;
    }

    private static String displayName(User user) {
        var name = user.getDisplayName();
        return name == null || name.isBlank() ? user.getUsername() : name;
    }

    private static String avatarUrl(User user) {
        return user.getAvatarStorageKey() == null
                ? null
                : "/api/users/" + user.getId() + "/avatar";
    }

    private String writeChanges(List<Change> changes) {
        try {
            return json.writeValueAsString(changes);
        } catch (RuntimeException failure) {
            throw new IllegalStateException("无法写入修订内容", failure);
        }
    }

    private List<Change> parseChanges(String content) {
        try {
            JsonNode root = json.readTree(content);
            if (root == null || !root.isArray()) return List.of();
            var result = new ArrayList<Change>();
            for (var node : root) {
                var field = text(node, "field");
                if (field != null) result.add(new Change(field, text(node, "oldValue"), text(node, "newValue")));
            }
            return List.copyOf(result);
        } catch (RuntimeException failure) {
            log.warn("无法解析修订内容: {}", failure.getClass().getName());
            return List.of();
        }
    }

    private String text(JsonNode node, String field) {
        var value = node.get(field);
        return value == null || value.isNull() ? null : value.asText();
    }

    private void validatePage(int page, int size) {
        if (page < 0 || size < 1 || size > 100)
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "page 须大于等于 0，size 须为 1～100");
    }

    public record Change(String field, String oldValue, String newValue) {}
    public record EditorView(UUID id, String displayName, String avatarUrl) {}
    public record RevisionSummary(UUID id, int revisionNo, Instant createdAt) {}
    public record RevisionView(UUID id, int revisionNo, EditorView editor, List<Change> changes,
                               String note, Instant createdAt) {}
    public record RevisionDetail(UUID id, String targetType, UUID targetId, String targetLabel,
                                 int revisionNo, EditorView editor, List<Change> changes,
                                 String note, Instant createdAt) {}
    public record RevisionListing(List<RevisionView> items, int page, int size,
                                  long totalElements, int totalPages) {}
    public record ContributorView(EditorView user, long editCount, Instant lastEditedAt) {}
    public record ContributorListing(List<ContributorView> items, long totalContributors) {}
    private record TargetInfo(String label, UUID createdBy, Instant createdAt) {}
}
