package myself.workflow.services;

import myself.workflow.models.jpa.User;
import myself.workflow.models.mongo.Attachment;
import myself.workflow.repositories.mongo.AttachmentRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class MongoServiceImpl implements MongoService {

    @Autowired
    private AttachmentRepository attachmentRepository;

    @Autowired
    private org.springframework.data.mongodb.gridfs.GridFsTemplate gridFsTemplate;

    @Override
    public Attachment uploadReport(Long taskId, MultipartFile file, User currentUser) throws Exception {
        String fileName = System.currentTimeMillis() + "_" + file.getOriginalFilename();
        
        // Use GridFS to store the file
        gridFsTemplate.store(file.getInputStream(), fileName, file.getContentType());
        
        Attachment attachment = new Attachment();
        attachment.setTaskId(taskId);
        attachment.setUploaderId(currentUser.getId());
        attachment.setFileName(file.getOriginalFilename());
        attachment.setFileUrl("/api/tasks/report/download/" + fileName);
        attachment.setUploadedAt(LocalDateTime.now());
        
        return attachmentRepository.save(attachment);
    }

    @Override
    public List<Attachment> getReportsByTask(Long taskId) {
        return attachmentRepository.findByTaskId(taskId);
    }

    @Override
    public byte[] downloadReport(String fileName) throws Exception {
        com.mongodb.client.gridfs.model.GridFSFile gridFSFile = gridFsTemplate.findOne(
                new org.springframework.data.mongodb.core.query.Query(
                        org.springframework.data.mongodb.core.query.Criteria.where("filename").is(fileName)
                )
        );
        
        if (gridFSFile != null) {
            org.springframework.data.mongodb.gridfs.GridFsResource resource = gridFsTemplate.getResource(gridFSFile);
            return resource.getInputStream().readAllBytes();
        }
        throw new Exception("File not found in GridFS");
    }
}
