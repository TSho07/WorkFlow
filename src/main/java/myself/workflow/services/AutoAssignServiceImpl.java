package myself.workflow.services;

import myself.workflow.dto.AutoAssignCandidateScore;
import myself.workflow.dto.AutoAssignPreviewRequest;
import myself.workflow.dto.AutoAssignResultResponse;
import myself.workflow.dto.BatchAutoAssignResponse;
import myself.workflow.dto.MessageResponse;
import myself.workflow.events.ActivityLogEvent;
import myself.workflow.events.NotificationEvent;
import myself.workflow.events.WorkflowEventProducer;
import myself.workflow.models.jpa.Project;
import myself.workflow.models.jpa.RoleName;
import myself.workflow.models.jpa.Task;
import myself.workflow.models.jpa.User;
import myself.workflow.repositories.jpa.ProjectRepository;
import myself.workflow.repositories.jpa.TaskRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Thuật toán Tự động Giao Công việc (Weighted Multi-Criteria Auto-Assignment - WMC-AutoAssign)
 *
 * Đối tượng sử dụng: ROLE_HEAD, ROLE_MANAGER.
 * Đối tượng nhận việc mặc định: Nhân viên (ROLE_EMPLOYEE) là thành viên của dự án.
 *
 * Thuật toán kết hợp 4 tiêu chí có trọng số động theo độ ưu tiên (priority):
 *   1. S_workload    : Khối lượng công việc hiệu dụng (dựa trên priority & tiến độ còn lại)
 *   2. S_deadline    : Áp lực hạn chót (task quá hạn, sắp đến hạn, xung đột deadline)
 *   3. S_performance : Hiệu suất lịch sử với làm mượt Laplace (chống Cold-Start)
 *   4. S_contextFit  : Mức độ am hiểu dự án & tương đồng từ khóa công việc
 */
@Service
@Transactional
public class AutoAssignServiceImpl implements AutoAssignService {

    private static final double WORKLOAD_DECAY_ALPHA = 0.25;
    private static final double DEADLINE_DECAY_BETA = 0.35;
    private static final double LAPLACE_ALPHA = 3.0;
    private static final double LAPLACE_PRIOR = 0.70;
    private static final double TIE_EPSILON = 0.01;

    private static final Set<String> STOP_WORDS = Set.of(
        "va", "cua", "cho", "cac", "mot", "nhung", "trong", "voi", "khi", "sau", "truoc",
        "de", "duoc", "tai", "tu", "den", "la", "co", "khong", "ve", "nhu", "hay", "hoac",
        "the", "and", "for", "with", "from", "that", "this", "into", "task", "work", "update",
        "cong", "viec", "lam", "xu", "ly", "kiem", "tra", "he", "thong", "du", "an"
    );

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private TaskRepository taskRepository;

    @Autowired
    private WorkflowEventProducer eventProducer;

    @Override
    @Transactional(readOnly = true)
    public ResponseEntity<?> previewAutoAssign(Long projectId, AutoAssignPreviewRequest request, User currentUser) {
        ResponseEntity<?> authError = validateManagerOrHeadAccess(currentUser, projectId);
        if (authError != null) return authError;

        Project project = projectRepository.findById(projectId).orElse(null);
        if (project == null) {
            return ResponseEntity.status(404).body(new MessageResponse("Lỗi: Không tìm thấy dự án!"));
        }

        boolean includeManagers = request != null && Boolean.TRUE.equals(request.getIncludeManagers());
        Long excludeUserId = request != null ? request.getExcludeUserId() : null;
        List<User> candidates = filterCandidates(project, includeManagers, excludeUserId);
        if (candidates.isEmpty()) {
            return ResponseEntity.badRequest().body(new MessageResponse(
                "Lỗi: Dự án chưa có nhân viên (EMPLOYEE) nào hợp lệ để tự động giao việc!"
            ));
        }

        String title = request != null ? request.getTitle() : "";
        String description = request != null ? request.getDescription() : "";
        String priority = normalizePriority(request != null ? request.getPriority() : "MEDIUM");
        LocalDate dueDate = request != null ? request.getDueDate() : null;

        Map<Long, List<Task>> tasksByUser = loadTasksGroupedByUser(candidates);
        List<ScoredCandidateInternal> ranked = scoreAndRankCandidates(
            candidates, tasksByUser, project.getId(), title, description, priority, dueDate
        );

        AutoAssignResultResponse response = buildResultResponse(
            null, title, project, priority, ranked,
            "Đã phân tích " + ranked.size() + " ứng viên và đề xuất nhân viên phù hợp nhất."
        );
        return ResponseEntity.ok(response);
    }

