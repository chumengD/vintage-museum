package cn.digitalmemory.museum.comment;

import cn.digitalmemory.museum.common.ApiException;
import cn.digitalmemory.museum.content.ContentVisibility;
import cn.digitalmemory.museum.user.User;
import cn.digitalmemory.museum.user.UserRepository;
import cn.digitalmemory.museum.version.VersionRepository;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class CommentService {
    private final CommentRepository comments;
    private final VersionRepository versions;
    private final UserRepository users;
    private final TransactionTemplate transactions;
    private final ContentVisibility visibility;

    public CommentService(CommentRepository comments, VersionRepository versions, UserRepository users,
                          TransactionTemplate transactions, ContentVisibility visibility) {
        this.comments = comments;
        this.versions = versions;
        this.users = users;
        this.transactions = transactions;
        this.visibility = visibility;
    }

    public CommentList listTopLevel(UUID versionId, String sort, int page, int size) {
        return listTopLevel(versionId, sort, page, size, null);
    }

    public CommentList listTopLevel(UUID versionId, String sort, int page, int size, UUID viewer) {
        validatePage(page, size);
        visibility.requirePublishedVersion(versionId);
        var newest = sortOrder(sort);
        var pageable = PageRequest.of(page, size, topLevelSort(newest));
        var result = comments.findByVersionIdAndParentIdIsNull(versionId, pageable);
        var topLevel = result.getContent();

        Map<UUID, List<VersionComment>> repliesByParent = Map.of();
        if (!topLevel.isEmpty()) {
            var parentIds = topLevel.stream().map(VersionComment::getId).toList();
            repliesByParent = comments.findByParentIdIn(parentIds).stream()
                    .sorted(Comparator.comparing(VersionComment::getCreatedAt).thenComparing(VersionComment::getId))
                    .collect(Collectors.groupingBy(VersionComment::getParentId));
        }

        var authors = authors(topLevel, repliesByParent.values().stream().flatMap(List::stream).toList());
        var items = new ArrayList<CommentView>(topLevel.size());
        for (var comment : topLevel) {
            var replies = repliesByParent.getOrDefault(comment.getId(), List.of());
            var inline = replies.stream().limit(20)
                    .map(reply -> view(reply, authors, 0, List.of()))
                    .toList();
            items.add(view(comment, authors, replies.size(), inline));
        }
        return new CommentList(items, page, size, result.getTotalElements(), result.getTotalPages(),
                comments.countByVersionId(versionId));
    }

    public CommentList listReplies(UUID commentId, int page, int size) {
        return listReplies(commentId, page, size, null);
    }

    public CommentList listReplies(UUID commentId, int page, int size, UUID viewer) {
        validatePage(page, size);
        var parent = comments.findById(commentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COMMENT_NOT_FOUND", "评论不存在"));
        if (parent.getParentId() != null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "COMMENT_NOT_FOUND", "评论不存在");
        }
        visibility.requirePublishedVersion(parent.getVersionId());
        var pageable = PageRequest.of(page, size,
                Sort.by(Sort.Order.asc("createdAt"), Sort.Order.asc("id")));
        var result = comments.findByParentId(commentId, pageable);
        var authors = authors(result.getContent(), List.of());
        var items = result.getContent().stream()
                .map(reply -> view(reply, authors, 0, List.of()))
                .toList();
        return new CommentList(items, page, size, result.getTotalElements(), result.getTotalPages(),
                result.getTotalElements());
    }

    public CommentView create(UUID versionId, CreateCommentRequest request, UUID userId) {
        visibility.requirePublishedVersion(versionId);
        String content = request.content() == null ? "" : request.content().strip();
        if (content.isEmpty() || content.length() > 1000) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "请检查输入字段",
                    Map.of("content", "评论内容须为 1～1000 字符"));
        }
        var saved = transactions.execute(status -> {
            var parentVersion = visibility.requirePublishedVersion(versionId);
            validateParent(versionId, request.parentId());
            var comment = comments.saveAndFlush(new VersionComment(versionId, request.parentId(), userId, content));
            parentVersion.markUpdated();
            return comment;
        });
        var author = author(userId);
        return new CommentView(saved.getId(), saved.getVersionId(), saved.getParentId(), saved.getContent(),
                author, saved.getCreatedAt(), 0, List.of());
    }

    public void delete(UUID commentId, UUID userId) {
        var comment = comments.findById(commentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COMMENT_NOT_FOUND", "评论不存在"));
        if (!comment.getAuthorId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NOT_RESOURCE_OWNER", "只能删除自己的评论");
        }
        transactions.execute(status -> {
            if (comment.getParentId() == null) {
                comments.deleteByParentId(commentId);
            }
            comments.delete(comment);
            return null;
        });
    }

    private void validateParent(UUID versionId, UUID parentId) {
        if (parentId == null) return;
        var parent = comments.findById(parentId).orElse(null);
        if (parent == null || !parent.getVersionId().equals(versionId) || parent.getParentId() != null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "COMMENT_PARENT_INVALID", "父评论不存在、不属于该版本或本身是回复");
        }
    }

    private void validatePage(int page, int size) {
        if (page < 0 || size < 1 || size > 100) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "page 须大于等于 0，size 须为 1～100");
        }
    }

    private boolean sortOrder(String sort) {
        if (sort == null || sort.equals("OLDEST")) return false;
        if (sort.equals("NEWEST")) return true;
        throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "sort 只支持 OLDEST 或 NEWEST");
    }

    private Sort topLevelSort(boolean newest) {
        return newest
                ? Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))
                : Sort.by(Sort.Order.asc("createdAt"), Sort.Order.asc("id"));
    }

    private Map<UUID, AuthorView> authors(Collection<VersionComment> first, Collection<VersionComment> second) {
        var ids = new HashSet<UUID>();
        first.forEach(comment -> ids.add(comment.getAuthorId()));
        second.forEach(comment -> ids.add(comment.getAuthorId()));
        var result = new HashMap<UUID, AuthorView>();
        for (User user : users.findAllById(ids)) {
            result.put(user.getId(), new AuthorView(user.getId(), displayName(user), avatarUrl(user)));
        }
        return result;
    }

    private AuthorView author(UUID userId) {
        return users.findById(userId)
                .map(user -> new AuthorView(user.getId(), displayName(user), avatarUrl(user)))
                .orElseGet(() -> new AuthorView(userId, "未知用户", null));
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

    private CommentView view(VersionComment comment, Map<UUID, AuthorView> authors, long replyCount,
                             List<CommentView> replies) {
        var author = authors.getOrDefault(comment.getAuthorId(),
                new AuthorView(comment.getAuthorId(), "未知用户", null));
        return new CommentView(comment.getId(), comment.getVersionId(), comment.getParentId(), comment.getContent(),
                author, comment.getCreatedAt(), replyCount, replies);
    }

    public record CreateCommentRequest(String content, UUID parentId) {}

    public record AuthorView(UUID id, String displayName, String avatarUrl) {}

    public record CommentView(UUID id, UUID versionId, UUID parentId, String content, AuthorView author,
                              Instant createdAt, long replyCount, List<CommentView> replies) {}

    public record CommentList(List<CommentView> items, int page, int size, long totalElements,
                              int totalPages, long totalComments) {}
}
