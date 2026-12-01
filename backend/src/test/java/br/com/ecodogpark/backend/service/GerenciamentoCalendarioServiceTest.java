
package br.com.ecodogpark.backend.service;

import br.com.ecodogpark.backend.dto.GestaoCalendarioDTO.AdicionarAtividadeCalendarioRequest;
import br.com.ecodogpark.backend.dto.GestaoCalendarioDTO.AtividadeCalendarioResponse;
import br.com.ecodogpark.backend.dto.GestaoCalendarioDTO.CalendarioDiaResponse;
import br.com.ecodogpark.backend.dto.GestaoCalendarioDTO.VagasCalendarioRequest;
import br.com.ecodogpark.backend.entity.*;
import br.com.ecodogpark.backend.repository.*;
import br.com.ecodogpark.backend.service.GerenciamentoCalendarioService;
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
import java.time.LocalTime;
import java.time.YearMonth;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class GerenciamentoCalendarioServiceTest {

    @Mock
    private CalendarioGerenciamentoRepository calendarioRepositorio;

    @Mock
    private AtividadesGerenciamentoRepository atividadesRepositorio;

    @Mock
    private AtividadeDoDiaRepository atividadesDoDiaRepositorio;

    @Mock
    private AgendamentoRepository agendamentosRepositorio;

    @Mock
    private ParticipacaoDoPetRepository participacaoRepositorio;

    @InjectMocks
    private GerenciamentoCalendarioService servico;

    private LocalDate data;

    @BeforeEach
    void configurar() {
        data = LocalDate.of(2026, 11, 20);
    }

    @Test
    @DisplayName("Deve listar os dias configurados do mês em ordem")
    void deveListarDiasConfigurados() {
        CalendarioEntity primeiro = calendario(1L, data);
        CalendarioEntity segundo = calendario(2L, data.plusDays(2));
        YearMonth mes = YearMonth.of(2026, 11);

        when(calendarioRepositorio.findByDataBetweenOrderByDataAsc(
                mes.atDay(1), mes.atEndOfMonth()))
                .thenReturn(List.of(primeiro, segundo));

        List<LocalDate> resultado = servico.listarDiasConfigurados(mes);

        assertEquals(List.of(data, data.plusDays(2)), resultado);

        verify(calendarioRepositorio).findByDataBetweenOrderByDataAsc(
                mes.atDay(1), mes.atEndOfMonth());
    }

    @Test
    @DisplayName("Deve retornar lista vazia quando o mês não possuir dias configurados")
    void deveRetornarListaVaziaQuandoMesNaoPossuirDiasConfigurados() {
        YearMonth mes = YearMonth.of(2026, 11);

        when(calendarioRepositorio.findByDataBetweenOrderByDataAsc(
                mes.atDay(1), mes.atEndOfMonth()))
                .thenReturn(List.of());

        assertTrue(servico.listarDiasConfigurados(mes).isEmpty());
    }

    @Test
    @DisplayName("Deve consultar um dia configurado com vagas e atividades")
    void deveBuscarDiaConfigurado() {
        CalendarioEntity calendario = calendario(10L, data);

        AtividadesDoDiaEntity atividadeDoDia = atividadeDoDia(
                20L,
                "Natação",
                "Recreação",
                LocalTime.of(9, 0),
                LocalTime.of(10, 0)
        );

        atividadeDoDia.setFkCalendario(calendario);

        when(calendarioRepositorio.findByData(data))
                .thenReturn(Optional.of(calendario));

        when(atividadesDoDiaRepositorio
                .findByFkCalendarioIdCalendarioOrderByHoraInicioAsc(10L))
                .thenReturn(List.of(atividadeDoDia));

        when(agendamentosRepositorio.listarAgendamentosDoDia(data))
                .thenReturn(List.of());

        CalendarioDiaResponse resultado = servico.buscarDia(data);

        assertEquals(10L, resultado.idCalendario());
        assertEquals(data, resultado.data());
        assertEquals(8, resultado.vagasCreche());
        assertEquals(3, resultado.vagasHotel());
        assertEquals(1, resultado.atividades().size());
        assertEquals("Natação", resultado.atividades().getFirst().nome());
        assertTrue(resultado.alunosAgendados().isEmpty());
    }

    @Test
    @DisplayName("Deve retornar dados vazios quando o dia ainda não estiver configurado")
    void deveBuscarDiaNaoConfigurado() {
        when(calendarioRepositorio.findByData(data))
                .thenReturn(Optional.empty());

        when(agendamentosRepositorio.listarAgendamentosDoDia(data))
                .thenReturn(List.of());

        CalendarioDiaResponse resultado = servico.buscarDia(data);

        assertNull(resultado.idCalendario());
        assertEquals(data, resultado.data());
        assertEquals(0, resultado.vagasCreche());
        assertEquals(0, resultado.vagasHotel());
        assertTrue(resultado.atividades().isEmpty());
        assertTrue(resultado.alunosAgendados().isEmpty());

        verify(atividadesDoDiaRepositorio, never())
                .findByFkCalendarioIdCalendarioOrderByHoraInicioAsc(anyLong());
    }

    @Test
    @DisplayName("Deve atualizar vagas de calendário existente")
    void deveAtualizarVagasDeCalendarioExistente() {
        CalendarioEntity calendario = calendario(10L, data);
        VagasCalendarioRequest request = new VagasCalendarioRequest(12, 4);

        when(calendarioRepositorio.findByData(data))
                .thenReturn(Optional.of(calendario));

        when(atividadesDoDiaRepositorio
                .findByFkCalendarioIdCalendarioOrderByHoraInicioAsc(10L))
                .thenReturn(List.of());

        when(agendamentosRepositorio.listarAgendamentosDoDia(data))
                .thenReturn(List.of());

        CalendarioDiaResponse resultado = servico.atualizarVagas(data, request);

        assertEquals(12, calendario.getVagasCreche());
        assertEquals(4, calendario.getVagasHotel());
        assertEquals(12, resultado.vagasCreche());
        assertEquals(4, resultado.vagasHotel());

        verify(calendarioRepositorio).save(calendario);
    }



    @Test
    @DisplayName("Deve criar calendário ao atualizar vagas de uma data ainda não cadastrada")
    void deveCriarCalendarioAoAtualizarVagas() {
        VagasCalendarioRequest request = new VagasCalendarioRequest(5, 2);

        AtomicReference<CalendarioEntity> calendarioSalvo = new AtomicReference<>();

        when(calendarioRepositorio.findByData(data))
                .thenAnswer(invocation ->
                        Optional.ofNullable(calendarioSalvo.get()));

        when(calendarioRepositorio.save(any(CalendarioEntity.class)))
                .thenAnswer(invocation -> {
                    CalendarioEntity salvo = invocation.getArgument(0);
                    salvo.setIdCalendario(30L);
                    calendarioSalvo.set(salvo);
                    return salvo;
                });

        when(atividadesDoDiaRepositorio
                .findByFkCalendarioIdCalendarioOrderByHoraInicioAsc(30L))
                .thenReturn(List.of());

        when(agendamentosRepositorio.listarAgendamentosDoDia(data))
                .thenReturn(List.of());

        CalendarioDiaResponse resultado = servico.atualizarVagas(data, request);

        assertNotNull(resultado.idCalendario());
        assertEquals(data, resultado.data());
        assertEquals(5, resultado.vagasCreche());
        assertEquals(2, resultado.vagasHotel());

        verify(calendarioRepositorio, times(2))
                .save(any(CalendarioEntity.class));
    }



    @Test
    @DisplayName("Deve adicionar atividade em um dia configurado")
    void deveAdicionarAtividade() {
        CalendarioEntity calendario = calendario(10L, data);
        AtividadesEntity atividade = atividadeCatalogo(1, "Natação", "Recreação");

        AdicionarAtividadeCalendarioRequest request =
                new AdicionarAtividadeCalendarioRequest(
                        1,
                        LocalTime.of(9, 0),
                        LocalTime.of(10, 0)
                );

        when(calendarioRepositorio.findByData(data))
                .thenReturn(Optional.of(calendario));

        when(atividadesRepositorio.findById(1))
                .thenReturn(Optional.of(atividade));

        when(atividadesDoDiaRepositorio
                .findByFkCalendarioIdCalendarioOrderByHoraInicioAsc(10L))
                .thenReturn(List.of());

        when(atividadesDoDiaRepositorio.save(any(AtividadesDoDiaEntity.class)))
                .thenAnswer(invocation -> {
                    AtividadesDoDiaEntity salvo = invocation.getArgument(0);
                    salvo.setIdAtividadeDoDia(50L);
                    return salvo;
                });

        AtividadeCalendarioResponse resultado =
                servico.adicionarAtividade(data, request);

        assertEquals(50L, resultado.idAtividadeDoDia());
        assertEquals(1, resultado.idAtividade());
        assertEquals("Natação", resultado.nome());
        assertEquals(LocalTime.of(9, 0), resultado.horaInicio());
        assertEquals(LocalTime.of(10, 0), resultado.horaFim());
        assertEquals("PENDENTE", resultado.situacao());

        verify(atividadesDoDiaRepositorio).save(any(AtividadesDoDiaEntity.class));
    }

    @Test
    @DisplayName("Deve criar calendário ao adicionar atividade em uma data não configurada")
    void deveCriarCalendarioAoAdicionarAtividade() {
        AtividadesEntity atividade = atividadeCatalogo(1, "Natação", "Recreação");

        AdicionarAtividadeCalendarioRequest request =
                new AdicionarAtividadeCalendarioRequest(
                        1,
                        LocalTime.of(9, 0),
                        LocalTime.of(10, 0)
                );

        when(calendarioRepositorio.findByData(data))
                .thenReturn(Optional.empty());

        when(calendarioRepositorio.save(any(CalendarioEntity.class)))
                .thenAnswer(invocation -> {
                    CalendarioEntity salvo = invocation.getArgument(0);
                    salvo.setIdCalendario(30L);
                    return salvo;
                });

        when(atividadesRepositorio.findById(1))
                .thenReturn(Optional.of(atividade));

        when(atividadesDoDiaRepositorio
                .findByFkCalendarioIdCalendarioOrderByHoraInicioAsc(30L))
                .thenReturn(List.of());

        when(atividadesDoDiaRepositorio.save(any(AtividadesDoDiaEntity.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        AtividadeCalendarioResponse resultado =
                servico.adicionarAtividade(data, request);

        assertEquals("Natação", resultado.nome());

        verify(calendarioRepositorio).save(any(CalendarioEntity.class));
    }

    @Test
    @DisplayName("Não deve adicionar atividade quando o horário final for igual ao inicial")
    void naoDeveAdicionarAtividadeComHorarioIgual() {
        AdicionarAtividadeCalendarioRequest request =
                new AdicionarAtividadeCalendarioRequest(
                        1,
                        LocalTime.of(9, 0),
                        LocalTime.of(9, 0)
                );

        ResponseStatusException erro = assertThrows(
                ResponseStatusException.class,
                () -> servico.adicionarAtividade(data, request)
        );

        assertEquals(HttpStatus.BAD_REQUEST, erro.getStatusCode());

        verifyNoInteractions(
                calendarioRepositorio,
                atividadesRepositorio,
                atividadesDoDiaRepositorio
        );
    }

    @Test
    @DisplayName("Não deve adicionar atividade quando o horário final for anterior ao inicial")
    void naoDeveAdicionarAtividadeComHorarioFinalAnterior() {
        AdicionarAtividadeCalendarioRequest request =
                new AdicionarAtividadeCalendarioRequest(
                        1,
                        LocalTime.of(10, 0),
                        LocalTime.of(9, 0)
                );

        ResponseStatusException erro = assertThrows(
                ResponseStatusException.class,
                () -> servico.adicionarAtividade(data, request)
        );

        assertEquals(HttpStatus.BAD_REQUEST, erro.getStatusCode());

        verifyNoInteractions(
                calendarioRepositorio,
                atividadesRepositorio,
                atividadesDoDiaRepositorio
        );
    }

    @Test
    @DisplayName("Deve retornar não encontrado quando a atividade do catálogo não existir")
    void deveRetornarNotFoundQuandoAtividadeNaoExistir() {
        CalendarioEntity calendario = calendario(10L, data);

        AdicionarAtividadeCalendarioRequest request =
                new AdicionarAtividadeCalendarioRequest(
                        99,
                        LocalTime.of(9, 0),
                        LocalTime.of(10, 0)
                );

        when(calendarioRepositorio.findByData(data))
                .thenReturn(Optional.of(calendario));

        when(atividadesRepositorio.findById(99))
                .thenReturn(Optional.empty());

        ResponseStatusException erro = assertThrows(
                ResponseStatusException.class,
                () -> servico.adicionarAtividade(data, request)
        );

        assertEquals(HttpStatus.NOT_FOUND, erro.getStatusCode());

        verify(atividadesDoDiaRepositorio, never()).save(any());
    }

    @Test
    @DisplayName("Não deve adicionar atividade com conflito de horário")
    void naoDeveAdicionarAtividadeComConflitoDeHorario() {
        CalendarioEntity calendario = calendario(10L, data);
        AtividadesEntity atividade = atividadeCatalogo(2, "Passeio", "Externa");

        AtividadesDoDiaEntity existente = atividadeDoDia(
                20L,
                "Natação",
                "Recreação",
                LocalTime.of(9, 0),
                LocalTime.of(10, 0)
        );

        AdicionarAtividadeCalendarioRequest request =
                new AdicionarAtividadeCalendarioRequest(
                        2,
                        LocalTime.of(9, 30),
                        LocalTime.of(10, 30)
                );

        when(calendarioRepositorio.findByData(data))
                .thenReturn(Optional.of(calendario));

        when(atividadesRepositorio.findById(2))
                .thenReturn(Optional.of(atividade));

        when(atividadesDoDiaRepositorio
                .findByFkCalendarioIdCalendarioOrderByHoraInicioAsc(10L))
                .thenReturn(List.of(existente));

        ResponseStatusException erro = assertThrows(
                ResponseStatusException.class,
                () -> servico.adicionarAtividade(data, request)
        );

        assertEquals(HttpStatus.CONFLICT, erro.getStatusCode());

        verify(atividadesDoDiaRepositorio, never()).save(any());
    }

    @Test
    @DisplayName("Deve permitir atividades em horários consecutivos sem sobreposição")
    void devePermitirAtividadesEmHorariosConsecutivos() {
        CalendarioEntity calendario = calendario(10L, data);
        AtividadesEntity atividade = atividadeCatalogo(2, "Passeio", "Externa");

        AtividadesDoDiaEntity existente = atividadeDoDia(
                20L,
                "Natação",
                "Recreação",
                LocalTime.of(9, 0),
                LocalTime.of(10, 0)
        );

        AdicionarAtividadeCalendarioRequest request =
                new AdicionarAtividadeCalendarioRequest(
                        2,
                        LocalTime.of(10, 0),
                        LocalTime.of(11, 0)
                );

        when(calendarioRepositorio.findByData(data))
                .thenReturn(Optional.of(calendario));

        when(atividadesRepositorio.findById(2))
                .thenReturn(Optional.of(atividade));

        when(atividadesDoDiaRepositorio
                .findByFkCalendarioIdCalendarioOrderByHoraInicioAsc(10L))
                .thenReturn(List.of(existente));

        when(atividadesDoDiaRepositorio.save(any(AtividadesDoDiaEntity.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        AtividadeCalendarioResponse resultado =
                servico.adicionarAtividade(data, request);

        assertEquals("Passeio", resultado.nome());

        verify(atividadesDoDiaRepositorio).save(any(AtividadesDoDiaEntity.class));
    }

    @Test
    @DisplayName("Deve remover atividade programada sem pets vinculados")
    void deveRemoverAtividadeSemPetsVinculados() {
        when(atividadesDoDiaRepositorio.existsById(20L))
                .thenReturn(true);

        when(participacaoRepositorio
                .existsByFkAtividadesDoDiaIdAtividadeDoDia(20L))
                .thenReturn(false);

        assertDoesNotThrow(() -> servico.removerAtividade(20L));

        verify(atividadesDoDiaRepositorio).deleteById(20L);
    }

    @Test
    @DisplayName("Deve retornar não encontrado ao remover atividade inexistente")
    void deveRetornarNotFoundAoRemoverAtividadeInexistente() {
        when(atividadesDoDiaRepositorio.existsById(20L))
                .thenReturn(false);

        ResponseStatusException erro = assertThrows(
                ResponseStatusException.class,
                () -> servico.removerAtividade(20L)
        );

        assertEquals(HttpStatus.NOT_FOUND, erro.getStatusCode());

        verify(participacaoRepositorio, never())
                .existsByFkAtividadesDoDiaIdAtividadeDoDia(anyLong());

        verify(atividadesDoDiaRepositorio, never()).deleteById(anyLong());
    }

    @Test
    @DisplayName("Não deve remover atividade que possua pets vinculados")
    void naoDeveRemoverAtividadeComPetsVinculados() {
        when(atividadesDoDiaRepositorio.existsById(20L))
                .thenReturn(true);

        when(participacaoRepositorio
                .existsByFkAtividadesDoDiaIdAtividadeDoDia(20L))
                .thenReturn(true);

        ResponseStatusException erro = assertThrows(
                ResponseStatusException.class,
                () -> servico.removerAtividade(20L)
        );

        assertEquals(HttpStatus.CONFLICT, erro.getStatusCode());

        verify(atividadesDoDiaRepositorio, never()).deleteById(anyLong());
    }

    @Test
    @DisplayName("Deve listar catálogo de atividades ordenado pelo repositório")
    void deveListarCatalogoAtividades() {
        AtividadesEntity atividade1 =
                atividadeCatalogo(1, "Natação", "Recreação");

        AtividadesEntity atividade2 =
                atividadeCatalogo(2, "Passeio", "Externa");

        when(atividadesRepositorio.findAllByOrderByNomeAsc())
                .thenReturn(List.of(atividade2, atividade1));

        List<AtividadeCalendarioResponse> resultado =
                servico.listarCatalogoAtividades();

        assertEquals(2, resultado.size());
        assertEquals("Passeio", resultado.get(0).nome());
        assertEquals("Natação", resultado.get(1).nome());

        assertNull(resultado.get(0).idAtividadeDoDia());
        assertNull(resultado.get(0).horaInicio());
        assertNull(resultado.get(0).horaFim());
        assertNull(resultado.get(0).situacao());
    }

    @Test
    @DisplayName("Deve retornar catálogo vazio quando não houver atividades cadastradas")
    void deveRetornarCatalogoVazio() {
        when(atividadesRepositorio.findAllByOrderByNomeAsc())
                .thenReturn(List.of());

        assertTrue(servico.listarCatalogoAtividades().isEmpty());
    }

    private CalendarioEntity calendario(Long id, LocalDate dataCalendario) {
        CalendarioEntity calendario = new CalendarioEntity();
        calendario.setIdCalendario(id);
        calendario.setData(dataCalendario);
        calendario.setVagasCreche(8);
        calendario.setVagasHotel(3);
        return calendario;
    }

    private AtividadesEntity atividadeCatalogo(
            Integer id,
            String nome,
            String categoria
    ) {
        AtividadesEntity atividade = new AtividadesEntity();
        atividade.setIdAtividades(id);
        atividade.setNome(nome);
        atividade.setDescricao("Descrição de " + nome);
        atividade.setCategoria(categoria);
        return atividade;
    }

    private AtividadesDoDiaEntity atividadeDoDia(
            Long id,
            String nome,
            String categoria,
            LocalTime inicio,
            LocalTime fim
    ) {
        AtividadesDoDiaEntity atividadeDoDia = new AtividadesDoDiaEntity();
        atividadeDoDia.setIdAtividadeDoDia(id);
        atividadeDoDia.setFkAtividade(
                atividadeCatalogo(1, nome, categoria)
        );
        atividadeDoDia.setHoraInicio(inicio);
        atividadeDoDia.setHoraFim(fim);
        atividadeDoDia.setSituacao("PENDENTE");

        return atividadeDoDia;
    }
}
