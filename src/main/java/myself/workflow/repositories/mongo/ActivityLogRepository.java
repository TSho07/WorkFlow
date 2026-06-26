package myself.workflow.repositories.mongo;

import myself.workflow.models.mongo.ActivityLog;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface ActivityLogRepository extends MongoRepository<ActivityLog, String> {
    List<ActivityLog> findByEntityTypeAndEntityId(String entityType, Long entityId);
}
