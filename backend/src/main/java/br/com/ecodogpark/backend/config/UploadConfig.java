package br.com.ecodogpark.backend.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.nio.file.Path;
import java.nio.file.Paths;

@Configuration
public class UploadConfig {
    @Bean
    public Path diretorioUpload(@Value("${app.upload.dir}") String diretorio) {
        return Paths.get(diretorio)
                .toAbsolutePath()
                .normalize();
    }
}
