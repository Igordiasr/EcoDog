package br.com.ecodogpark.backend.dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Quantidade de diárias disponíveis em um contrato")
public record QuantidadeDiariasResponse(
        @Schema(description = "Identificador único do contrato", example = "1")
        Long idContrato,

        @Schema(description = "Quantidade de diárias disponíveis no contrato", example = "5")
        Long quantidade
) {}
