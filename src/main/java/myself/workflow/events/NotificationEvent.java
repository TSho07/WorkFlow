package myself.workflow.events;

import java.io.Serializable;
import java.time.LocalDateTime;

public class NotificationEvent implements Serializable {
    private Long recipientId;
    private String type;
    private String title;
    private String message;
    private Long taskId;
    private String taskTitle;
    private Long projectId;
    private String projectName;
    private LocalDateTime createdAt;

    public NotificationEvent() {}

    public NotificationEvent(Long recipientId, String type, String title, String message,
                             Long taskId, String taskTitle, Long projectId, String projectName) {
        this.recipientId = recipientId;
        this.type = type;
        this.title = title;
        this.message = message;
        this.taskId = taskId;
        this.taskTitle = taskTitle;
        this.projectId = projectId;
        this.projectName = projectName;
        this.createdAt = LocalDateTime.now();
    }

    public Long getRecipientId() { return recipientId; }
    public void setRecipientId(Long recipientId) { this.recipientId = recipientId; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }

    public Long getTaskId() { return taskId; }
    public void setTaskId(Long taskId) { this.taskId = taskId; }

    public String getTaskTitle() { return taskTitle; }
    public void setTaskTitle(String taskTitle) { this.taskTitle = taskTitle; }

    public Long getProjectId() { return projectId; }
    public void setProjectId(Long projectId) { this.projectId = projectId; }

    public String getProjectName() { return projectName; }
    public void setProjectName(String projectName) { this.projectName = projectName; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
