package myself.workflow.controllers;

import myself.workflow.models.jpa.User;
import myself.workflow.services.NotificationService;
import myself.workflow.repositories.jpa.UserRepository;
import myself.workflow.security.UserDetailsImpl;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private UserRepository userRepository;

    private User getCurrentUserEntity() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) return null;
        Object principal = authentication.getPrincipal();
        if (!(principal instanceof UserDetailsImpl)) return null;
        UserDetailsImpl userDetails = (UserDetailsImpl) principal;
        return userRepository.findById(userDetails.getId()).orElse(null);
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE', 'ADMIN')")
    public ResponseEntity<?> getNotifications() {
        return notificationService.getNotifications(getCurrentUserEntity());
    }

    @GetMapping("/unread-count")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE', 'ADMIN')")
    public ResponseEntity<?> getUnreadCount() {
        return notificationService.getUnreadCount(getCurrentUserEntity());
    }

    @PutMapping("/{id}/read")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE', 'ADMIN')")
    public ResponseEntity<?> markAsRead(@PathVariable String id) {
        return notificationService.markAsRead(id, getCurrentUserEntity());
    }

    @PutMapping("/read-all")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE', 'ADMIN')")
    public ResponseEntity<?> markAllAsRead() {
        return notificationService.markAllAsRead(getCurrentUserEntity());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE', 'ADMIN')")
    public ResponseEntity<?> deleteNotification(@PathVariable String id) {
        return notificationService.deleteNotification(id, getCurrentUserEntity());
    }
}
