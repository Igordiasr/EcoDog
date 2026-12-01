package br.com.ecodogpark.backend.dto.TutorDTO.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Schema(description = "Dados de entrada para atualização da própria senha")
public record AtualizarSenhaRequest(
        @Schema(description = "Senha atual do usuário")
        @NotBlank
        String senhaAtual,

        @Schema(description = "Nova senha do usuário")
        @NotBlank @Size(min = 8, max = 100)
        String novaSenha
) {
}
