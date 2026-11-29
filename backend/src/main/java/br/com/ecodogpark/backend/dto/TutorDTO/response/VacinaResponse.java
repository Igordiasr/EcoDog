package br.com.ecodogpark.backend.dto.TutorDTO.response;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Dados de retorno de uma vacina cadastrada")
public record VacinaResponse(

        @Schema(description = "Identificador único da vacina", example = "1")
        Integer idVacina,

        @Schema(description = "Nome da vacina", example = "Antirrábica")
        String nome,

        @Schema(description = "Tipo ou classificação da vacina", example = "Obrigatória")
        String tipo
) {}