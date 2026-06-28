package myself.workflow.services;

import myself.workflow.models.jpa.User;
import org.springframework.http.ResponseEntity;

public interface NotificationService {
    ResponseEntity<?> getNotifications(User currentUser);
    ResponseEntity<?> getUnreadCount(User currentUser);
    ResponseEntity<?> markAsRead(String id, User currentUser);
    ResponseEntity<?> markAllAsRead(User currentUser);
    ResponseEntity<?> deleteNotification(String id, User currentUser);
}
