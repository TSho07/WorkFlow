package myself.workflow.services;

import myself.workflow.models.mongo.Notification;
import myself.workflow.models.jpa.User;
import myself.workflow.dto.MessageResponse;
import myself.workflow.repositories.jpa.UserRepository;
import myself.workflow.repositories.mongo.NotificationRepository;
import myself.workflow.security.UserDetailsImpl;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@org.springframework.stereotype.Service
public class NotificationServiceImpl implements NotificationService {

    private static final Logger logger = LoggerFactory.getLogger(NotificationServiceImpl.class);

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private UserRepository userRepository;

    @Override
    public ResponseEntity<?> getNotifications(User currentUser) {
        try {
            if (currentUser == null) return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Chưa đăng nhập!"));
            List<Notification> notifications = notificationRepository.findByRecipientIdOrderByCreatedAtDesc(currentUser.getId());
            return ResponseEntity.ok(notifications);
        } catch (Exception e) {
            logger.error("Error fetching notifications: {}", e.getMessage(), e);
            return ResponseEntity.status(500).body(new MessageResponse("Lỗi server: " + e.getMessage()));
        }
    }

    @Override
    public ResponseEntity<?> getUnreadCount(User currentUser) {
        try {
            if (currentUser == null) return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Chưa đăng nhập!"));
            long count = notificationRepository.countByRecipientIdAndReadFalse(currentUser.getId());
            Map<String, Long> result = new HashMap<>();
            result.put("count", count);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            logger.error("Error fetching unread count: {}", e.getMessage(), e);
            return ResponseEntity.status(500).body(new MessageResponse("Lỗi server: " + e.getMessage()));
        }
    }

    @Override
    public ResponseEntity<?> markAsRead(String id, User currentUser) {
        if (currentUser == null) return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Chưa đăng nhập!"));
        return notificationRepository.findById(id).map(notif -> {
            if (!notif.getRecipientId().equals(currentUser.getId())) {
                return ResponseEntity.status(403).body(new MessageResponse("Lỗi: Không có quyền!"));
            }
            notif.setRead(true);
            notificationRepository.save(notif);
            return ResponseEntity.ok((Object) new MessageResponse("Đã đánh dấu đã đọc!"));
        }).orElse(ResponseEntity.status(404).body(new MessageResponse("Không tìm thấy thông báo!")));
    }

    @Override
    public ResponseEntity<?> markAllAsRead(User currentUser) {
        if (currentUser == null) return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Chưa đăng nhập!"));
        List<Notification> unread = notificationRepository.findByRecipientIdAndReadFalseOrderByCreatedAtDesc(currentUser.getId());
        unread.forEach(n -> n.setRead(true));
        notificationRepository.saveAll(unread);
        return ResponseEntity.ok(new MessageResponse("Đã đánh dấu tất cả là đã đọc!"));
    }

    @Override
    public ResponseEntity<?> deleteNotification(String id, User currentUser) {
        if (currentUser == null) return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Chưa đăng nhập!"));
        return notificationRepository.findById(id).map(notif -> {
            if (!notif.getRecipientId().equals(currentUser.getId())) {
                return ResponseEntity.status(403).body(new MessageResponse("Lỗi: Không có quyền!"));
            }
            notificationRepository.delete(notif);
            return ResponseEntity.ok((Object) new MessageResponse("Đã xóa thông báo!"));
        }).orElse(ResponseEntity.status(404).body(new MessageResponse("Không tìm thấy thông báo!")));
    }
}
