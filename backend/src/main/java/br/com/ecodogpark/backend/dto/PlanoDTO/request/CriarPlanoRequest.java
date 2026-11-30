package br.com.ecodogpark.backend.dto.PlanoDTO.request;

import br.com.ecodogpark.backend.enums.CategoriaServico;
import br.com.ecodogpark.backend.enums.ModalidadeServico;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;

@Schema(description = "Dados necessários para cadastrar um serviço ou plano")
public record CriarPlanoRequest(
        @NotBlank @Size(max = 100)
        @Schema(description = "Nome do serviço ou plano", example = "Creche semanal")
        String nome,
        @NotNull
        @Schema(description = "Categoria do serviço", example = "CRECHE")
        CategoriaServico categoria,
        @NotNull
        @Schema(description = "Modalidade de cobrança", example = "PLANO")
        ModalidadeServico modalidade,
        @NotBlank @Size(max = 2)
        @Schema(description = "Frequência do plano, quando aplicável", example = "3")
        String frequencia,
        @NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2)
        @Schema(description = "Valor do serviço em reais", example = "150.00")
        BigDecimal valor,
        @NotNull
        @Schema(description = "Indica se o serviço/plano começa ativo", example = "true")
        Boolean status
) {
}
