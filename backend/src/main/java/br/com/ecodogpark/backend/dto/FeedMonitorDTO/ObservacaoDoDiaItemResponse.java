package br.com.ecodogpark.backend.dto.FeedMonitorDTO;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalTime;

@Schema(description = "Observação geral registrada para o pet no agendamento do dia")
public record ObservacaoDoDiaItemResponse(
        @Schema(description = "Identificador da observação", example = "12")
        Long idObservacao,
        @Schema(description = "Texto da observação", example = "O pet brincou no jardim durante a tarde.")
        String observacao,
        @Schema(description = "Horário em que a observação foi registrada", example = "15:30:00")
        LocalTime horario
) {
}