    @Override
    public ResponseEntity<?> autoAssignTask(Long taskId, boolean includeManagers, User currentUser) {
        if (currentUser == null) {
            return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Người dùng chưa đăng nhập hoặc không hợp lệ!"));
        }
        if (currentUser.getRole() != RoleName.ROLE_HEAD && currentUser.getRole() != RoleName.ROLE_MANAGER) {
            return ResponseEntity.status(403).body(new MessageResponse("Lỗi: Chỉ Trưởng phòng (HEAD) hoặc Quản lý (MANAGER) mới có quyền tự động giao việc!"));
        }

        Task task = taskRepository.findById(taskId).orElse(null);
        if (task == null) {
            return ResponseEntity.status(404).body(new MessageResponse("Lỗi: Không tìm thấy công việc!"));
        }
        Project project = task.getProject();
        if (project == null) {
            return ResponseEntity.badRequest().body(new MessageResponse("Lỗi: Công việc không thuộc dự án nào!"));
        }

        ResponseEntity<?> accessError = validateProjectPermission(currentUser, project);
        if (accessError != null) return accessError;

        if ("CLOSED".equals(task.getStatus()) || "CANCELLED".equals(task.getStatus())) {
            return ResponseEntity.badRequest().body(new MessageResponse("Lỗi: Không thể tự động giao công việc đã đóng hoặc đã hủy!"));
        }
        if ("COMPLETED".equals(project.getStatus())) {
            return ResponseEntity.badRequest().body(new MessageResponse("Lỗi: Không thể tự động giao việc trong dự án đã hoàn thành!"));
        }

        List<User> candidates = filterCandidates(project, includeManagers, null);
        if (candidates.isEmpty()) {
            return ResponseEntity.badRequest().body(new MessageResponse(
                "Lỗi: Dự án chưa có nhân viên (EMPLOYEE) nào hợp lệ để tự động giao việc!"
            ));
        }

        String priority = normalizePriority(task.getPriority());
        Map<Long, List<Task>> tasksByUser = loadTasksGroupedByUser(candidates);
        // Loại bỏ chính task hiện tại khỏi workload của ứng viên cũ (trường hợp re-assign)
        tasksByUser.values().forEach(list -> list.removeIf(t -> t.getId() != null && t.getId().equals(task.getId())));

        List<ScoredCandidateInternal> ranked = scoreAndRankCandidates(
            candidates, tasksByUser, project.getId(), task.getTitle(), task.getDescription(), priority, task.getDueDate()
        );

        ScoredCandidateInternal winner = ranked.get(0);
        applyAssignment(task, winner.user, winner.dto.getTotalScore(), currentUser);

        AutoAssignResultResponse response = buildResultResponse(
            task.getId(), task.getTitle(), project, priority, ranked,
            "Đã tự động giao công việc \"" + task.getTitle() + "\" cho " + winner.user.getFullName()
                + " (điểm phù hợp: " + winner.dto.getTotalScore() + "/100)."
        );
        return ResponseEntity.ok(response);
    }

