package br.com.ecodogpark.backend.service;

import br.com.ecodogpark.backend.entity.PetsEntity;
import br.com.ecodogpark.backend.exception.PetNaoEncontradoException;
import br.com.ecodogpark.backend.repository.PetRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;

@Service
public class LocalUploadService implements UploadService {
    private static final long MAX_FILE_SIZE = 5 * 1024 * 1024;
    private final PetRepository petRepository;
    private final Path diretorioUpload;

    public LocalUploadService(PetRepository petRepository, Path diretorioUpload) {
        this.petRepository = petRepository;
        this.diretorioUpload = diretorioUpload.toAbsolutePath().normalize();
    }

    @Override
    public String upload(UUID idPet, MultipartFile arquivo) {
        if (arquivo.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "O arquivo não pode estar vazio.");
        }

        if (arquivo.getSize() > MAX_FILE_SIZE) {
            throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, "A imagem não pode ultrapassar 5 MB");
        }

        PetsEntity pet = petRepository.findById(idPet)
                .orElseThrow(() -> new PetNaoEncontradoException("Pet não encontrado"));

        String extensao = obterExtensao(arquivo);

        try {
            Path diretorioPet = diretorioUpload.resolve(idPet.toString());

            if (!diretorioPet.startsWith(diretorioUpload)) {
                throw new IllegalArgumentException("Diretório inválido");
            }

            Files.createDirectories(diretorioPet);

            Path caminhoArquivo = diretorioPet.resolve("foto" + extensao);
            arquivo.transferTo(caminhoArquivo);

            String url = "/uploads/pets/" + idPet + "/foto" + extensao;

            pet.setFotoUrl(url);
            petRepository.save(pet);

            return url;

        } catch (IOException e) {
            throw new RuntimeException("Erro ao salvar foto do pet", e);
        }
    }

    @Override
    public void delete(UUID idPet) {
        try {
            Path diretorioPet = diretorioUpload.resolve(idPet.toString());

            if (!diretorioPet.startsWith(diretorioUpload)) {
                throw new IllegalArgumentException("Diretório inválido.");
            }

            if (Files.exists(diretorioPet)) {
                try (DirectoryStream<Path> arquivos = Files.newDirectoryStream(diretorioPet)){
                    for (Path arquivo : arquivos) {
                        Files.deleteIfExists(arquivo);
                    }
                }
            }
            Files.deleteIfExists(diretorioPet);
        } catch (IOException e) {
            throw new RuntimeException("Erro ao excluir foto do pet", e);
        }
    }

    private String obterExtensao(MultipartFile arquivo) {
        String tipo = arquivo.getContentType();

        return switch (tipo == null ? "" : tipo) {
            case "image/jpeg", "image/jpg" -> ".jpg";
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";

            default -> throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Formato de imagem não permitido.");
        };
    }
}
