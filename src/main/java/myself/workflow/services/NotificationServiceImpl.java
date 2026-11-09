package myself.workflow.services;

import myself.workflow.events.WorkflowEventProducer;
import myself.workflow.models.mongo.Notification;
import myself.workflow.models.jpa.User;
import myself.workflow.dto.MessageResponse;
import myself.workflow.repositories.mongo.NotificationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.http.ResponseEntity;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@org.springframework.stereotype.Service
public class NotificationServiceImpl implements NotificationService {

    private static final Logger logger = LoggerFactory.getLogger(NotificationServiceImpl.class);

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired(required = false)
    private CacheManager cacheManager;

    @Autowired
    private WorkflowEventProducer eventProducer;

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
            Long userId = currentUser.getId();
            Long count = null;

            if (cacheManager != null) {
                try {
                    Cache cache = cacheManager.getCache("unreadNotifications");
                    if (cache != null) {
                        Number cachedVal = cache.get(userId, Number.class);
                        if (cachedVal != null) {
                            count = cachedVal.longValue();
                        }
                    }
                } catch (Exception e) {
                    logger.debug("Redis cache read skipped for unreadNotifications: {}", e.getMessage());
                }
            }

            if (count == null) {
                count = notificationRepository.countByRecipientIdAndReadFalse(userId);
                if (cacheManager != null) {
                    try {
                        Cache cache = cacheManager.getCache("unreadNotifications");
                        if (cache != null) {
                            cache.put(userId, count);
                        }
                    } catch (Exception e) {
                        logger.debug("Redis cache write skipped for unreadNotifications: {}", e.getMessage());
                    }
                }
            }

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
            eventProducer.evictUnreadCountCache(currentUser.getId());
            return ResponseEntity.ok((Object) new MessageResponse("Đã đánh dấu đã đọc!"));
        }).orElse(ResponseEntity.status(404).body(new MessageResponse("Không tìm thấy thông báo!")));
    }

    @Override
    public ResponseEntity<?> markAllAsRead(User currentUser) {
        if (currentUser == null) return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Chưa đăng nhập!"));
        List<Notification> unread = notificationRepository.findByRecipientIdAndReadFalseOrderByCreatedAtDesc(currentUser.getId());
        unread.forEach(n -> n.setRead(true));
        notificationRepository.saveAll(unread);
        eventProducer.evictUnreadCountCache(currentUser.getId());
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
            eventProducer.evictUnreadCountCache(currentUser.getId());
            return ResponseEntity.ok((Object) new MessageResponse("Đã xóa thông báo!"));
        }).orElse(ResponseEntity.status(404).body(new MessageResponse("Không tìm thấy thông báo!")));
    }
}
