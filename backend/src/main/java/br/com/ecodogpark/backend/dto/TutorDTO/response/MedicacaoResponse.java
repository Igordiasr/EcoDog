package br.com.ecodogpark.backend.dto.TutorDTO.response;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Dados de retorno de uma medicação cadastrada")
public record MedicacaoResponse(
        @Schema(description = "Identificador único da medicação", example = "1")
        Long idMedicacao,

        @Schema(description = "Nome da medicação", example = "Antialérgico")
        String nome,

        @Schema(description = "Tipo ou classificação da medicação", example = "Comprimido")
        String tipo
) {}