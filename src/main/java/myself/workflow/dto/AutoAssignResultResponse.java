package myself.workflow.dto;

import java.util.List;
import java.util.Map;

public class AutoAssignResultResponse {
    private Long taskId;
    private String taskTitle;
    private Long projectId;
    private String projectName;
    private String priority;
    private Map<String, Double> weightsApplied;
    private AutoAssignCandidateScore selectedCandidate;
    private List<AutoAssignCandidateScore> candidates;
    private String message;

    public AutoAssignResultResponse() {}

    public Long getTaskId() { return taskId; }
    public void setTaskId(Long taskId) { this.taskId = taskId; }

    public String getTaskTitle() { return taskTitle; }
    public void setTaskTitle(String taskTitle) { this.taskTitle = taskTitle; }

    public Long getProjectId() { return projectId; }
    public void setProjectId(Long projectId) { this.projectId = projectId; }

    public String getProjectName() { return projectName; }
    public void setProjectName(String projectName) { this.projectName = projectName; }

    public String getPriority() { return priority; }
    public void setPriority(String priority) { this.priority = priority; }

    public Map<String, Double> getWeightsApplied() { return weightsApplied; }
    public void setWeightsApplied(Map<String, Double> weightsApplied) { this.weightsApplied = weightsApplied; }

    public AutoAssignCandidateScore getSelectedCandidate() { return selectedCandidate; }
    public void setSelectedCandidate(AutoAssignCandidateScore selectedCandidate) { this.selectedCandidate = selectedCandidate; }

    public List<AutoAssignCandidateScore> getCandidates() { return candidates; }
    public void setCandidates(List<AutoAssignCandidateScore> candidates) { this.candidates = candidates; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
}
