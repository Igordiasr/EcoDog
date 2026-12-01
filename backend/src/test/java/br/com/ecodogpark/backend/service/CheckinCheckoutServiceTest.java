package br.com.ecodogpark.backend.service;

import br.com.ecodogpark.backend.dto.CheckinCheckoutDTO.CheckinCheckoutRequest;
import br.com.ecodogpark.backend.dto.CheckinCheckoutDTO.CheckinCheckoutResponse;
import br.com.ecodogpark.backend.entity.AgendamentosEntity;
import br.com.ecodogpark.backend.enums.SituacaoAgendamento;
import br.com.ecodogpark.backend.repository.AgendamentoRepository;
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
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CheckinCheckoutServiceTest {
    @Mock
    AgendamentoRepository agendamentoRepository;

    @InjectMocks
    CheckinCheckoutService checkinCheckoutService;

    private CheckinCheckoutResponse criarCheckinCheckoutResponse() {
        return new CheckinCheckoutResponse(
                1L,
                UUID.randomUUID(),
                "Thor",
                LocalDateTime.of(2026, 11, 29, 8, 0),
                null,
                SituacaoAgendamento.CONFIRMADO,
                "Maria Silva",
                null,
                "Coleira e brinquedo",
                "Premier",
                "500g",
                null
        );
    }

    private AgendamentosEntity criarAgendamento() {
        return new AgendamentosEntity();
    }

    @Nested
    @DisplayName("Testes do método listarPorData")
    class ListarPorDataTest {

        @Test
        @DisplayName("Deve retornar os check-ins e check-outs da data informada")
        void deveRetornarCheckinsECheckoutsDaDataInformada() {

            LocalDate data = LocalDate.of(2026, 11, 29);

            List<CheckinCheckoutResponse> registros = List.of(
                    criarCheckinCheckoutResponse(),
                    criarCheckinCheckoutResponse()
            );

            when(agendamentoRepository.listarPorData(data))
                    .thenReturn(registros);

            List<CheckinCheckoutResponse> response =
                    checkinCheckoutService.listarPorData(data);

            assertNotNull(response);
            assertEquals(2, response.size());

            CheckinCheckoutResponse primeiro = response.getFirst();

            assertEquals(1L, primeiro.idAgendamento());
            assertEquals("Thor", primeiro.nomePet());
            assertEquals(SituacaoAgendamento.CONFIRMADO, primeiro.situacao());
            assertEquals("Maria Silva", primeiro.tutorCheckin());
            assertEquals("Premier", primeiro.racaoMarca());

            verify(agendamentoRepository).listarPorData(data);
        }

        @Test
        @DisplayName("Deve retornar uma lista vazia quando não houver registros na data")
        void deveRetornarListaVaziaQuandoNaoHouverRegistros() {

            LocalDate data = LocalDate.of(2026, 11, 29);

            when(agendamentoRepository.listarPorData(data)).thenReturn(List.of());

            List<CheckinCheckoutResponse> response = checkinCheckoutService.listarPorData(data);

            assertNotNull(response);
            assertTrue(response.isEmpty());

            verify(agendamentoRepository).listarPorData(data);
        }
    }

    @Nested
    @DisplayName("Testes do método realizarCheckin")
    class RealizarCheckinTest {

        @Test
        @DisplayName("Deve realizar check-in quando o agendamento estiver válido")
        void deveRealizarCheckinQuandoAgendamentoEstiverValido() {

            Long id = 1L;

            CheckinCheckoutRequest requisicao =
                    new CheckinCheckoutRequest("Responsável pelo check-in");

            AgendamentosEntity agendamento = criarAgendamento();

            agendamento.setSituacao(SituacaoAgendamento.AGENDADO);
            agendamento.setDataSaida(null);

            when(agendamentoRepository.buscarPorIdParaAtualizacao(id))
                    .thenReturn(Optional.of(agendamento));

            checkinCheckoutService.realizarCheckin(id, requisicao);

            assertNotNull(agendamento.getDataEntrada());
            assertEquals("Responsável pelo check-in", agendamento.getTutorCheckin());
            assertEquals(SituacaoAgendamento.CONFIRMADO, agendamento.getSituacao());

            verify(agendamentoRepository).buscarPorIdParaAtualizacao(id);
            verify(agendamentoRepository).save(agendamento);
        }

        @Test
        @DisplayName("Deve lançar exceção quando o check-in já tiver sido realizado")
        void deveLancarExcecaoQuandoCheckinJaTiverSidoRealizado() {

            Long id = 1L;

            CheckinCheckoutRequest requisicao =
                    new CheckinCheckoutRequest("Responsável");

            AgendamentosEntity agendamento = criarAgendamento();

            agendamento.setSituacao(SituacaoAgendamento.CONFIRMADO);
            agendamento.setDataSaida(null);

            when(agendamentoRepository.buscarPorIdParaAtualizacao(id))
                    .thenReturn(Optional.of(agendamento));

            ResponseStatusException exception = assertThrows(
                    ResponseStatusException.class,
                    () -> checkinCheckoutService.realizarCheckin(id, requisicao)
            );

            assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());

            verify(agendamentoRepository).buscarPorIdParaAtualizacao(id);
            verify(agendamentoRepository, never()).save(any(AgendamentosEntity.class));
        }

        @Test
        @DisplayName("Deve lançar exceção quando o agendamento já possuir check-out")
        void deveLancarExcecaoQuandoAgendamentoJaPossuirCheckout() {

            Long id = 1L;

            CheckinCheckoutRequest requisicao =
                    new CheckinCheckoutRequest("Responsável");

            AgendamentosEntity agendamento = criarAgendamento();

            agendamento.setSituacao(SituacaoAgendamento.AGENDADO);
            agendamento.setDataSaida(LocalDateTime.now());

            when(agendamentoRepository.buscarPorIdParaAtualizacao(id))
                    .thenReturn(Optional.of(agendamento));

            ResponseStatusException exception = assertThrows(
                    ResponseStatusException.class,
                    () -> checkinCheckoutService.realizarCheckin(id, requisicao)
            );

            assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());

            verify(agendamentoRepository).buscarPorIdParaAtualizacao(id);
            verify(agendamentoRepository, never()).save(any(AgendamentosEntity.class));
        }

        @Test
        @DisplayName("Deve lançar exceção quando o agendamento não for encontrado")
        void deveLancarExcecaoQuandoAgendamentoNaoForEncontrado() {
            Long id = 1L;

            CheckinCheckoutRequest requisicao = new CheckinCheckoutRequest("Responsável");

            when(agendamentoRepository.buscarPorIdParaAtualizacao(id)).thenReturn(Optional.empty());

            ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                    () -> checkinCheckoutService.realizarCheckin(id, requisicao));

            assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());

            verify(agendamentoRepository).buscarPorIdParaAtualizacao(id);
            verify(agendamentoRepository, never()).save(any(AgendamentosEntity.class));
        }
    }

    @Nested
    @DisplayName("Testes do método realizarCheckout")
    class RealizarCheckoutTest {

        @Test
        @DisplayName("Deve realizar check-out quando o check-in já tiver sido realizado")
        void deveRealizarCheckoutQuandoCheckinJaTiverSidoRealizado() {
            Long id = 1L;

            CheckinCheckoutRequest requisicao = new CheckinCheckoutRequest("Responsável pelo check-out");

            AgendamentosEntity agendamento = criarAgendamento();

            agendamento.setDataEntrada(LocalDateTime.now().minusHours(5));
            agendamento.setDataSaida(null);
            agendamento.setSituacao(SituacaoAgendamento.CONFIRMADO);

            when(agendamentoRepository.buscarPorIdParaAtualizacao(id)).thenReturn(Optional.of(agendamento));

            checkinCheckoutService.realizarCheckout(id, requisicao);

            assertNotNull(agendamento.getDataSaida());
            assertEquals("Responsável pelo check-out", agendamento.getTutorCheckout());
            assertEquals(SituacaoAgendamento.RETIRADO, agendamento.getSituacao());

            verify(agendamentoRepository).buscarPorIdParaAtualizacao(id);
            verify(agendamentoRepository).save(agendamento);
        }

        @Test
        @DisplayName("Deve lançar exceção quando não houver check-in realizado")
        void deveLancarExcecaoQuandoNaoHouverCheckin() {
            Long id = 1L;

            CheckinCheckoutRequest requisicao = new CheckinCheckoutRequest("Responsável");

            AgendamentosEntity agendamento = criarAgendamento();

            agendamento.setDataEntrada(null);
            agendamento.setDataSaida(null);

            when(agendamentoRepository.buscarPorIdParaAtualizacao(id)).thenReturn(Optional.of(agendamento));

            ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                    () -> checkinCheckoutService.realizarCheckout(id, requisicao));

            assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());

            verify(agendamentoRepository).buscarPorIdParaAtualizacao(id);
            verify(agendamentoRepository, never()).save(any(AgendamentosEntity.class));
        }

        @Test
        @DisplayName("Deve lançar exceção quando o check-out já tiver sido realizado")
        void deveLancarExcecaoQuandoCheckoutJaTiverSidoRealizado() {
            Long id = 1L;

            CheckinCheckoutRequest requisicao = new CheckinCheckoutRequest("Responsável");

            AgendamentosEntity agendamento = criarAgendamento();

            agendamento.setDataEntrada(LocalDateTime.now().minusHours(5));
            agendamento.setDataSaida(LocalDateTime.now());
            agendamento.setSituacao(SituacaoAgendamento.RETIRADO);

            when(agendamentoRepository.buscarPorIdParaAtualizacao(id)).thenReturn(Optional.of(agendamento));

            ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                    () -> checkinCheckoutService.realizarCheckout(id, requisicao));

            assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());

            verify(agendamentoRepository).buscarPorIdParaAtualizacao(id);
            verify(agendamentoRepository, never()).save(any(AgendamentosEntity.class));
        }

        @Test
        @DisplayName("Deve lançar exceção quando o agendamento não for encontrado")
        void deveLancarExcecaoQuandoAgendamentoNaoForEncontrado() {
            Long id = 1L;

            CheckinCheckoutRequest requisicao = new CheckinCheckoutRequest("Responsável");

            when(agendamentoRepository.buscarPorIdParaAtualizacao(id)).thenReturn(Optional.empty());

            ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                    () -> checkinCheckoutService.realizarCheckout(id, requisicao));

            assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());

            verify(agendamentoRepository).buscarPorIdParaAtualizacao(id);
            verify(agendamentoRepository, never()).save(any(AgendamentosEntity.class));
        }
    }
}