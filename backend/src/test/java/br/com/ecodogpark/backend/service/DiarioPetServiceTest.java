
package br.com.ecodogpark.backend.service;

import br.com.ecodogpark.backend.dto.DiarioPetTutor.DataAgendadaResponse;
import br.com.ecodogpark.backend.dto.DiarioPetTutor.DiarioPetResponse;
import br.com.ecodogpark.backend.entity.*;
import br.com.ecodogpark.backend.enums.SituacaoMedicacao;
import br.com.ecodogpark.backend.exception.CampoInvalidoException;
import br.com.ecodogpark.backend.exception.PetNaoEncontradoException;
import br.com.ecodogpark.backend.repository.*;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DiarioPetServiceTest {

    @Mock
    private MedicacoesDoPetRepository medicacoesDoPetRepository;

    @Mock
    private ObservacaoRepository observacaoRepository;

    @Mock
    private ParticipacaoDoPetRepository participacaoDoPetRepository;

    @Mock
    private AgendamentoRepository agendamentoRepository;

    @Mock
    private PetRepository petRepository;

    @InjectMocks
    private DiarioPetService diarioPetService;

    @Nested
    @DisplayName("Testes do método obterAgendamentosAnteriores")
    class ObterAgendamentosAnterioresTest {

        @Test
        @DisplayName("Deve retornar os agendamentos anteriores do pet")
        void deveRetornarAgendamentosAnteriores() {
            UUID idPet = UUID.randomUUID();

            List<DataAgendadaResponse> datas = List.of(
                    new DataAgendadaResponse(LocalDate.of(2026, 10, 20)),
                    new DataAgendadaResponse(LocalDate.of(2026, 10, 15))
            );

            when(petRepository.existsById(idPet)).thenReturn(true);
            when(agendamentoRepository.buscarDatasDeAgendamentosAnteriores(idPet))
                    .thenReturn(datas);

            List<DataAgendadaResponse> resultado =
                    diarioPetService.obterAgendamentosAnteriores(idPet);

            assertNotNull(resultado);
            assertEquals(2, resultado.size());
            assertEquals(LocalDate.of(2026, 10, 20), resultado.get(0).data());
            assertEquals(LocalDate.of(2026, 10, 15), resultado.get(1).data());

            verify(petRepository).existsById(idPet);
            verify(agendamentoRepository).buscarDatasDeAgendamentosAnteriores(idPet);
        }

        @Test
        @DisplayName("Deve retornar lista vazia quando não houver agendamentos anteriores")
        void deveRetornarListaVaziaQuandoNaoHouverAgendamentos() {
            UUID idPet = UUID.randomUUID();

            when(petRepository.existsById(idPet)).thenReturn(true);
            when(agendamentoRepository.buscarDatasDeAgendamentosAnteriores(idPet))
                    .thenReturn(List.of());

            List<DataAgendadaResponse> resultado =
                    diarioPetService.obterAgendamentosAnteriores(idPet);

            assertNotNull(resultado);
            assertTrue(resultado.isEmpty());

            verify(petRepository).existsById(idPet);
            verify(agendamentoRepository).buscarDatasDeAgendamentosAnteriores(idPet);
        }

        @Test
        @DisplayName("Deve lançar exceção quando o pet não existir")
        void deveLancarExcecaoQuandoPetNaoExistir() {
            UUID idPet = UUID.randomUUID();

            when(petRepository.existsById(idPet)).thenReturn(false);

            assertThrows(
                    PetNaoEncontradoException.class,
                    () -> diarioPetService.obterAgendamentosAnteriores(idPet)
            );

            verify(petRepository).existsById(idPet);
            verify(agendamentoRepository, never())
                    .buscarDatasDeAgendamentosAnteriores(any());
        }
    }

    @Nested
    @DisplayName("Testes do método obterDiarioDoPet")
    class ObterDiarioDoPetTest {

        @Test
        @DisplayName("Deve lançar exceção quando o identificador do pet for nulo")
        void deveLancarExcecaoQuandoIdPetForNulo() {
            assertThrows(
                    CampoInvalidoException.class,
                    () -> diarioPetService.obterDiarioDoPet(null, LocalDate.now())
            );

            verifyNoInteractions(
                    petRepository,
                    agendamentoRepository,
                    participacaoDoPetRepository,
                    medicacoesDoPetRepository,
                    observacaoRepository
            );
        }

        @Test
        @DisplayName("Deve lançar exceção quando a data informada for futura")
        void deveLancarExcecaoQuandoDataForFutura() {
            UUID idPet = UUID.randomUUID();
            LocalDate dataFutura = LocalDate.now().plusDays(1);

            when(petRepository.existsById(idPet)).thenReturn(true);

            assertThrows(
                    CampoInvalidoException.class,
                    () -> diarioPetService.obterDiarioDoPet(idPet, dataFutura)
            );

            verify(petRepository).existsById(idPet);

            verifyNoInteractions(
                    participacaoDoPetRepository,
                    medicacoesDoPetRepository,
                    observacaoRepository,
                    agendamentoRepository
            );
        }
        
        @Test
        @DisplayName("Deve lançar exceção quando o pet não existir")
        void deveLancarExcecaoQuandoPetNaoExistir() {
            UUID idPet = UUID.randomUUID();
            LocalDate data = LocalDate.now();

            when(petRepository.existsById(idPet)).thenReturn(false);

            assertThrows(
                    PetNaoEncontradoException.class,
                    () -> diarioPetService.obterDiarioDoPet(idPet, data)
            );

            verify(petRepository).existsById(idPet);
            verifyNoInteractions(
                    participacaoDoPetRepository,
                    medicacoesDoPetRepository,
                    observacaoRepository
            );
        }

        @Test
        @DisplayName("Deve retornar diário vazio quando não existirem registros")
        void deveRetornarDiarioVazioQuandoNaoExistiremRegistros() {
            UUID idPet = UUID.randomUUID();
            LocalDate data = LocalDate.now();

            when(petRepository.existsById(idPet)).thenReturn(true);

            when(participacaoDoPetRepository.buscarPorPetEData(idPet, data))
                    .thenReturn(List.of());

            when(medicacoesDoPetRepository.buscarPorPetEData(idPet, data))
                    .thenReturn(List.of());

            when(observacaoRepository.buscarPorPetEData(idPet, data))
                    .thenReturn(List.of());

            DiarioPetResponse resultado =
                    diarioPetService.obterDiarioDoPet(idPet, data);

            assertNotNull(resultado);
            assertEquals(idPet, resultado.idPet());
            assertEquals(data, resultado.data());

            assertNotNull(resultado.resumo());
            assertEquals(
                    "Não foram registadas refeições para este dia.",
                    resultado.resumo().statusRefeicao()
            );
            assertEquals(
                    "Não foram registadas atividades para este dia.",
                    resultado.resumo().statusEngajamento()
            );

            assertTrue(resultado.atividades().isEmpty());
            assertTrue(resultado.medicacoes().isEmpty());
            assertEquals("", resultado.observacoes());

            verify(petRepository).existsById(idPet);
            verify(participacaoDoPetRepository).buscarPorPetEData(idPet, data);
            verify(medicacoesDoPetRepository).buscarPorPetEData(idPet, data);
            verify(observacaoRepository).buscarPorPetEData(idPet, data);
        }

        @Test
        @DisplayName("Deve utilizar a data do último agendamento quando a data não for informada")
        void deveUtilizarDataDoUltimoAgendamentoQuandoDataNaoForInformada() {
            UUID idPet = UUID.randomUUID();

            LocalDate dataHoje = LocalDate.now();
            LocalDate dataUltimoAgendamento = dataHoje.minusDays(2);

            when(agendamentoRepository.buscarUltimoAgendamento(idPet, dataHoje))
                    .thenReturn(dataUltimoAgendamento);

            when(petRepository.existsById(idPet)).thenReturn(true);

            when(participacaoDoPetRepository.buscarPorPetEData(idPet, dataUltimoAgendamento))
                    .thenReturn(List.of());

            when(medicacoesDoPetRepository.buscarPorPetEData(idPet, dataUltimoAgendamento))
                    .thenReturn(List.of());

            when(observacaoRepository.buscarPorPetEData(idPet, dataUltimoAgendamento))
                    .thenReturn(List.of());

            DiarioPetResponse resultado =
                    diarioPetService.obterDiarioDoPet(idPet, null);

            assertNotNull(resultado);
            assertEquals(dataUltimoAgendamento, resultado.data());

            verify(agendamentoRepository).buscarUltimoAgendamento(idPet, dataHoje);
            verify(petRepository).existsById(idPet);
        }

        @Test
        @DisplayName("Deve retornar as informações de uma medicação")
        void deveRetornarInformacoesDaMedicacao() {
            UUID idPet = UUID.randomUUID();
            LocalDate data = LocalDate.now();

            MedicacoesEntity medicacao = new MedicacoesEntity();
            medicacao.setNome("Antibiótico");

            MedicacoesDoPetEntity medicacaoDoPet = new MedicacoesDoPetEntity();
            medicacaoDoPet.setFkMedicacao(medicacao);

            MedicacaoDoDiaEntity medicacaoDoDia = new MedicacaoDoDiaEntity();
            medicacaoDoDia.setFkMedicacaoDoPet(medicacaoDoPet);
            medicacaoDoDia.setSituacao(SituacaoMedicacao.TOMOU);

            when(petRepository.existsById(idPet)).thenReturn(true);
            when(participacaoDoPetRepository.buscarPorPetEData(idPet, data))
                    .thenReturn(List.of());
            when(medicacoesDoPetRepository.buscarPorPetEData(idPet, data))
                    .thenReturn(List.of(medicacaoDoDia));
            when(observacaoRepository.buscarPorPetEData(idPet, data))
                    .thenReturn(List.of());

            DiarioPetResponse resultado =
                    diarioPetService.obterDiarioDoPet(idPet, data);

            assertEquals(1, resultado.medicacoes().size());
            assertEquals("Antibiótico", resultado.medicacoes().getFirst().nome());
            assertEquals(
                    SituacaoMedicacao.TOMOU,
                    resultado.medicacoes().getFirst().status()
            );
        }

        @Test
        @DisplayName("Deve retornar nome vazio quando a medicação vinculada for nula")
        void deveRetornarNomeVazioQuandoMedicacaoVinculadaForNula() {
            UUID idPet = UUID.randomUUID();
            LocalDate data = LocalDate.now();

            MedicacaoDoDiaEntity medicacaoDoDia = new MedicacaoDoDiaEntity();
            medicacaoDoDia.setFkMedicacaoDoPet(null);
            medicacaoDoDia.setSituacao(SituacaoMedicacao.PENDENTE);

            when(petRepository.existsById(idPet)).thenReturn(true);
            when(participacaoDoPetRepository.buscarPorPetEData(idPet, data))
                    .thenReturn(List.of());
            when(medicacoesDoPetRepository.buscarPorPetEData(idPet, data))
                    .thenReturn(List.of(medicacaoDoDia));
            when(observacaoRepository.buscarPorPetEData(idPet, data))
                    .thenReturn(List.of());

            DiarioPetResponse resultado =
                    diarioPetService.obterDiarioDoPet(idPet, data);

            assertEquals("", resultado.medicacoes().getFirst().nome());
        }

        @Test
        @DisplayName("Deve concatenar observações ignorando valores nulos e vazios")
        void deveConcatenarObservacoesIgnorandoValoresNulosEVazios() {
            UUID idPet = UUID.randomUUID();
            LocalDate data = LocalDate.now();

            ObservacaoDoDiaEntity observacao1 = new ObservacaoDoDiaEntity();
            observacao1.setDescricao("Pet brincou bastante.");

            ObservacaoDoDiaEntity observacao2 = new ObservacaoDoDiaEntity();
            observacao2.setDescricao(null);

            ObservacaoDoDiaEntity observacao3 = new ObservacaoDoDiaEntity();
            observacao3.setDescricao(" ");

            ObservacaoDoDiaEntity observacao4 = new ObservacaoDoDiaEntity();
            observacao4.setDescricao("Pet se alimentou bem.");

            when(petRepository.existsById(idPet)).thenReturn(true);
            when(participacaoDoPetRepository.buscarPorPetEData(idPet, data))
                    .thenReturn(List.of());
            when(medicacoesDoPetRepository.buscarPorPetEData(idPet, data))
                    .thenReturn(List.of());
            when(observacaoRepository.buscarPorPetEData(idPet, data))
                    .thenReturn(List.of(
                            observacao1,
                            observacao2,
                            observacao3,
                            observacao4
                    ));

            DiarioPetResponse resultado =
                    diarioPetService.obterDiarioDoPet(idPet, data);

            assertEquals(
                    "Pet brincou bastante.\nPet se alimentou bem.",
                    resultado.observacoes()
            );
        }

        @Test
        @DisplayName("Deve montar resumo quando todas as refeições forem concluídas")
        void deveMontarResumoQuandoTodasRefeicoesForemConcluidas() {
            UUID idPet = UUID.randomUUID();
            LocalDate data = LocalDate.now();

            ParticipacaoDoPetEntity participacao = criarParticipacao(
                    "REFEICAO",
                    SituacaoAtividade.PARTICIPOU
            );

            when(petRepository.existsById(idPet)).thenReturn(true);
            when(participacaoDoPetRepository.buscarPorPetEData(idPet, data))
                    .thenReturn(List.of(participacao));
            when(medicacoesDoPetRepository.buscarPorPetEData(idPet, data))
                    .thenReturn(List.of());
            when(observacaoRepository.buscarPorPetEData(idPet, data))
                    .thenReturn(List.of());

            DiarioPetResponse resultado =
                    diarioPetService.obterDiarioDoPet(idPet, data);

            assertEquals(
                    "Todas as refeições do dia foram concluídas.",
                    resultado.resumo().statusRefeicao()
            );

            assertEquals(
                    "O pet participou em todas as atividades do dia.",
                    resultado.resumo().statusEngajamento()
            );

            assertEquals(1, resultado.atividades().size());
            assertEquals("Alimentação", resultado.atividades().getFirst().nome());
        }

        @Test
        @DisplayName("Deve montar resumo quando nenhuma refeição for concluída")
        void deveMontarResumoQuandoNenhumaRefeicaoForConcluida() {
            UUID idPet = UUID.randomUUID();
            LocalDate data = LocalDate.now();

            ParticipacaoDoPetEntity participacao = criarParticipacao(
                    "REFEICAO",
                    SituacaoAtividade.PENDENTE
            );

            when(petRepository.existsById(idPet)).thenReturn(true);
            when(participacaoDoPetRepository.buscarPorPetEData(idPet, data))
                    .thenReturn(List.of(participacao));
            when(medicacoesDoPetRepository.buscarPorPetEData(idPet, data))
                    .thenReturn(List.of());
            when(observacaoRepository.buscarPorPetEData(idPet, data))
                    .thenReturn(List.of());

            DiarioPetResponse resultado =
                    diarioPetService.obterDiarioDoPet(idPet, data);

            assertEquals(
                    "Nenhuma refeição do dia foi concluída.",
                    resultado.resumo().statusRefeicao()
            );

            assertEquals(
                    "O pet não participou nas atividades do dia.",
                    resultado.resumo().statusEngajamento()
            );
        }
    }

    private ParticipacaoDoPetEntity criarParticipacao(
            String categoria,
            SituacaoAtividade situacao
    ) {
        AtividadesEntity atividade = new AtividadesEntity();
        atividade.setNome("Alimentação");
        atividade.setDescricao("Horário da alimentação");
        atividade.setCategoria(categoria);

        AtividadesDoDiaEntity atividadeDoDia = new AtividadesDoDiaEntity();
        atividadeDoDia.setFkAtividade(atividade);
        atividadeDoDia.setHoraInicio(LocalTime.of(12, 0));
        atividadeDoDia.setHoraFim(LocalTime.of(12, 30));
        atividadeDoDia.setSituacao("CONCLUIDA");

        ParticipacaoDoPetEntity participacao = new ParticipacaoDoPetEntity();
        participacao.setFkAtividadesDoDia(atividadeDoDia);
        participacao.setSituacao(situacao);
        participacao.setObservacao("Registro de teste");

        return participacao;
    }
}