    @Override
    public ResponseEntity<?> autoAssignAllUnassignedInProject(Long projectId, boolean includeManagers, User currentUser) {
        ResponseEntity<?> authError = validateManagerOrHeadAccess(currentUser, projectId);
        if (authError != null) return authError;

        Project project = projectRepository.findById(projectId).orElse(null);
        if (project == null) {
            return ResponseEntity.status(404).body(new MessageResponse("Lỗi: Không tìm thấy dự án!"));
        }
        if ("COMPLETED".equals(project.getStatus())) {
            return ResponseEntity.badRequest().body(new MessageResponse("Lỗi: Không thể tự động giao việc trong dự án đã hoàn thành!"));
        }

        List<User> candidates = filterCandidates(project, includeManagers, null);
        if (candidates.isEmpty()) {
            return ResponseEntity.badRequest().body(new MessageResponse(
                "Lỗi: Dự án chưa có nhân viên (EMPLOYEE) nào hợp lệ để tự động giao việc!"
            ));
        }

        List<Task> unassignedTasks = taskRepository.findByProjectIdAndAssigneeIsNull(projectId).stream()
            .filter(t -> !"CLOSED".equals(t.getStatus()) && !"CANCELLED".equals(t.getStatus()))
            .sorted(Comparator
                .comparingInt((Task t) -> priorityRank(t.getPriority())).reversed()
                .thenComparing(t -> t.getDueDate() != null ? t.getDueDate() : LocalDate.MAX)
                .thenComparing(Task::getId))
            .collect(Collectors.toList());

        BatchAutoAssignResponse batchResponse = new BatchAutoAssignResponse();
        batchResponse.setProjectId(project.getId());
        batchResponse.setProjectName(project.getName());
        batchResponse.setTotalUnassignedFound(unassignedTasks.size());

        if (unassignedTasks.isEmpty()) {
            batchResponse.setTotalAssigned(0);
            batchResponse.setAssignments(List.of());
            batchResponse.setMessage("Tất cả công việc đang mở trong dự án đã có người phụ trách.");
            return ResponseEntity.ok(batchResponse);
        }

        // Tải workload toàn cục 1 lần và cập nhật động sau mỗi lần gán (Greedy Online Scheduling)
        Map<Long, List<Task>> tasksByUser = loadTasksGroupedByUser(candidates);
        List<AutoAssignResultResponse> assignmentResults = new ArrayList<>();

        for (Task task : unassignedTasks) {
            String priority = normalizePriority(task.getPriority());
            List<ScoredCandidateInternal> ranked = scoreAndRankCandidates(
                candidates, tasksByUser, project.getId(), task.getTitle(), task.getDescription(), priority, task.getDueDate()
            );

            ScoredCandidateInternal winner = ranked.get(0);
            applyAssignment(task, winner.user, winner.dto.getTotalScore(), currentUser);

            // Cập nhật trạng thái workload ảo ngay lập tức để task tiếp theo được cân bằng tải
            tasksByUser.computeIfAbsent(winner.user.getId(), k -> new ArrayList<>()).add(task);

            assignmentResults.add(buildResultResponse(
                task.getId(), task.getTitle(), project, priority, ranked,
                "Giao cho " + winner.user.getFullName() + " (" + winner.dto.getTotalScore() + " điểm)"
            ));
        }

        batchResponse.setTotalAssigned(assignmentResults.size());
        batchResponse.setAssignments(assignmentResults);
        batchResponse.setMessage("Đã tự động phân công thành công " + assignmentResults.size() + " công việc cho nhân viên.");
        return ResponseEntity.ok(batchResponse);
    }

    // ==================== CORE SCORING ALGORITHM ====================

