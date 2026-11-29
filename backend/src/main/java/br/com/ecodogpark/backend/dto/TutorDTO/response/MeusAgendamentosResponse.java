package br.com.ecodogpark.backend.dto.TutorDTO.response;

import br.com.ecodogpark.backend.enums.DiaSemana;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Schema(description = "Dados dos agendamentos de um pet pertencente ao tutor")
public record MeusAgendamentosResponse(

        @Schema(description = "Identificador único do pet", example = "550e8400-e29b-41d4-a716-446655440000")
        UUID idPet,

        @Schema(description = "Nome do pet", example = "Rex")
        String nomePet,

        @Schema(description = "Nome do serviço contratado", example = "Creche")
        String servico,

        @Schema(description = "Quantidade de dias contratados por semana", example = "3")
        Integer quantidadeDias,

        @Schema(description = "Dias da semana em que o pet possui agendamento", example = "[\"SEGUNDA\", \"QUARTA\", \"SEXTA\"]")
        List<DiaSemana> diasDaSemana,

        @Schema(description = "Lista de datas em que o pet possui agendamentos", example = "[\"2026-11-30\", \"2026-12-02\", \"2026-12-04\"]")
        List<LocalDate> diasAgendados
) {}