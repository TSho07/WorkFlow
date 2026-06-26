package myself.workflow.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3ClientBuilder;

import java.net.URI;

@Configuration
public class S3Config {

    @Value("${workflow.aws.access-key}")
    private String accessKey;

    @Value("${workflow.aws.secret-key}")
    private String secretKey;

    @Value("${workflow.aws.region}")
    private String region;

    @Value("${workflow.aws.endpoint-url:}")
    private String endpointUrl;

    @Bean
    public S3Client s3Client() {
        AwsBasicCredentials credentials = AwsBasicCredentials.create(accessKey, secretKey);
        S3ClientBuilder builder = S3Client.builder()
                .credentialsProvider(StaticCredentialsProvider.create(credentials))
                .region(Region.of(region));

        if (endpointUrl != null && !endpointUrl.trim().isEmpty()) {
            builder.endpointOverride(URI.create(endpointUrl));
            builder.forcePathStyle(true);
        }

        return builder.build();
    }
}