    private List<ScoredCandidateInternal> scoreAndRankCandidates(
        List<User> candidates,
        Map<Long, List<Task>> tasksByUser,
        Long projectId,
        String targetTitle,
        String targetDescription,
        String priority,
        LocalDate targetDueDate
    ) {
        WeightProfile weights = getWeightsForPriority(priority);
        Set<String> targetKeywords = extractKeywords((targetTitle != null ? targetTitle : "") + " " + (targetDescription != null ? targetDescription : ""));
        LocalDate today = LocalDate.now();

        List<ScoredCandidateInternal> results = new ArrayList<>();

        for (User candidate : candidates) {
            List<Task> allUserTasks = tasksByUser.getOrDefault(candidate.getId(), Collections.emptyList());

            List<Task> activeTasks = new ArrayList<>();
            List<Task> completedTasks = new ArrayList<>();
            int validHistoryCount = 0;
            int projectCompletedCount = 0;
            LocalDateTime lastAssignedAt = null;

            for (Task t : allUserTasks) {
                String st = t.getStatus();
                if (!"CANCELLED".equals(st)) {
                    validHistoryCount++;
                }
                if ("CLOSED".equals(st)) {
                    completedTasks.add(t);
                    if (t.getProject() != null && projectId.equals(t.getProject().getId())) {
                        projectCompletedCount++;
                    }
                } else if (!"CANCELLED".equals(st)) {
                    activeTasks.add(t);
                }

                if (t.getCreatedAt() != null && (lastAssignedAt == null || t.getCreatedAt().isAfter(lastAssignedAt))) {
                    lastAssignedAt = t.getCreatedAt();
                }
            }

            // 1. Effective Workload Score
            double effectiveWorkload = 0.0;
            for (Task t : activeTasks) {
                double pWeight = priorityWeight(t.getPriority());
                double remainingRatio = Math.max(0.0, Math.min(1.0, (100.0 - t.getProgress()) / 100.0));
                effectiveWorkload += pWeight * remainingRatio;
            }
            double workloadScore = 100.0 / (1.0 + WORKLOAD_DECAY_ALPHA * effectiveWorkload);

            // 2. Deadline Pressure Score
            double deadlinePressure = 0.0;
            int overdueCount = 0;
            for (Task t : activeTasks) {
                LocalDate d = t.getDueDate();
                if (d == null) continue;
                long daysLeft = ChronoUnit.DAYS.between(today, d);
                if (daysLeft < 0) {
                    overdueCount++;
                    deadlinePressure += 3.0;
                } else if (daysLeft <= 3) {
                    deadlinePressure += 1.5;
                }
                if (targetDueDate != null && Math.abs(ChronoUnit.DAYS.between(targetDueDate, d)) <= 2) {
                    deadlinePressure += 1.0;
                }
            }
            double deadlineScore = 100.0 / (1.0 + DEADLINE_DECAY_BETA * deadlinePressure);

            // 3. Historical Performance Score (Laplace Smoothing)
            double performanceScore = ((completedTasks.size() + LAPLACE_ALPHA * LAPLACE_PRIOR) / (validHistoryCount + LAPLACE_ALPHA)) * 100.0;

            // 4. Context Fit Score (Project Familiarity + Keyword Similarity)
            double projectFamScore = Math.min(1.0, projectCompletedCount / 5.0) * 60.0;
            double keywordScore = computeKeywordSimilarityScore(targetKeywords, completedTasks);
            double contextFitScore = projectFamScore + keywordScore;
            if (contextFitScore < 20.0) {
                // Điểm cơ sở tối thiểu vì ứng viên đã thuộc thành viên dự án
                contextFitScore = 20.0;
            }

            // Total Weighted Score
            double totalScore = weights.wWorkload * workloadScore
                              + weights.wDeadline * deadlineScore
                              + weights.wPerformance * performanceScore
                              + weights.wContextFit * contextFitScore;

            AutoAssignCandidateScore dto = new AutoAssignCandidateScore();
            dto.setUserId(candidate.getId());
            dto.setUsername(candidate.getUsername());
            dto.setFullName(candidate.getFullName());
            dto.setRole(candidate.getRole() != null ? candidate.getRole().name() : null);
            dto.setTotalScore(round2(totalScore));
            dto.setWorkloadScore(round2(workloadScore));
            dto.setDeadlineScore(round2(deadlineScore));
            dto.setPerformanceScore(round2(performanceScore));
            dto.setContextFitScore(round2(contextFitScore));
            dto.setEffectiveWorkload(round2(effectiveWorkload));
            dto.setActiveTaskCount(activeTasks.size());
            dto.setOverdueTaskCount(overdueCount);
            dto.setCompletedTaskCount(completedTasks.size());
            dto.setProjectCompletedCount(projectCompletedCount);
            dto.setReason(buildExplanationReason(dto));

            results.add(new ScoredCandidateInternal(
                candidate, dto, activeTasks.size(), allUserTasks.size(), lastAssignedAt
            ));
        }

        // Sắp xếp giảm dần theo TotalScore + Quy tắc phá hòa xác định (Deterministic Tie-Breaking)
        results.sort((a, b) -> {
            double diff = b.dto.getTotalScore() - a.dto.getTotalScore();
            if (Math.abs(diff) >= TIE_EPSILON) {
                return diff > 0 ? 1 : -1;
            }
            if (a.activeCount != b.activeCount) {
                return Integer.compare(a.activeCount, b.activeCount);
            }
            if (a.totalCount != b.totalCount) {
                return Integer.compare(a.totalCount, b.totalCount);
            }
            if (a.lastAssignedAt == null && b.lastAssignedAt != null) return -1;
            if (a.lastAssignedAt != null && b.lastAssignedAt == null) return 1;
            if (a.lastAssignedAt != null && !a.lastAssignedAt.equals(b.lastAssignedAt)) {
                return a.lastAssignedAt.compareTo(b.lastAssignedAt);
            }
            return Long.compare(a.user.getId(), b.user.getId());
        });

        return results;
    }

