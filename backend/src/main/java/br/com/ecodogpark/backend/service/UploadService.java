package br.com.ecodogpark.backend.service;

import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

public interface UploadService {
    String upload(UUID idPet, MultipartFile arquivo);

    void delete(UUID idPet);
}
