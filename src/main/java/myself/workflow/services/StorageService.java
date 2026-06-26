package myself.workflow.services;

import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;

public interface StorageService {
    String uploadFile(String folder, String fileName, MultipartFile file) throws IOException;
    byte[] downloadFile(String fileKey) throws IOException;
    void deleteFile(String fileKey);
}
