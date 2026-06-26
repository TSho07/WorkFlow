package myself.workflow.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.CreateBucketRequest;
import software.amazon.awssdk.services.s3.model.HeadBucketRequest;
import software.amazon.awssdk.services.s3.model.NoSuchBucketException;

@Configuration
public class S3BucketInitializer {

    @Value("${workflow.aws.bucket-name}")
    private String bucketName;

    @Bean
    public ApplicationRunner initializeBucket(S3Client s3Client) {
        return args -> {
            try {
                s3Client.headBucket(HeadBucketRequest.builder().bucket(bucketName).build());
                System.out.println("S3 bucket already exists: " + bucketName);
            } catch (NoSuchBucketException e) {
                try {
                    s3Client.createBucket(CreateBucketRequest.builder().bucket(bucketName).build());
                    System.out.println("Successfully created S3 bucket: " + bucketName);
                } catch (Exception ex) {
                    System.err.println("Failed to auto-create S3 bucket: " + ex.getMessage());
                }
            } catch (Exception e) {
                // Trong môi trường S3 / MinIO nếu bucket chưa tồn tại có thể ném ra AwsServiceException chung
                // Thử tạo bucket luôn nếu gặp lỗi kiểm tra
                try {
                    s3Client.createBucket(CreateBucketRequest.builder().bucket(bucketName).build());
                    System.out.println("Auto-created S3 bucket after check error: " + bucketName);
                } catch (Exception ex) {
                    System.err.println("Error checking and failed to create S3 bucket: " + e.getMessage() + " -> " + ex.getMessage());
                }
            }
        };
    }
}
