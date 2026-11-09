package myself.workflow.events;

import myself.workflow.config.KafkaConfig;
import myself.workflow.models.mongo.ActivityLog;
import myself.workflow.models.mongo.Notification;
import myself.workflow.repositories.mongo.ActivityLogRepository;
import myself.workflow.repositories.mongo.NotificationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Component
public class WorkflowEventConsumer {

    private static final Logger logger = LoggerFactory.getLogger(WorkflowEventConsumer.class);

    @Autowired
    private ActivityLogRepository activityLogRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private WorkflowEventProducer eventProducer;

    @KafkaListener(topics = KafkaConfig.TOPIC_ACTIVITY_LOG, groupId = "workflow-consumer-group")
    public void consumeActivityLog(ActivityLogEvent event) {
        logger.debug("Kafka Consumer received ActivityLogEvent: action={} entityId={}", event.getAction(), event.getEntityId());
        ActivityLog log = new ActivityLog();
        log.setEntityType(event.getEntityType());
        log.setEntityId(event.getEntityId());
        log.setAction(event.getAction());
        log.setUserId(event.getUserId());
        log.setTimestamp(event.getTimestamp());
        activityLogRepository.save(log);
    }

    @KafkaListener(topics = KafkaConfig.TOPIC_NOTIFICATION, groupId = "workflow-consumer-group")
    public void consumeNotification(NotificationEvent event) {
        logger.debug("Kafka Consumer received NotificationEvent for user={}: type={}", event.getRecipientId(), event.getType());
        Notification notification = new Notification();
        notification.setRecipientId(event.getRecipientId());
        notification.setType(event.getType());
        notification.setTitle(event.getTitle());
        notification.setMessage(event.getMessage());
        notification.setTaskId(event.getTaskId());
        notification.setTaskTitle(event.getTaskTitle());
        notification.setProjectId(event.getProjectId());
        notification.setProjectName(event.getProjectName());
        if (event.getCreatedAt() != null) {
            notification.setCreatedAt(event.getCreatedAt());
        }
        notificationRepository.save(notification);
        eventProducer.evictUnreadCountCache(event.getRecipientId());
    }
}
