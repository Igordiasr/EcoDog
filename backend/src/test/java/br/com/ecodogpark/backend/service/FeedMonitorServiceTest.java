
package br.com.ecodogpark.backend.service;

import br.com.ecodogpark.backend.dto.FeedMonitorDTO.*;
import br.com.ecodogpark.backend.dto.UsuarioDTO.UsuarioResponse;
import br.com.ecodogpark.backend.entity.*;
import br.com.ecodogpark.backend.enums.SituacaoAgendamento;
import br.com.ecodogpark.backend.enums.SituacaoMedicacao;
import br.com.ecodogpark.backend.exception.PetNaoEncontradoException;
import br.com.ecodogpark.backend.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class FeedMonitorServiceTest {

    @Mock
    private AgendamentoRepository agendamentoRepository;

    @Mock
    private MedicacaoDoDiaRepository medicacaoDoDiaRepository;

    @Mock
    private ObservacaoDoDiaRepository observacaoDoDiaRepository;

    @Mock
    private ParticipacaoDoPetRepository participacaoDoPetRepository;

    @Mock
    private PetRepository petRepository;

    @Mock
    private UsuarioService usuarioService;

    @InjectMocks
    private FeedMonitorService feedMonitorService;

    private UUID idPet;
    private LocalDate dataAtual;

    @BeforeEach
    void configurar() {
        idPet = UUID.randomUUID();
        dataAtual = LocalDate.now(ZoneId.of("America/Sao_Paulo"));
    }

    // =====================================================
    // BUSCAR PET PARA MONITOR
    // =====================================================

    @Test
    @DisplayName("Deve retornar os dados do pet para o monitor")
    void deveRetornarDadosDoPetParaMonitor() {
        UUID idTutor = UUID.randomUUID();

        PetsEntity pet = criarPet(idPet, idTutor);

        when(petRepository.existsById(idPet)).thenReturn(true);
        when(petRepository.findById(idPet)).thenReturn(Optional.of(pet));

        when(usuarioService.buscarTutorPorId(idTutor))
                .thenReturn(new UsuarioResponse(
                        idTutor,
                        "Maria",
                        "maria@email.com",
                        "11999999999"
                ));

        when(agendamentoRepository
                .findByFkPetIdPetAndFkCalendarioDataAndSituacao(
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(Optional.of(new AgendamentosEntity()));

        PetFeedMonitorResponse resultado =
                feedMonitorService.buscarPetParaMonitor(idPet);

        assertNotNull(resultado);
        assertEquals("Thor", resultado.nome());
        assertEquals("Labrador", resultado.raca());
        assertEquals("Maria", resultado.nomeTutor());
        assertEquals("Pet dócil", resultado.observacao());

        verify(petRepository).existsById(idPet);
        verify(petRepository).findById(idPet);
        verify(usuarioService).buscarTutorPorId(idTutor);
        verify(agendamentoRepository)
                .findByFkPetIdPetAndFkCalendarioDataAndSituacao(
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                );
    }

    @Test
    @DisplayName("Deve lançar exceção quando o pet não existir")
    void deveLancarExcecaoQuandoPetNaoExistir() {
        when(petRepository.existsById(idPet)).thenReturn(false);

        assertThrows(
                PetNaoEncontradoException.class,
                () -> feedMonitorService.buscarPetParaMonitor(idPet)
        );

        verify(petRepository).existsById(idPet);
        verify(petRepository, never()).findById(any());
        verifyNoInteractions(usuarioService, agendamentoRepository);
    }

    @Test
    @DisplayName("Deve lançar erro quando o pet não possuir agendamento confirmado")
    void deveLancarErroQuandoPetNaoPossuirAgendamentoConfirmado() {
        UUID idTutor = UUID.randomUUID();

        PetsEntity pet = criarPet(idPet, idTutor);

        when(petRepository.existsById(idPet)).thenReturn(true);
        when(petRepository.findById(idPet)).thenReturn(Optional.of(pet));

        when(usuarioService.buscarTutorPorId(idTutor))
                .thenReturn(new UsuarioResponse(
                        idTutor,
                        "Maria",
                        "maria@email.com",
                        "11999999999"
                ));

        when(agendamentoRepository
                .findByFkPetIdPetAndFkCalendarioDataAndSituacao(
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> feedMonitorService.buscarPetParaMonitor(idPet)
        );

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
    }

    // =====================================================
    // BUSCAR ATIVIDADES
    // =====================================================

    @Test
    @DisplayName("Deve retornar as atividades do pet")
    void deveRetornarAtividadesDoPet() {
        ParticipacaoDoPetEntity participacao = criarParticipacao(
                1L,
                "Brincadeira",
                "Recreação",
                SituacaoAtividade.PARTICIPOU,
                "Sem observação"
        );

        when(participacaoDoPetRepository
                .buscarAtividadeDoPetAgendadoEConfirmado(
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(List.of(participacao));

        List<AtividadeDoPetResponse> resultado =
                feedMonitorService.buscarAtividades(idPet);

        assertNotNull(resultado);
        assertEquals(1, resultado.size());

        assertEquals(1L, resultado.getFirst().idParticipacaoDoPet());
        assertEquals("Brincadeira", resultado.getFirst().nomeAtividade());
        assertEquals("Recreação", resultado.getFirst().categoriaAtividade());
        assertEquals(
                SituacaoAtividade.PARTICIPOU,
                resultado.getFirst().situacao()
        );
        assertEquals("Sem observação", resultado.getFirst().observacao());

        verify(participacaoDoPetRepository)
                .buscarAtividadeDoPetAgendadoEConfirmado(
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                );
    }

    @Test
    @DisplayName("Deve retornar lista vazia quando o pet não possuir atividades")
    void deveRetornarListaVaziaQuandoNaoExistiremAtividades() {
        when(participacaoDoPetRepository
                .buscarAtividadeDoPetAgendadoEConfirmado(
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(List.of());

        List<AtividadeDoPetResponse> resultado =
                feedMonitorService.buscarAtividades(idPet);

        assertNotNull(resultado);
        assertTrue(resultado.isEmpty());
    }

    // =====================================================
    // BUSCAR MEDICAÇÕES
    // =====================================================

    @Test
    @DisplayName("Deve retornar as medicações do pet")
    void deveRetornarMedicacoesDoPet() {
        MedicacaoDoDiaEntity medicacao = criarMedicacao(
                1L,
                "Antibiótico",
                SituacaoMedicacao.PENDENTE,
                "Aguardando aplicação"
        );

        when(medicacaoDoDiaRepository
                .buscarMedicacaoDoDiaAgendadoEConfirmado(
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(List.of(medicacao));

        List<MedicacaoDoDiaResponse> resultado =
                feedMonitorService.buscarMedicacao(idPet);

        assertNotNull(resultado);
        assertEquals(1, resultado.size());

        assertEquals(1L, resultado.getFirst().idMedicacaoDoDia());
        assertEquals("Antibiótico", resultado.getFirst().nomeMedicacao());
        assertEquals(
                SituacaoMedicacao.PENDENTE,
                resultado.getFirst().status()
        );
        assertEquals(
                "Aguardando aplicação",
                resultado.getFirst().observacao()
        );

        verify(medicacaoDoDiaRepository)
                .buscarMedicacaoDoDiaAgendadoEConfirmado(
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                );
    }

    @Test
    @DisplayName("Deve retornar lista vazia quando não existirem medicações")
    void deveRetornarListaVaziaQuandoNaoExistiremMedicacoes() {
        when(medicacaoDoDiaRepository
                .buscarMedicacaoDoDiaAgendadoEConfirmado(
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(List.of());

        List<MedicacaoDoDiaResponse> resultado =
                feedMonitorService.buscarMedicacao(idPet);

        assertNotNull(resultado);
        assertTrue(resultado.isEmpty());
    }

    // =====================================================
    // CRIAR OBSERVAÇÃO
    // =====================================================

    @Test
    @DisplayName("Deve criar uma observação para o pet")
    void deveCriarObservacaoParaPet() {
        ObservacaoDoDiaRequest request =
                new ObservacaoDoDiaRequest("Pet apresentou comportamento tranquilo.");

        AgendamentosEntity agendamento = new AgendamentosEntity();

        when(agendamentoRepository
                .findByFkPetIdPetAndFkCalendarioDataAndSituacao(
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(Optional.of(agendamento));

        when(observacaoDoDiaRepository.save(any(ObservacaoDoDiaEntity.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        ObservacaoDoDiaResponse resultado =
                feedMonitorService.criarObservacao(idPet, request);

        assertNotNull(resultado);
        assertEquals(
                "Pet apresentou comportamento tranquilo.",
                resultado.observacao()
        );

        verify(agendamentoRepository)
                .findByFkPetIdPetAndFkCalendarioDataAndSituacao(
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                );

        verify(observacaoDoDiaRepository).save(any(ObservacaoDoDiaEntity.class));
    }

    @Test
    @DisplayName("Deve lançar erro quando não existir agendamento confirmado")
    void deveLancarErroAoCriarObservacaoSemAgendamento() {
        ObservacaoDoDiaRequest request =
                new ObservacaoDoDiaRequest("Observação de teste");

        when(agendamentoRepository
                .findByFkPetIdPetAndFkCalendarioDataAndSituacao(
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> feedMonitorService.criarObservacao(idPet, request)
        );

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());

        verify(observacaoDoDiaRepository, never())
                .save(any(ObservacaoDoDiaEntity.class));
    }

    // =====================================================
    // ATUALIZAR ATIVIDADE
    // =====================================================

    @Test
    @DisplayName("Deve atualizar atividade quando o pet participou")
    void deveAtualizarAtividadeQuandoPetParticipou() {
        Long idParticipacao = 1L;

        ParticipacaoDoPetEntity participacao = criarParticipacao(
                idParticipacao,
                "Brincadeira",
                "Recreação",
                SituacaoAtividade.PENDENTE,
                "Aguardando"
        );

        AtividadeDoPetRequest request = new AtividadeDoPetRequest(
                SituacaoAtividade.PARTICIPOU,
                null
        );

        when(participacaoDoPetRepository
                .buscarAtividadeDoPetNoAgendamento(
                        idParticipacao,
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(Optional.of(participacao));

        when(participacaoDoPetRepository.save(participacao))
                .thenReturn(participacao);

        AtividadeDoPetResponse resultado =
                feedMonitorService.atualizarAtividade(
                        idParticipacao,
                        idPet,
                        request
                );

        assertEquals(SituacaoAtividade.PARTICIPOU, resultado.situacao());
        assertEquals("Sem observação", resultado.observacao());

        verify(participacaoDoPetRepository).save(participacao);
    }

    @Test
    @DisplayName("Deve atualizar atividade quando o pet não participou")
    void deveAtualizarAtividadeQuandoPetNaoParticipou() {
        Long idParticipacao = 1L;

        ParticipacaoDoPetEntity participacao = criarParticipacao(
                idParticipacao,
                "Brincadeira",
                "Recreação",
                SituacaoAtividade.PENDENTE,
                "Aguardando"
        );

        AtividadeDoPetRequest request = new AtividadeDoPetRequest(
                SituacaoAtividade.NAO_PARTICIPOU,
                "Pet estava descansando."
        );

        when(participacaoDoPetRepository
                .buscarAtividadeDoPetNoAgendamento(
                        idParticipacao,
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(Optional.of(participacao));

        when(participacaoDoPetRepository.save(participacao))
                .thenReturn(participacao);

        AtividadeDoPetResponse resultado =
                feedMonitorService.atualizarAtividade(
                        idParticipacao,
                        idPet,
                        request
                );

        assertEquals(
                SituacaoAtividade.NAO_PARTICIPOU,
                resultado.situacao()
        );
        assertEquals("Pet estava descansando.", resultado.observacao());
    }

    @Test
    @DisplayName("Não deve atualizar atividade quando a situação for nula")
    void naoDeveAtualizarAtividadeComSituacaoNula() {
        Long idParticipacao = 1L;

        ParticipacaoDoPetEntity participacao = criarParticipacao(
                idParticipacao,
                "Brincadeira",
                "Recreação",
                SituacaoAtividade.PENDENTE,
                "Aguardando"
        );

        AtividadeDoPetRequest request =
                new AtividadeDoPetRequest(null, "Observação");

        when(participacaoDoPetRepository
                .buscarAtividadeDoPetNoAgendamento(
                        idParticipacao,
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(Optional.of(participacao));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> feedMonitorService.atualizarAtividade(
                        idParticipacao,
                        idPet,
                        request
                )
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());

        verify(participacaoDoPetRepository, never()).save(any());
    }

    @Test
    @DisplayName("Não deve atualizar atividade quando a situação for pendente")
    void naoDeveAtualizarAtividadeComSituacaoPendente() {
        Long idParticipacao = 1L;

        ParticipacaoDoPetEntity participacao = criarParticipacao(
                idParticipacao,
                "Brincadeira",
                "Recreação",
                SituacaoAtividade.PENDENTE,
                "Aguardando"
        );

        AtividadeDoPetRequest request =
                new AtividadeDoPetRequest(
                        SituacaoAtividade.PENDENTE,
                        "Observação"
                );

        when(participacaoDoPetRepository
                .buscarAtividadeDoPetNoAgendamento(
                        idParticipacao,
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(Optional.of(participacao));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> feedMonitorService.atualizarAtividade(
                        idParticipacao,
                        idPet,
                        request
                )
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());

        verify(participacaoDoPetRepository, never()).save(any());
    }

    @Test
    @DisplayName("Não deve atualizar atividade sem observação quando o pet não participou")
    void naoDeveAtualizarAtividadeSemObservacao() {
        Long idParticipacao = 1L;

        ParticipacaoDoPetEntity participacao = criarParticipacao(
                idParticipacao,
                "Brincadeira",
                "Recreação",
                SituacaoAtividade.PENDENTE,
                "Aguardando"
        );

        AtividadeDoPetRequest request = new AtividadeDoPetRequest(
                SituacaoAtividade.NAO_PARTICIPOU,
                " "
        );

        when(participacaoDoPetRepository
                .buscarAtividadeDoPetNoAgendamento(
                        idParticipacao,
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(Optional.of(participacao));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> feedMonitorService.atualizarAtividade(
                        idParticipacao,
                        idPet,
                        request
                )
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());

        verify(participacaoDoPetRepository, never()).save(any());
    }

    @Test
    @DisplayName("Deve lançar erro quando a atividade não for encontrada")
    void deveLancarErroQuandoAtividadeNaoForEncontrada() {
        Long idParticipacao = 1L;

        when(participacaoDoPetRepository
                .buscarAtividadeDoPetNoAgendamento(
                        idParticipacao,
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> feedMonitorService.atualizarAtividade(
                        idParticipacao,
                        idPet,
                        new AtividadeDoPetRequest(
                                SituacaoAtividade.PARTICIPOU,
                                null
                        )
                )
        );

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
    }

    // =====================================================
    // ATUALIZAR MEDICAÇÃO
    // =====================================================

    @Test
    @DisplayName("Deve atualizar medicação quando o pet tomou")
    void deveAtualizarMedicacaoQuandoPetTomou() {
        Long idMedicacao = 1L;

        MedicacaoDoDiaEntity medicacao = criarMedicacao(
                idMedicacao,
                "Antibiótico",
                SituacaoMedicacao.PENDENTE,
                "Aguardando"
        );

        MedicacaoDoDiaRequest request = new MedicacaoDoDiaRequest(
                SituacaoMedicacao.TOMOU,
                null
        );

        when(medicacaoDoDiaRepository
                .buscarMedicacaoDoPetNoAgendamento(
                        idMedicacao,
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(Optional.of(medicacao));

        when(medicacaoDoDiaRepository.save(medicacao))
                .thenReturn(medicacao);

        MedicacaoDoDiaResponse resultado =
                feedMonitorService.atualizarMedicacao(
                        idMedicacao,
                        idPet,
                        request
                );

        assertEquals(SituacaoMedicacao.TOMOU, resultado.status());
        assertEquals("Sem observação", resultado.observacao());

        verify(medicacaoDoDiaRepository).save(medicacao);
    }

    @Test
    @DisplayName("Deve atualizar medicação quando o pet não tomou")
    void deveAtualizarMedicacaoQuandoPetNaoTomou() {
        Long idMedicacao = 1L;

        MedicacaoDoDiaEntity medicacao = criarMedicacao(
                idMedicacao,
                "Antibiótico",
                SituacaoMedicacao.PENDENTE,
                "Aguardando"
        );

        MedicacaoDoDiaRequest request = new MedicacaoDoDiaRequest(
                SituacaoMedicacao.NAO_TOMOU,
                "Pet recusou a medicação."
        );

        when(medicacaoDoDiaRepository
                .buscarMedicacaoDoPetNoAgendamento(
                        idMedicacao,
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(Optional.of(medicacao));

        when(medicacaoDoDiaRepository.save(medicacao))
                .thenReturn(medicacao);

        MedicacaoDoDiaResponse resultado =
                feedMonitorService.atualizarMedicacao(
                        idMedicacao,
                        idPet,
                        request
                );

        assertEquals(SituacaoMedicacao.NAO_TOMOU, resultado.status());
        assertEquals(
                "Pet recusou a medicação.",
                resultado.observacao()
        );
    }

    @Test
    @DisplayName("Não deve atualizar medicação quando a situação for nula")
    void naoDeveAtualizarMedicacaoComSituacaoNula() {
        Long idMedicacao = 1L;

        MedicacaoDoDiaEntity medicacao = criarMedicacao(
                idMedicacao,
                "Antibiótico",
                SituacaoMedicacao.PENDENTE,
                "Aguardando"
        );

        MedicacaoDoDiaRequest request =
                new MedicacaoDoDiaRequest(null, "Observação");

        when(medicacaoDoDiaRepository
                .buscarMedicacaoDoPetNoAgendamento(
                        idMedicacao,
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(Optional.of(medicacao));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> feedMonitorService.atualizarMedicacao(
                        idMedicacao,
                        idPet,
                        request
                )
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());

        verify(medicacaoDoDiaRepository, never()).save(any());
    }

    @Test
    @DisplayName("Não deve atualizar medicação quando a situação for pendente")
    void naoDeveAtualizarMedicacaoComSituacaoPendente() {
        Long idMedicacao = 1L;

        MedicacaoDoDiaEntity medicacao = criarMedicacao(
                idMedicacao,
                "Antibiótico",
                SituacaoMedicacao.PENDENTE,
                "Aguardando"
        );

        MedicacaoDoDiaRequest request =
                new MedicacaoDoDiaRequest(
                        SituacaoMedicacao.PENDENTE,
                        "Observação"
                );

        when(medicacaoDoDiaRepository
                .buscarMedicacaoDoPetNoAgendamento(
                        idMedicacao,
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(Optional.of(medicacao));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> feedMonitorService.atualizarMedicacao(
                        idMedicacao,
                        idPet,
                        request
                )
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());

        verify(medicacaoDoDiaRepository, never()).save(any());
    }

    @Test
    @DisplayName("Não deve atualizar medicação sem observação quando o pet não tomou")
    void naoDeveAtualizarMedicacaoSemObservacao() {
        Long idMedicacao = 1L;

        MedicacaoDoDiaEntity medicacao = criarMedicacao(
                idMedicacao,
                "Antibiótico",
                SituacaoMedicacao.PENDENTE,
                "Aguardando"
        );

        MedicacaoDoDiaRequest request = new MedicacaoDoDiaRequest(
                SituacaoMedicacao.NAO_TOMOU,
                " "
        );

        when(medicacaoDoDiaRepository
                .buscarMedicacaoDoPetNoAgendamento(
                        idMedicacao,
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(Optional.of(medicacao));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> feedMonitorService.atualizarMedicacao(
                        idMedicacao,
                        idPet,
                        request
                )
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());

        verify(medicacaoDoDiaRepository, never()).save(any());
    }

    @Test
    @DisplayName("Deve lançar erro quando a medicação não for encontrada")
    void deveLancarErroQuandoMedicacaoNaoForEncontrada() {
        Long idMedicacao = 1L;

        when(medicacaoDoDiaRepository
                .buscarMedicacaoDoPetNoAgendamento(
                        idMedicacao,
                        idPet,
                        dataAtual,
                        SituacaoAgendamento.CONFIRMADO
                )).thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> feedMonitorService.atualizarMedicacao(
                        idMedicacao,
                        idPet,
                        new MedicacaoDoDiaRequest(
                                SituacaoMedicacao.TOMOU,
                                null
                        )
                )
        );

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
    }

    // =====================================================
    // MÉTODOS AUXILIARES
    // =====================================================

    private PetsEntity criarPet(UUID idPet, UUID idTutor) {
        UsuariosEntity tutor = new UsuariosEntity();
        tutor.setIdUsuario(idTutor);

        PetsEntity pet = new PetsEntity();
        pet.setIdPet(idPet);
        pet.setNome("Thor");
        pet.setRaca("Labrador");
        pet.setObservacao("Pet dócil");
        pet.setFkUsuario(tutor);

        return pet;
    }

    private ParticipacaoDoPetEntity criarParticipacao(
            Long id,
            String nomeAtividade,
            String categoria,
            SituacaoAtividade situacao,
            String observacao
    ) {
        AtividadesEntity atividade = new AtividadesEntity();
        atividade.setNome(nomeAtividade);
        atividade.setCategoria(categoria);

        AtividadesDoDiaEntity atividadeDoDia =
                new AtividadesDoDiaEntity();

        atividadeDoDia.setFkAtividade(atividade);

        ParticipacaoDoPetEntity participacao =
                new ParticipacaoDoPetEntity();

        participacao.setIdParticipacaoDoPet(id);
        participacao.setFkAtividadesDoDia(atividadeDoDia);
        participacao.setSituacao(situacao);
        participacao.setObservacao(observacao);

        return participacao;
    }

    private MedicacaoDoDiaEntity criarMedicacao(
            Long id,
            String nome,
            SituacaoMedicacao situacao,
            String observacao
    ) {
        MedicacoesEntity medicacaoEntity = new MedicacoesEntity();
        medicacaoEntity.setNome(nome);

        MedicacoesDoPetEntity medicacaoDoPet =
                new MedicacoesDoPetEntity();

        medicacaoDoPet.setFkMedicacao(medicacaoEntity);

        MedicacaoDoDiaEntity medicacaoDoDia =
                new MedicacaoDoDiaEntity();

        medicacaoDoDia.setIdMedicacaoDoDia(id);
        medicacaoDoDia.setFkMedicacaoDoPet(medicacaoDoPet);
        medicacaoDoDia.setSituacao(situacao);
        medicacaoDoDia.setObservacao(observacao);

        return medicacaoDoDia;
    }
}
