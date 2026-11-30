package br.com.ecodogpark.backend.repository;

import br.com.ecodogpark.backend.entity.ObservacaoDoDiaEntity;
import br.com.ecodogpark.backend.enums.SituacaoAgendamento;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface ObservacaoDoDiaRepository extends JpaRepository<ObservacaoDoDiaEntity, Long> {
    @Query("""
            SELECT o FROM ObservacaoDoDiaEntity o
            WHERE o.agendamento.fkPet.idPet = :idPet
              AND o.agendamento.fkCalendario.data = :data
              AND o.agendamento.situacao = :situacao
            ORDER BY o.horario, o.idObservacoes
            """)
    List<ObservacaoDoDiaEntity> buscarPorPetEDataEAgendamento(
            @Param("idPet") UUID idPet,
            @Param("data") LocalDate data,
            @Param("situacao") SituacaoAgendamento situacao
    );
}
