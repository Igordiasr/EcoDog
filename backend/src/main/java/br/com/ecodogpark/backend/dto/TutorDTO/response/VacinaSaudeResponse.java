package br.com.ecodogpark.backend.dto.TutorDTO.response;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDate;

@Schema(description = "Dados da vacina associada ao pet")
public record VacinaSaudeResponse(
        @Schema(description = "Identificador da vacina")
        Integer idVacina,
        @Schema(description = "Nome da vacina")
        String nome,
        @Schema(description = "Tipo da vacina")
        String tipo,
        @Schema(description = "Data de aplicação da vacina")
        LocalDate dataAplicacao,
        @Schema(description = "Data de validade da vacina")
        LocalDate dataValidade
) {
}
