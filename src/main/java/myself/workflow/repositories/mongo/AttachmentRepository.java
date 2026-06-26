package myself.workflow.repositories.mongo;

import myself.workflow.models.mongo.Attachment;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface AttachmentRepository extends MongoRepository<Attachment, String> {
    List<Attachment> findByTaskId(Long taskId);
}
