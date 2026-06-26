package myself.workflow.dto;

import java.time.LocalDateTime;

public class ActivityLogResponse {
    private String id;
    private String action;
    private String userFullName;
    private LocalDateTime timestamp;

    public ActivityLogResponse(String id, String action, String userFullName, LocalDateTime timestamp) {
        this.id = id;
        this.action = action;
        this.userFullName = userFullName;
        this.timestamp = timestamp;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }

    public String getUserFullName() { return userFullName; }
    public void setUserFullName(String userFullName) { this.userFullName = userFullName; }

    public LocalDateTime getTimestamp() { return timestamp; }
    public void setTimestamp(LocalDateTime timestamp) { this.timestamp = timestamp; }
}