    // ==================== HELPER METHODS ====================

    private void applyAssignment(Task task, User assignee, double score, User currentUser) {
        User oldAssignee = task.getAssignee();
        task.setAssignee(assignee);
        if ("NEW".equals(task.getStatus()) || task.getStatus() == null) {
            task.setStatus("IN_PROGRESS");
        }
        taskRepository.save(task);

        String oldName = oldAssignee != null ? oldAssignee.getFullName() : "Chưa giao";
        logActivity(task.getId(), "ASSIGNEE_CHANGED|||" + oldName + "|||" + assignee.getFullName() + " (Tự động - " + score + "đ)", currentUser.getId());

        createNotification(
            assignee.getId(),
            "TASK_ASSIGNED",
            "Bạn được hệ thống tự động giao công việc mới",
            currentUser.getFullName() + " đã sử dụng chức năng tự động phân công giao công việc \"" + task.getTitle() + "\" cho bạn.",
            task
        );
    }

    private ResponseEntity<?> validateManagerOrHeadAccess(User currentUser, Long projectId) {
        if (currentUser == null) {
            return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Người dùng chưa đăng nhập hoặc không hợp lệ!"));
        }
        if (currentUser.getRole() != RoleName.ROLE_HEAD && currentUser.getRole() != RoleName.ROLE_MANAGER) {
            return ResponseEntity.status(403).body(new MessageResponse("Lỗi: Chỉ Trưởng phòng (HEAD) hoặc Quản lý (MANAGER) mới có quyền tự động giao việc!"));
        }
        Project project = projectRepository.findById(projectId).orElse(null);
        if (project == null) {
            return ResponseEntity.status(404).body(new MessageResponse("Lỗi: Không tìm thấy dự án!"));
        }
        return validateProjectPermission(currentUser, project);
    }

    private ResponseEntity<?> validateProjectPermission(User currentUser, Project project) {
        if (currentUser.getRole() == RoleName.ROLE_HEAD) {
            return null;
        }
        boolean isMember = project.getMembers().stream().anyMatch(m -> m.getId().equals(currentUser.getId()));
        boolean isCreator = project.getCreatedBy() != null && project.getCreatedBy().getId().equals(currentUser.getId());
        if (!isMember && !isCreator) {
            return ResponseEntity.status(403).body(new MessageResponse("Lỗi: Quản lý chỉ có quyền tự động giao việc trong dự án mà mình tham gia!"));
        }
        return null;
    }

