package myself.workflow.events;

import myself.workflow.config.KafkaConfig;
import myself.workflow.models.mongo.ActivityLog;
import myself.workflow.models.mongo.Notification;
import myself.workflow.repositories.mongo.ActivityLogRepository;
import myself.workflow.repositories.mongo.NotificationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

import java.util.concurrent.CompletableFuture;

@Service
public class WorkflowEventProducer {

    private static final Logger logger = LoggerFactory.getLogger(WorkflowEventProducer.class);

    @Autowired
    private KafkaTemplate<String, Object> kafkaTemplate;

    @Autowired
    private ActivityLogRepository activityLogRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired(required = false)
    private CacheManager cacheManager;

    public void publishActivityLog(ActivityLogEvent event) {
        try {
            String key = event.getEntityType() + "_" + event.getEntityId();
            CompletableFuture<?> future = kafkaTemplate.send(KafkaConfig.TOPIC_ACTIVITY_LOG, key, event);
            future.whenComplete((result, ex) -> {
                if (ex != null) {
                    logger.warn("Kafka unavailable when sending ActivityLogEvent ({}). Saving directly to MongoDB as fallback.", ex.getMessage());
                    saveActivityLogDirectly(event);
                } else {
                    logger.debug("Published ActivityLogEvent to Kafka topic {}: {} on {}", KafkaConfig.TOPIC_ACTIVITY_LOG, event.getAction(), key);
                }
            });
        } catch (Exception e) {
            logger.warn("Failed to enqueue ActivityLogEvent to Kafka ({}). Saving directly to MongoDB.", e.getMessage());
            saveActivityLogDirectly(event);
        }
    }

    public void publishNotification(NotificationEvent event) {
        try {
            String key = String.valueOf(event.getRecipientId());
            CompletableFuture<?> future = kafkaTemplate.send(KafkaConfig.TOPIC_NOTIFICATION, key, event);
            future.whenComplete((result, ex) -> {
                if (ex != null) {
                    logger.warn("Kafka unavailable when sending NotificationEvent ({}). Saving directly to MongoDB as fallback.", ex.getMessage());
                    saveNotificationDirectly(event);
                } else {
                    logger.debug("Published NotificationEvent to Kafka topic {} for recipient {}", KafkaConfig.TOPIC_NOTIFICATION, key);
                }
            });
        } catch (Exception e) {
            logger.warn("Failed to enqueue NotificationEvent to Kafka ({}). Saving directly to MongoDB.", e.getMessage());
            saveNotificationDirectly(event);
        }
    }

    private void saveActivityLogDirectly(ActivityLogEvent event) {
        ActivityLog log = new ActivityLog();
        log.setEntityType(event.getEntityType());
        log.setEntityId(event.getEntityId());
        log.setAction(event.getAction());
        log.setUserId(event.getUserId());
        log.setTimestamp(event.getTimestamp());
        activityLogRepository.save(log);
    }

    private void saveNotificationDirectly(NotificationEvent event) {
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
        evictUnreadCountCache(event.getRecipientId());
    }

    public void evictUnreadCountCache(Long recipientId) {
        if (cacheManager != null && recipientId != null) {
            try {
                Cache cache = cacheManager.getCache("unreadNotifications");
                if (cache != null) {
                    cache.evict(recipientId);
                }
            } catch (Exception e) {
                logger.debug("Could not evict unreadNotifications cache for user {}: {}", recipientId, e.getMessage());
            }
        }
    }
}
