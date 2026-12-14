package myself.workflow.dto;

import java.time.LocalDate;

public class AutoAssignPreviewRequest {
    private String title;
    private String description;
    private String priority = "MEDIUM";
    private LocalDate dueDate;
    private Boolean includeManagers = false;
    private Long excludeUserId;

    public AutoAssignPreviewRequest() {}

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getPriority() { return priority; }
    public void setPriority(String priority) { this.priority = priority; }

    public LocalDate getDueDate() { return dueDate; }
    public void setDueDate(LocalDate dueDate) { this.dueDate = dueDate; }

    public Boolean getIncludeManagers() { return includeManagers; }
    public void setIncludeManagers(Boolean includeManagers) { this.includeManagers = includeManagers; }

    public Long getExcludeUserId() { return excludeUserId; }
    public void setExcludeUserId(Long excludeUserId) { this.excludeUserId = excludeUserId; }
}
