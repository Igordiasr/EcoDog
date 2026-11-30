package br.com.ecodogpark.backend.controller;

import br.com.ecodogpark.backend.service.UploadService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

@RestController
@RequestMapping("/pets")
public class UploadController {
    private final UploadService uploadService;

    public UploadController(UploadService uploadService) {
        this.uploadService = uploadService;
    }

    @PostMapping(value = "/{idPet}/foto", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<String> uploadFoto(@PathVariable UUID idPet,
                                             @RequestParam("arquivo") MultipartFile arquivo) {

        String url = uploadService.upload(idPet, arquivo);
        return ResponseEntity.ok(url);
    }
}
