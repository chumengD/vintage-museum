package cn.digitalmemory.museum.profile;

import cn.digitalmemory.museum.common.ApiException;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

@Component
public class AvatarStorage {
    private static final long MAX_BYTES = 2 * 1024 * 1024;
    private static final int MAX_DIMENSION = 2048;
    private static final long MAX_PIXELS = 4_000_000;

    private final Path root;

    public AvatarStorage(@Value("${museum.storage.avatars:./data/uploads/avatars}") String directory) {
        root = Path.of(directory).toAbsolutePath().normalize();
    }

    public Stored save(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) throw invalid("请选择非空头像图片");
        if (file.getSize() > MAX_BYTES)
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "UPLOAD_TOO_LARGE", "头像不能超过 2 MiB");
        byte[] encoded;
        int width, height;
        try (var input = ImageIO.createImageInputStream(new ByteArrayInputStream(file.getBytes()))) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw invalid("头像必须为真实 PNG 或 JPEG 图片");
            var reader = readers.next();
            try {
                reader.setInput(input);
                if (!Set.of("png", "jpeg", "jpg").contains(reader.getFormatName().toLowerCase(Locale.ROOT)))
                    throw invalid("头像仅支持 PNG 或 JPEG");
                width = reader.getWidth(0);
                height = reader.getHeight(0);
                if (width < 1 || height < 1 || width > MAX_DIMENSION || height > MAX_DIMENSION
                        || (long) width * height > MAX_PIXELS)
                    throw invalid("头像宽高不能超过 2048 像素，总像素不能超过 400 万");
                var output = new ByteArrayOutputStream();
                if (!ImageIO.write(reader.read(0), "png", output)) throw invalid("无法编码头像");
                encoded = output.toByteArray();
            } finally {
                reader.dispose();
            }
        } catch (ApiException e) {
            throw e;
        } catch (IOException | RuntimeException e) {
            throw invalid("无法解码头像图片");
        }
        Files.createDirectories(root);
        String key = UUID.randomUUID() + ".png";
        try {
            Files.write(root.resolve(key), encoded, StandardOpenOption.CREATE_NEW);
        } catch (IOException e) {
            try {
                Files.deleteIfExists(root.resolve(key));
            } catch (IOException cleanup) {
                e.addSuppressed(cleanup);
            }
            throw e;
        }
        return new Stored(key, width, height);
    }

    public Resource read(String key) {
        Path path = root.resolve(key).normalize();
        if (!path.getParent().equals(root) || !Files.isRegularFile(path))
            throw new ApiException(HttpStatus.NOT_FOUND, "AVATAR_NOT_FOUND", "头像文件不存在");
        return new FileSystemResource(path);
    }

    public void delete(String key) throws IOException {
        Files.deleteIfExists(root.resolve(key));
    }

    private ApiException invalid(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", message, Map.of("image", message));
    }

    public record Stored(String key, int width, int height) {}
}
