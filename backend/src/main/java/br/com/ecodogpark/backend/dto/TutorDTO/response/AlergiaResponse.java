package br.com.ecodogpark.backend.dto.TutorDTO.response;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Dados de retorno de uma alergia cadastrada")
public record AlergiaResponse(
        @Schema(description = "Identificador único da alergia", example = "1")
        Integer idAlergia,

        @Schema(description = "Nome da alergia", example = "Dermatite")
        String nome
) {}
