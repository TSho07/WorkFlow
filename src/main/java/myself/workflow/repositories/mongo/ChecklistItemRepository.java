package myself.workflow.repositories.mongo;

import myself.workflow.models.mongo.ChecklistItem;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface ChecklistItemRepository extends MongoRepository<ChecklistItem, String> {
    List<ChecklistItem> findByTaskId(Long taskId);
}
