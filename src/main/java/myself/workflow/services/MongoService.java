package myself.workflow.services;

import org.springframework.web.multipart.MultipartFile;
import myself.workflow.models.mongo.Attachment;
import myself.workflow.models.jpa.User;

import java.util.List;

public interface MongoService {
    Attachment uploadReport(Long taskId, MultipartFile file, User currentUser) throws Exception;
    List<Attachment> getReportsByTask(Long taskId);
    byte[] downloadReport(String fileName) throws Exception;
}
