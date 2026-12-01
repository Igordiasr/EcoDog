package br.com.ecodogpark.backend.service;

import br.com.ecodogpark.backend.dto.AtividadesDoDiaDTO.response.AtividadeProgramadaResponse;
import br.com.ecodogpark.backend.dto.AtividadesDoDiaDTO.response.AtividadesDoDiaResponse;
import br.com.ecodogpark.backend.dto.AtividadesDoDiaDTO.response.DBAtividadesResponse;
import br.com.ecodogpark.backend.dto.AtividadesDoDiaDTO.response.GrupoPetsResponse;
import br.com.ecodogpark.backend.entity.SituacaoAtividade;
import br.com.ecodogpark.backend.repository.AtividadeDoDiaRepository;
import br.com.ecodogpark.backend.repository.ParticipacaoDoPetRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AtividadesDoDiaServiceTest {
    @Mock
    private ParticipacaoDoPetRepository participacaoDoPetRepository;
    @Mock
    private AtividadeDoDiaRepository atividadeDoDiaRepository;

    @InjectMocks
    private AtividadesDoDiaService atividadesDoDiaService;

    private DBAtividadesResponse criarDBAtividadesResponse(
            Long idAtividadeDoDia,
            LocalDate dataAgendamento,
            String atividade,
            String descricao,
            String categoria,
            LocalTime horaInicio,
            LocalTime horaFim,
            String andamento,
            Long idAgendamento,
            Long idParticipacaoDoPet,
            UUID idPet,
            String nomeDoPet,
            Integer grupo
    ) {
        return new DBAtividadesResponse(
                idAtividadeDoDia,
                dataAgendamento,
                atividade,
                descricao,
                categoria,
                horaInicio,
                horaFim,
                andamento,
                idAgendamento,
                idParticipacaoDoPet,
                idPet,
                nomeDoPet,
                grupo,
                null
        );
    }

    @Nested
    @DisplayName("Testes do método buscarAtividadeDoDia")
    class BuscarAtividadeDoDiaTest {
        @Test
        @DisplayName("Deve retornar as atividades do dia com seus respectivos grupos e pets")
        void deveRetornarAtividadesDoDiaComGruposEPets() {

            LocalDate data = LocalDate.now(ZoneId.of("America/Sao_Paulo"));

            UUID idPet1 = UUID.randomUUID();
            UUID idPet2 = UUID.randomUUID();
            UUID idPet3 = UUID.randomUUID();

            DBAtividadesResponse atividade1 = criarDBAtividadesResponse(
                    1L, data, "Passeio", "Passeio no parque", "Recreação",
                    LocalTime.of(9, 0), LocalTime.of(10, 0),
                    "PENDENTE", 100L, 10L, idPet1, "Rex", 1
            );

            DBAtividadesResponse atividade2 = criarDBAtividadesResponse(
                    1L, data, "Passeio", "Passeio no parque", "Recreação",
                    LocalTime.of(9, 0), LocalTime.of(10, 0),
                    "PENDENTE", 101L, 11L, idPet2, "Thor", 2
            );

            DBAtividadesResponse atividade3 = criarDBAtividadesResponse(
                    1L, data, "Passeio", "Passeio no parque", "Recreação",
                    LocalTime.of(9, 0), LocalTime.of(10, 0),
                    "PENDENTE", 102L, 12L, idPet3, "Bob", 2
            );

            when(participacaoDoPetRepository.listarAtividadesdoDia(data)).thenReturn(List.of(atividade1, atividade2, atividade3));

            AtividadesDoDiaResponse response = atividadesDoDiaService.buscarAtividadesDoDia();

            assertNotNull(response);
            assertEquals(data, response.data());
            assertEquals(1, response.atividadesDoDia().size());

            AtividadeProgramadaResponse atividade = response.atividadesDoDia().getFirst();

            assertEquals(1L, atividade.idAtividadeDoDia());
            assertEquals("Passeio", atividade.nome());
            assertEquals("Passeio no parque", atividade.descricao());
            assertEquals("Recreação", atividade.categoria());
            assertEquals("PENDENTE", atividade.situacao());

            assertEquals(2, atividade.grupos().size());

            GrupoPetsResponse grupo1 = atividade.grupos().get(0);
            GrupoPetsResponse grupo2 = atividade.grupos().get(1);

            assertEquals(1, grupo1.grupo());
            assertEquals(1, grupo1.petsDoGrupo().size());
            assertEquals("Rex", grupo1.petsDoGrupo().getFirst().nome());
            assertEquals(idPet1, grupo1.petsDoGrupo().getFirst().idPet());

            assertEquals(2, grupo2.grupo());
            assertEquals(2, grupo2.petsDoGrupo().size());

            assertEquals("Thor", grupo2.petsDoGrupo().get(0).nome());
            assertEquals("Bob", grupo2.petsDoGrupo().get(1).nome());

            verify(participacaoDoPetRepository).listarAtividadesdoDia(data);
        }

        @Test
        @DisplayName("Deve retornar uma lista vazia quando não houver atividades no dia")
        void deveRetornarListaVaziaQuandoNaoHouverAtividades() {

            LocalDate data = LocalDate.now(ZoneId.of("America/Sao_Paulo"));

            when(participacaoDoPetRepository.listarAtividadesdoDia(data)).thenReturn(List.of());

            AtividadesDoDiaResponse response = atividadesDoDiaService.buscarAtividadesDoDia();

            assertNotNull(response);
            assertEquals(data, response.data());
            assertTrue(response.atividadesDoDia().isEmpty());

            verify(participacaoDoPetRepository).listarAtividadesdoDia(data);
        }

        @Test
        @DisplayName("Deve agrupar atividades diferentes separadamente")
        void deveAgruparAtividadesDiferentesSeparadamente() {

            LocalDate data = LocalDate.now(ZoneId.of("America/Sao_Paulo"));

            DBAtividadesResponse atividade1 = criarDBAtividadesResponse(
                    1L, data, "Passeio", "Passeio no parque", "Recreação",
                    LocalTime.of(9, 0), LocalTime.of(10, 0),
                    "PENDENTE", 100L, 10L, UUID.randomUUID(), "Rex", 1
            );

            DBAtividadesResponse atividade2 = criarDBAtividadesResponse(
                    2L, data, "Alimentação", "Hora da ração", "Alimentação",
                    LocalTime.of(12, 0), LocalTime.of(13, 0),
                    "PENDENTE", 101L, 11L, UUID.randomUUID(), "Thor", 1
            );

            when(participacaoDoPetRepository.listarAtividadesdoDia(data)).thenReturn(List.of(atividade1, atividade2));

            AtividadesDoDiaResponse response = atividadesDoDiaService.buscarAtividadesDoDia();

            assertNotNull(response);
            assertEquals(2, response.atividadesDoDia().size());

            assertEquals(1L, response.atividadesDoDia().get(0).idAtividadeDoDia());
            assertEquals("Passeio", response.atividadesDoDia().get(0).nome());

            assertEquals(2L, response.atividadesDoDia().get(1).idAtividadeDoDia());
            assertEquals("Alimentação", response.atividadesDoDia().get(1).nome());

            verify(participacaoDoPetRepository).listarAtividadesdoDia(data);
        }

        @Test
        @DisplayName("Deve atribuir grupo zero quando o grupo do pet for nulo")
        void deveAtribuirGrupoZeroQuandoGrupoForNulo() {

            LocalDate data = LocalDate.now(ZoneId.of("America/Sao_Paulo"));

            DBAtividadesResponse atividade = criarDBAtividadesResponse(
                    1L, data, "Passeio", "Passeio no parque", "Recreação",
                    LocalTime.of(9, 0), LocalTime.of(10, 0),
                    "PENDENTE", 100L, 10L, UUID.randomUUID(), "Rex", null
            );

            when(participacaoDoPetRepository.listarAtividadesdoDia(data))
                    .thenReturn(List.of(atividade));

            AtividadesDoDiaResponse response = atividadesDoDiaService.buscarAtividadesDoDia();

            assertNotNull(response);

            GrupoPetsResponse grupo = response.atividadesDoDia().getFirst().grupos().getFirst();

            assertEquals(0, grupo.grupo());
            assertEquals("Rex", grupo.petsDoGrupo().getFirst().nome());

            verify(participacaoDoPetRepository).listarAtividadesdoDia(data);
        }
    }

    @Nested
    @DisplayName("Testes do método concluirAtividade")
    class ConcluirAtividadeTest {
        @Test
        @DisplayName("Deve concluir a atividade e as participações dos pets com sucesso")
        void deveConcluirAtividadeComSucesso() {
            Long idAtividade = 1L;
            List<Long> idsParticipacoes = List.of(10L, 11L, 12L);
            String situacao = "CONCLUIDA";

            when(atividadeDoDiaRepository.existsById(idAtividade)).thenReturn(true);

            atividadesDoDiaService.concluirAtividade(
                    situacao,
                    idAtividade,
                    idsParticipacoes
            );

            verify(atividadeDoDiaRepository).existsById(idAtividade);
            verify(participacaoDoPetRepository).concluirAtividadeTodosPets(
                    SituacaoAtividade.PARTICIPOU,
                    idsParticipacoes
            );
            verify(atividadeDoDiaRepository).concluirAtividade(
                    situacao,
                    idAtividade
            );
        }

        @Test
        @DisplayName("Deve lançar exceção quando a atividade não for encontrada")
        void deveLancarExcecaoQuandoAtividadeNaoForEncontrada() {
            Long idAtividade = 1L;
            List<Long> idsParticipacoes = List.of(10L, 11L);
            String situacao = "CONCLUIDA";

            when(atividadeDoDiaRepository.existsById(idAtividade)).thenReturn(false);

            ResponseStatusException exception = assertThrows(
                    ResponseStatusException.class,
                    () -> atividadesDoDiaService.concluirAtividade(
                            situacao,
                            idAtividade,
                            idsParticipacoes
                    )
            );

            assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());

            verify(atividadeDoDiaRepository).existsById(idAtividade);
            verify(participacaoDoPetRepository, never()).concluirAtividadeTodosPets(any(), anyList());
            verify(atividadeDoDiaRepository, never()).concluirAtividade(anyString(), anyLong());
        }
    }
}