    private List<User> filterCandidates(Project project, boolean includeManagers, Long excludeUserId) {
        Set<User> members = project.getMembers();
        if (members == null || members.isEmpty()) return Collections.emptyList();

        List<User> employees = members.stream()
            .filter(u -> u.getRole() == RoleName.ROLE_EMPLOYEE)
            .filter(u -> excludeUserId == null || !u.getId().equals(excludeUserId))
            .collect(Collectors.toList());

        if (!includeManagers) {
            return employees;
        }

        List<User> extended = new ArrayList<>(employees);
        members.stream()
            .filter(u -> u.getRole() == RoleName.ROLE_MANAGER)
            .filter(u -> excludeUserId == null || !u.getId().equals(excludeUserId))
            .forEach(extended::add);
        return extended;
    }

    private Map<Long, List<Task>> loadTasksGroupedByUser(List<User> candidates) {
        List<Task> allTasks = taskRepository.findByAssigneeIn(candidates);
        Map<Long, List<Task>> map = new HashMap<>();
        for (User u : candidates) {
            map.put(u.getId(), new ArrayList<>());
        }
        for (Task t : allTasks) {
            if (t.getAssignee() != null) {
                map.computeIfAbsent(t.getAssignee().getId(), k -> new ArrayList<>()).add(t);
            }
        }
        return map;
    }

    private double computeKeywordSimilarityScore(Set<String> targetKeywords, List<Task> completedTasks) {
        if (targetKeywords.isEmpty() || completedTasks.isEmpty()) return 0.0;
        Set<String> historyKeywords = new HashSet<>();
        for (Task t : completedTasks) {
            String text = (t.getTitle() != null ? t.getTitle() : "") + " " + (t.getDescription() != null ? t.getDescription() : "");
            historyKeywords.addAll(extractKeywords(text));
        }
        if (historyKeywords.isEmpty()) return 0.0;

        long matchCount = targetKeywords.stream().filter(historyKeywords::contains).count();
        double overlapRatio = (double) matchCount / targetKeywords.size();
        return Math.min(1.0, overlapRatio) * 40.0;
    }

    private Set<String> extractKeywords(String text) {
        if (text == null || text.isBlank()) return Collections.emptySet();
        String normalized = Normalizer.normalize(text, Normalizer.Form.NFD)
            .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
            .replace('đ', 'd')
            .replace('Đ', 'd')
            .toLowerCase(Locale.ROOT)
            .replaceAll("[^a-z0-9\\s]", " ");

        Set<String> tokens = new HashSet<>();
        for (String token : normalized.split("\\s+")) {
            if (token.length() >= 3 && !STOP_WORDS.contains(token)) {
                tokens.add(token);
            }
        }
        return tokens;
    }

    private String buildExplanationReason(AutoAssignCandidateScore s) {
        List<String> parts = new ArrayList<>();
        if (s.getActiveTaskCount() == 0) {
            parts.add("Hiện đang rảnh (0 việc đang làm)");
        } else {
            parts.add("Đang phụ trách " + s.getActiveTaskCount() + " việc (tải hiệu dụng " + s.getEffectiveWorkload() + ")");
        }
        if (s.getOverdueTaskCount() == 0) {
            parts.add("không có việc quá hạn");
        } else {
            parts.add("có " + s.getOverdueTaskCount() + " việc quá hạn");
        }
        if (s.getCompletedTaskCount() > 0) {
            parts.add("đã hoàn thành " + s.getCompletedTaskCount() + " việc");
        } else {
            parts.add("nhân viên mới (áp dụng điểm chuẩn hóa)");
        }
        if (s.getProjectCompletedCount() > 0) {
            parts.add("am hiểu dự án (" + s.getProjectCompletedCount() + " việc đã đóng)");
        }
        return String.join(", ", parts) + ".";
    }

