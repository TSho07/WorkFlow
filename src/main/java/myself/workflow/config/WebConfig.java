package myself.workflow.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {
    // CORS được cấu hình tập trung trong WebSecurityConfig.corsConfigurationSource()
}
