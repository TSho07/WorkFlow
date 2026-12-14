package myself.workflow.dto;

import java.util.List;

public class BatchAutoAssignResponse {
    private Long projectId;
    private String projectName;
    private int totalUnassignedFound;
    private int totalAssigned;
    private List<AutoAssignResultResponse> assignments;
    private String message;

    public BatchAutoAssignResponse() {}

    public Long getProjectId() { return projectId; }
    public void setProjectId(Long projectId) { this.projectId = projectId; }

    public String getProjectName() { return projectName; }
    public void setProjectName(String projectName) { this.projectName = projectName; }

    public int getTotalUnassignedFound() { return totalUnassignedFound; }
    public void setTotalUnassignedFound(int totalUnassignedFound) { this.totalUnassignedFound = totalUnassignedFound; }

    public int getTotalAssigned() { return totalAssigned; }
    public void setTotalAssigned(int totalAssigned) { this.totalAssigned = totalAssigned; }

    public List<AutoAssignResultResponse> getAssignments() { return assignments; }
    public void setAssignments(List<AutoAssignResultResponse> assignments) { this.assignments = assignments; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
}
