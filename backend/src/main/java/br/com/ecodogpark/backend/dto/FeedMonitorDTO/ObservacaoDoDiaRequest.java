package br.com.ecodogpark.backend.dto.FeedMonitorDTO;

import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Schema(description = "Dados de entrada para observacao do dia")
public record ObservacaoDoDiaRequest(
        @NotBlank
        @Size(max = 200)
        @Schema(description = "Texto da observação geral do pet", example = "O pet brincou no jardim durante a tarde.")
        String observacao){
}
