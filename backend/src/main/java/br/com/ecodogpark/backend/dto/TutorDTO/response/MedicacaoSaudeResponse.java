package br.com.ecodogpark.backend.dto.TutorDTO.response;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Dados da medicação associada ao pet")
public record MedicacaoSaudeResponse(
        @Schema(description = "Identificador da medicação")
        Long idMedicacao,
        @Schema(description = "Nome da medicação")
        String nome,
        @Schema(description = "Tipo da medicação")
        String tipo,
        @Schema(description = "Frequência da medicação")
        String frequencia,
        @Schema(description = "Dosagem prescrita")
        String dosagem,
        @Schema(description = "Indica se a medicação está em uso")
        Boolean emUso
) {
}
