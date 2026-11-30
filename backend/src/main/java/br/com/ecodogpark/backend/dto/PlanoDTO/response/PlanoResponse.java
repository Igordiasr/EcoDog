package br.com.ecodogpark.backend.dto.PlanoDTO.response;

import br.com.ecodogpark.backend.enums.CategoriaServico;
import br.com.ecodogpark.backend.enums.ModalidadeServico;
import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;

@Schema(description = "Dados retornados de um serviço ou plano cadastrado")
public record PlanoResponse(
        @Schema(description = "Identificador do serviço ou plano", example = "1")
        Integer id,
        @Schema(description = "Nome do serviço ou plano", example = "Creche semanal")
        String nome,
        @Schema(description = "Categoria do serviço", example = "CRECHE")
        CategoriaServico categoria,
        @Schema(description = "Modalidade de cobrança", example = "PLANO")
        ModalidadeServico modalidade,
        @Schema(description = "Frequência do plano, quando aplicável", example = "3")
        String frequencia,
        @Schema(description = "Valor do serviço em reais", example = "150.00")
        BigDecimal valor,
        @Schema(description = "Indica se o serviço/plano está ativo", example = "true")
        Boolean status
) {
}