    private AutoAssignResultResponse buildResultResponse(
        Long taskId,
        String taskTitle,
        Project project,
        String priority,
        List<ScoredCandidateInternal> ranked,
        String message
    ) {
        WeightProfile weights = getWeightsForPriority(priority);
        Map<String, Double> weightMap = new LinkedHashMap<>();
        weightMap.put("workload", weights.wWorkload);
        weightMap.put("deadline", weights.wDeadline);
        weightMap.put("performance", weights.wPerformance);
        weightMap.put("contextFit", weights.wContextFit);

        List<AutoAssignCandidateScore> candidateDTOs = ranked.stream().map(r -> r.dto).collect(Collectors.toList());

        AutoAssignResultResponse res = new AutoAssignResultResponse();
        res.setTaskId(taskId);
        res.setTaskTitle(taskTitle);
        res.setProjectId(project.getId());
        res.setProjectName(project.getName());
        res.setPriority(priority);
        res.setWeightsApplied(weightMap);
        res.setSelectedCandidate(candidateDTOs.isEmpty() ? null : candidateDTOs.get(0));
        res.setCandidates(candidateDTOs);
        res.setMessage(message);
        return res;
    }

    private WeightProfile getWeightsForPriority(String priority) {
        if ("HIGH".equals(priority)) {
            return new WeightProfile(0.35, 0.25, 0.25, 0.15);
        } else if ("LOW".equals(priority)) {
            return new WeightProfile(0.50, 0.25, 0.10, 0.15);
        }
        return new WeightProfile(0.40, 0.25, 0.20, 0.15);
    }

    private String normalizePriority(String priority) {
        if (priority == null) return "MEDIUM";
        String upper = priority.trim().toUpperCase(Locale.ROOT);
        if ("HIGH".equals(upper) || "LOW".equals(upper)) return upper;
        return "MEDIUM";
    }

    private double priorityWeight(String priority) {
        if ("HIGH".equalsIgnoreCase(priority)) return 3.0;
        if ("LOW".equalsIgnoreCase(priority)) return 1.0;
        return 2.0;
    }

    private int priorityRank(String priority) {
        if ("HIGH".equalsIgnoreCase(priority)) return 3;
        if ("MEDIUM".equalsIgnoreCase(priority)) return 2;
        return 1;
    }

    private double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    private void logActivity(Long taskId, String action, Long userId) {
        ActivityLogEvent event = new ActivityLogEvent("TASK", taskId, action, userId, LocalDateTime.now());
        eventProducer.publishActivityLog(event);
    }

    private void createNotification(Long recipientId, String type, String title, String message, Task task) {
        Long taskId = task != null ? task.getId() : null;
        String taskTitle = task != null ? task.getTitle() : null;
        Long projectId = (task != null && task.getProject() != null) ? task.getProject().getId() : null;
        String projectName = (task != null && task.getProject() != null) ? task.getProject().getName() : null;

        NotificationEvent event = new NotificationEvent(
            recipientId, type, title, message, taskId, taskTitle, projectId, projectName
        );
        eventProducer.publishNotification(event);
    }

    private static class WeightProfile {
        final double wWorkload;
        final double wDeadline;
        final double wPerformance;
        final double wContextFit;

        WeightProfile(double wWorkload, double wDeadline, double wPerformance, double wContextFit) {
            this.wWorkload = wWorkload;
            this.wDeadline = wDeadline;
            this.wPerformance = wPerformance;
            this.wContextFit = wContextFit;
        }
    }

    private static class ScoredCandidateInternal {
        final User user;
        final AutoAssignCandidateScore dto;
        final int activeCount;
        final int totalCount;
        final LocalDateTime lastAssignedAt;

        ScoredCandidateInternal(User user, AutoAssignCandidateScore dto, int activeCount, int totalCount, LocalDateTime lastAssignedAt) {
            this.user = user;
            this.dto = dto;
            this.activeCount = activeCount;
            this.totalCount = totalCount;
            this.lastAssignedAt = lastAssignedAt;
        }
    }
}
