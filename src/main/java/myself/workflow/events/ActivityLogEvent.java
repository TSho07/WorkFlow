package myself.workflow.events;

import java.io.Serializable;
import java.time.LocalDateTime;

public class ActivityLogEvent implements Serializable {
    private String entityType;
    private Long entityId;
    private String action;
    private Long userId;
    private LocalDateTime timestamp;

    public ActivityLogEvent() {}

    public ActivityLogEvent(String entityType, Long entityId, String action, Long userId, LocalDateTime timestamp) {
        this.entityType = entityType;
        this.entityId = entityId;
        this.action = action;
        this.userId = userId;
        this.timestamp = timestamp;
    }

    public String getEntityType() { return entityType; }
    public void setEntityType(String entityType) { this.entityType = entityType; }

    public Long getEntityId() { return entityId; }
    public void setEntityId(Long entityId) { this.entityId = entityId; }

    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public LocalDateTime getTimestamp() { return timestamp; }
    public void setTimestamp(LocalDateTime timestamp) { this.timestamp = timestamp; }
}
