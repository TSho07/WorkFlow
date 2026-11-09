package myself.workflow.config;

import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;

@Configuration
public class KafkaConfig {

    public static final String TOPIC_ACTIVITY_LOG = "workflow-activity-logs";
    public static final String TOPIC_NOTIFICATION = "workflow-notifications";

    @Bean
    public NewTopic activityLogTopic() {
        return TopicBuilder.name(TOPIC_ACTIVITY_LOG)
                .partitions(3)
                .replicas(1)
                .build();
    }

    @Bean
    public NewTopic notificationTopic() {
        return TopicBuilder.name(TOPIC_NOTIFICATION)
                .partitions(3)
                .replicas(1)
                .build();
    }
}
