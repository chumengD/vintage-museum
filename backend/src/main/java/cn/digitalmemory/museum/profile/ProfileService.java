package cn.digitalmemory.museum.profile;

import cn.digitalmemory.museum.comment.CommentRepository;
import cn.digitalmemory.museum.common.ApiException;
import cn.digitalmemory.museum.content.ContentStatus;
import cn.digitalmemory.museum.favorite.Favorite;
import cn.digitalmemory.museum.favorite.FavoriteRepository;
import cn.digitalmemory.museum.revision.RevisionRepository;
import cn.digitalmemory.museum.series.SeriesRepository;
import cn.digitalmemory.museum.user.User;
import cn.digitalmemory.museum.user.UserRepository;
import cn.digitalmemory.museum.version.VersionRepository;
import java.io.IOException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

@Service
public class ProfileService {
    private static final Logger log = LoggerFactory.getLogger(ProfileService.class);
    private static final int MAX_DISPLAY_NAME = 40;
    private static final int MAX_BIO = 200;

    private final UserRepository users;
    private final AvatarStorage avatars;
    private final SeriesRepository series;
    private final VersionRepository versions;
    private final FavoriteRepository favorites;
    private final CommentRepository comments;
    private final RevisionRepository revisions;
    private final TransactionTemplate transactions;

    public ProfileService(UserRepository users, AvatarStorage avatars, SeriesRepository series,
                          VersionRepository versions, FavoriteRepository favorites, CommentRepository comments,
                          RevisionRepository revisions, PlatformTransactionManager transactionManager) {
        this.users = users;
        this.avatars = avatars;
        this.series = series;
        this.versions = versions;
        this.favorites = favorites;
        this.comments = comments;
        this.revisions = revisions;
        this.transactions = new TransactionTemplate(transactionManager);
    }

    public MeView me(UUID userId) {
        return meView(requireActive(userId));
    }

    public PublicUser update(UUID userId, Map<String, Object> body) {
        Map<String, Object> fields = body == null ? Map.of() : body;
        Map<String, String> errors = new LinkedHashMap<>();
        String displayName = null;
        String bio = null;
        boolean displayNameProvided = fields.containsKey("displayName");
        boolean bioProvided = fields.containsKey("bio");

        for (String field : fields.keySet()) {
            if (!field.equals("displayName") && !field.equals("bio"))
                errors.put(field, "当前版本暂不支持该字段");
        }
        if (displayNameProvided) {
            Object value = fields.get("displayName");
            if (value == null) {
                displayName = null;
            } else if (value instanceof String text) {
                String trimmed = text.trim();
                if (trimmed.isEmpty()) {
                    displayName = null;
                } else if (trimmed.length() > MAX_DISPLAY_NAME) {
                    errors.put("displayName", "显示名须为 1～40 个字符");
                } else {
                    displayName = trimmed;
                }
            } else {
                errors.put("displayName", "显示名必须为字符串");
            }
        }
        if (bioProvided) {
            Object value = fields.get("bio");
            if (value == null) {
                bio = null;
            } else if (value instanceof String text) {
                String trimmed = text.trim();
                if (trimmed.isEmpty()) {
                    bio = null;
                } else if (trimmed.length() > MAX_BIO) {
                    errors.put("bio", "个人简介不能超过 200 个字符");
                } else {
                    bio = trimmed;
                }
            } else {
                errors.put("bio", "个人简介必须为字符串");
            }
        }
        if (!errors.isEmpty())
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "请检查输入字段", errors);

        User user = requireActive(userId);
        String nextDisplayName = displayNameProvided ? displayName : user.getDisplayName();
        String nextBio = bioProvided ? bio : user.getBio();
        if (!Objects.equals(nextDisplayName, user.getDisplayName()) || !Objects.equals(nextBio, user.getBio())) {
            user.updateProfile(nextDisplayName, nextBio);
            users.saveAndFlush(user);
        }
        return publicUser(user);
    }

    public PublicUser uploadAvatar(UUID userId, MultipartFile image) {
        AvatarStorage.Stored stored;
        try {
            stored = avatars.save(image);
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "头像保存失败，请稍后重试");
        }
        String previous;
        try {
            previous = transactions.execute(status -> {
                User user = requireActive(userId);
                String old = user.getAvatarStorageKey();
                user.changeAvatar(stored.key());
                users.saveAndFlush(user);
                return old;
            });
        } catch (RuntimeException e) {
            deleteQuietly(stored.key());
            throw e;
        }
        if (previous != null && !previous.equals(stored.key())) deleteQuietly(previous);
        return publicUser(requireActive(userId));
    }

    public void deleteAvatar(UUID userId) {
        String previous = transactions.execute(status -> {
            User user = requireActive(userId);
            String old = user.getAvatarStorageKey();
            if (old != null) {
                user.changeAvatar(null);
                users.saveAndFlush(user);
            }
            return old;
        });
        if (previous != null) deleteQuietly(previous);
    }

    public Resource avatar(UUID userId) {
        User user = users.findById(userId)
                .filter(candidate -> candidate.getStatus() == User.Status.ACTIVE)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AVATAR_NOT_FOUND", "用户不存在或尚未设置头像"));
        String key = user.getAvatarStorageKey();
        if (key == null)
            throw new ApiException(HttpStatus.NOT_FOUND, "AVATAR_NOT_FOUND", "用户尚未设置头像");
        return avatars.read(key);
    }

    public PublicProfile publicProfile(UUID userId) {
        User user = requireActive(userId);
        return new PublicProfile(publicUser(user), stats(user.getId()));
    }

    public User requireActive(UUID userId) {
        return users.findById(userId)
                .filter(user -> user.getStatus() == User.Status.ACTIVE)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "用户不存在或已停用"));
    }

    public PublicUser publicUser(User user) {
        return new PublicUser(user.getId(), user.getUsername(), blankToNull(user.getDisplayName()),
                blankToNull(user.getBio()), avatarUrl(user), user.getCreatedAt());
    }

    private MeView meView(User user) {
        return new MeView(user.getId(), user.getUsername(), user.getEmail(), user.isEmailVerified(),
                blankToNull(user.getDisplayName()), blankToNull(user.getBio()), avatarUrl(user), user.getCreatedAt());
    }

    private Stats stats(UUID userId) {
        return new Stats(
                versions.countByCreatedByAndStatus(userId, ContentStatus.PUBLISHED),
                series.countByCreatedByAndStatus(userId, ContentStatus.PUBLISHED),
                favorites.countByUserIdAndTargetType(userId, Favorite.TargetType.SERIES),
                favorites.countByUserIdAndTargetType(userId, Favorite.TargetType.VERSION),
                comments.countByAuthorId(userId),
                revisions.countByEditorId(userId));
    }

    private String avatarUrl(User user) {
        return user.getAvatarStorageKey() == null ? null : "/api/users/" + user.getId() + "/avatar";
    }

    private static String blankToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private void deleteQuietly(String key) {
        try {
            avatars.delete(key);
        } catch (IOException e) {
            log.warn("Failed to delete avatar file {}", key, e);
        }
    }

    public record PublicUser(UUID id, String username, String displayName, String bio, String avatarUrl,
                             Instant createdAt) {}

    public record MeView(UUID id, String username, String email, boolean emailVerified, String displayName,
                         String bio, String avatarUrl, Instant createdAt) {}

    public record Stats(long publishedVersions, long createdSeries, long favoriteSeries, long favoriteVersions,
                        long comments, long edits) {}

    public record PublicProfile(PublicUser user, Stats stats) {}
}
