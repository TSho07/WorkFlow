package myself.workflow.dto;

public class AutoAssignCandidateScore {
    private Long userId;
    private String username;
    private String fullName;
    private String role;

    private double totalScore;
    private double workloadScore;
    private double deadlineScore;
    private double performanceScore;
    private double contextFitScore;

    private double effectiveWorkload;
    private int activeTaskCount;
    private int overdueTaskCount;
    private int completedTaskCount;
    private int projectCompletedCount;
    private String reason;

    public AutoAssignCandidateScore() {}

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public double getTotalScore() { return totalScore; }
    public void setTotalScore(double totalScore) { this.totalScore = totalScore; }

    public double getWorkloadScore() { return workloadScore; }
    public void setWorkloadScore(double workloadScore) { this.workloadScore = workloadScore; }

    public double getDeadlineScore() { return deadlineScore; }
    public void setDeadlineScore(double deadlineScore) { this.deadlineScore = deadlineScore; }

    public double getPerformanceScore() { return performanceScore; }
    public void setPerformanceScore(double performanceScore) { this.performanceScore = performanceScore; }

    public double getContextFitScore() { return contextFitScore; }
    public void setContextFitScore(double contextFitScore) { this.contextFitScore = contextFitScore; }

    public double getEffectiveWorkload() { return effectiveWorkload; }
    public void setEffectiveWorkload(double effectiveWorkload) { this.effectiveWorkload = effectiveWorkload; }

    public int getActiveTaskCount() { return activeTaskCount; }
    public void setActiveTaskCount(int activeTaskCount) { this.activeTaskCount = activeTaskCount; }

    public int getOverdueTaskCount() { return overdueTaskCount; }
    public void setOverdueTaskCount(int overdueTaskCount) { this.overdueTaskCount = overdueTaskCount; }

    public int getCompletedTaskCount() { return completedTaskCount; }
    public void setCompletedTaskCount(int completedTaskCount) { this.completedTaskCount = completedTaskCount; }

    public int getProjectCompletedCount() { return projectCompletedCount; }
    public void setProjectCompletedCount(int projectCompletedCount) { this.projectCompletedCount = projectCompletedCount; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
}
