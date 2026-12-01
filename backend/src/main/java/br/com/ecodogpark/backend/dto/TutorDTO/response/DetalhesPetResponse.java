package br.com.ecodogpark.backend.dto.TutorDTO.response;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Schema(description = "Dados cadastrais e de saúde do pet")
public record DetalhesPetResponse(
        @Schema(description = "Identificador do pet")
        UUID idPet,
        @Schema(description = "Identificador do tutor")
        UUID idTutor,
        @Schema(description = "Nome do pet")
        String nome,
        @Schema(description = "Raça do pet")
        String raca,
        @Schema(description = "Sexo do pet")
        String sexo,
        @Schema(description = "Indica se o pet é castrado")
        Boolean castrado,
        @Schema(description = "Data de nascimento do pet")
        LocalDate dataNascimento,
        @Schema(description = "Observação sobre o pet")
        String observacao,
        @Schema(description = "Comportamento do pet com outros animais")
        String relacaoComOutros,
        @Schema(description = "Nome do veterinário responsável")
        String veterinario,
        @Schema(description = "Telefone do veterinário")
        String telefoneVeterinario,
        @Schema(description = "Indica se o pet possui convênio")
        Boolean convenio,
        @Schema(description = "URL da foto do pet")
        String fotoUrl,
        @Schema(description = "Vacinas associadas ao pet")
        List<VacinaSaudeResponse> vacinasDoPet,
        @Schema(description = "Medicações associadas ao pet")
        List<MedicacaoSaudeResponse> medicacoesDoPet,
        @Schema(description = "Alergias associadas ao pet")
        List<AlergiaResponse> alergiasDoPet
) {
}
