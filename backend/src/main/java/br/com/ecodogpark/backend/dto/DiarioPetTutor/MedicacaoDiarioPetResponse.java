package br.com.ecodogpark.backend.dto.DiarioPetTutor;

import io.swagger.v3.oas.annotations.media.Schema;

import br.com.ecodogpark.backend.enums.SituacaoMedicacao;

@Schema(description = "Dados de retorno de medicacao diario pet")
public record MedicacaoDiarioPetResponse(
        @Schema(description = "Nome da medicação")
        String nome,
        @Schema(description = "Situação atual")
        SituacaoMedicacao status,
        @Schema(description = "Observação registrada pelo monitor sobre a medicação")
        String observacao
) {
}
