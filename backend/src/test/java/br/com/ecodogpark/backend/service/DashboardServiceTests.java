package br.com.ecodogpark.backend.service;

import br.com.ecodogpark.backend.dto.DashboardDTO.request.AlterarMovimentacaoRequest;
import br.com.ecodogpark.backend.dto.DashboardDTO.request.ManipulacaoMetaRequest;
import br.com.ecodogpark.backend.dto.DashboardDTO.response.*;
import br.com.ecodogpark.backend.entity.ContratosEntity;
import br.com.ecodogpark.backend.entity.MetasEntity;
import br.com.ecodogpark.backend.entity.MovimentacoesEntity;
import br.com.ecodogpark.backend.entity.ServicosEntity;
import br.com.ecodogpark.backend.enums.CategoriaServico;
import br.com.ecodogpark.backend.enums.ModalidadeServico;
import br.com.ecodogpark.backend.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DashboardServiceTests {

    @Mock
    private ContratoRepository contratoRepository;

    @Mock
    private MovimentacoesRepository movimentacoesRepository;

    @Mock
    private MetaRepository metaRepository;

    @Mock
    private AgendamentoRepository agendamentoRepository;

    @Mock
    private ServicosRepository servicosRepository;

    @Mock
    private CalendarioRepository calendarioRepository;

    private DashboardService servico;

    @BeforeEach
    void preparar() {
        servico = new DashboardService(
                contratoRepository,
                movimentacoesRepository,
                metaRepository,
                agendamentoRepository,
                servicosRepository,
                calendarioRepository
        );
    }

    private ServicosEntity criarServico() {
        ServicosEntity servicoEntity = new ServicosEntity();
        servicoEntity.setIdServico(1);
        servicoEntity.setNome("Creche");
        servicoEntity.setCategoria(CategoriaServico.CRECHE);
        servicoEntity.setModalidade(ModalidadeServico.PLANO);
        servicoEntity.setFrequencia("5");
        servicoEntity.setValor(new BigDecimal("500.00"));
        servicoEntity.setStatus(true);
        return servicoEntity;
    }

    private MetasEntity criarMeta(ServicosEntity servicoEntity) {
        MetasEntity meta = new MetasEntity();
        meta.setIdMeta(10L);
        meta.setMesReferencia(LocalDate.of(2026, 11, 1));
        meta.setValor(new BigDecimal("1000.00"));
        meta.setServicos(servicoEntity);
        return meta;
    }

    @Test
    void buscaDadosDoDashboardComIndicadoresEGraficos() {
        LocalDate hoje = LocalDate.now(ZoneId.of("America/Sao_Paulo"));
        LocalDate inicio = hoje.withDayOfMonth(1).minusMonths(11);
        LocalDate fim = hoje.withDayOfMonth(1).plusMonths(1);

        when(movimentacoesRepository.buscarTotalRecebidoPorServico(hoje.withDayOfMonth(1), hoje))
                .thenReturn(List.of(new ValorPorServicoResponse(CategoriaServico.CRECHE, new BigDecimal("250.00"))));

        when(metaRepository.buscarMetasPorServico(hoje.withDayOfMonth(1), hoje.withDayOfMonth(1).plusMonths(1)))
                .thenReturn(List.of(new ValorPorServicoResponse(CategoriaServico.CRECHE, new BigDecimal("500.00"))));

        when(contratoRepository.buscarPlanosAtivos())
                .thenReturn(new PlanosAtivosResponse(8L));

        when(agendamentoRepository.buscarAgendamentosPorServicoParaHoje(hoje))
                .thenReturn(List.of(new AgendamentosPorServicoResponse("CRECHE", 3L)));

        when(calendarioRepository.buscarQuantidadeTotalVagasHoje(hoje))
                .thenReturn(new QuantidadeVagasDoDiaResponse(12));

        when(metaRepository.buscarReceitasPrevistas(inicio, fim))
                .thenReturn(List.of(new MetasServicosResponse(
                        inicio.getYear(), inicio.getMonthValue(), new BigDecimal("900.00"))));

        when(movimentacoesRepository.buscarReceitasRecebidasUltimosMeses(inicio, fim))
                .thenReturn(List.of(new MetasServicosResponse(
                        inicio.getYear(), inicio.getMonthValue(), new BigDecimal("700.00"))));

        when(contratoRepository.buscarNovosServicosPorMes(inicio, fim))
                .thenReturn(List.of(new NovosServicosMensaisResponse(
                        inicio.plusMonths(6).getYear(),
                        inicio.plusMonths(6).getMonthValue(),
                        2L, 1L, 3L)));

        when(contratoRepository.buscarContratosAtivosPorCategoria())
                .thenReturn(List.of(new GraficoContratosPorServicoResponse(CategoriaServico.CRECHE, 4L)));

        when(contratoRepository.contarContratosInativos()).thenReturn(2L);

        when(movimentacoesRepository.buscarUltimasMovimentacoes())
                .thenReturn(List.of(new UltimasMovimentacoesResponse(
                        hoje, "Creche", "Rex", new BigDecimal("250.00"))));

        DadosDashboardResponse resultado = servico.buscarDados();

        assertNotNull(resultado);
        assertEquals(3, resultado.kpiReceitas().size());

        assertEquals(new BigDecimal("250.00"), resultado.kpiReceitas().getFirst().acumuladoMes());
        assertEquals(new BigDecimal("500.00"), resultado.kpiReceitas().getFirst().meta());
        assertEquals(new BigDecimal("50.0"), resultado.kpiReceitas().getFirst().percentualMeta());

        assertEquals(BigDecimal.ZERO, resultado.kpiReceitas().get(1).percentualMeta());

        assertEquals(8L, resultado.planosAtivos().planosAtivos());

        assertEquals(3L, resultado.petsPrevistosKpi()
                .agendamentosPorServico().getFirst().quantidadeAgendada());

        assertEquals(12, resultado.petsPrevistosKpi().totalVagasDoDia());

        assertEquals(12, resultado.graficoReceita().size());
        assertEquals(new BigDecimal("900.00"), resultado.graficoReceita().getFirst().receitaPrevista());
        assertEquals(new BigDecimal("700.00"), resultado.graficoReceita().getFirst().receitaRecebida());

        assertEquals(6, resultado.graficoNovosServicos().size());
        assertEquals(2L, resultado.graficoNovosServicos().getFirst().creche());
        assertEquals(1L, resultado.graficoNovosServicos().getFirst().hotel());
        assertEquals(3L, resultado.graficoNovosServicos().getFirst().dayUse());

        assertEquals(CategoriaServico.INATIVOS, resultado.graficoContratosPorServico().getLast().categoria());
        assertEquals(2L, resultado.graficoContratosPorServico().getLast().quantidade());

        assertEquals(1, resultado.ultimasMovimentacoes().size());

        verify(contratoRepository).buscarPlanosAtivos();
        verify(contratoRepository).buscarNovosServicosPorMes(inicio, fim);
        verify(contratoRepository).buscarContratosAtivosPorCategoria();
        verify(contratoRepository).contarContratosInativos();
        verify(movimentacoesRepository).buscarUltimasMovimentacoes();
    }

    @Test
    void buscaDadosDoDashboardComValoresZeradosQuandoNaoExistiremReceitasEMetas() {
        LocalDate hoje = LocalDate.now(ZoneId.of("America/Sao_Paulo"));
        LocalDate inicio = hoje.withDayOfMonth(1).minusMonths(11);
        LocalDate fim = hoje.withDayOfMonth(1).plusMonths(1);

        when(movimentacoesRepository.buscarTotalRecebidoPorServico(any(), any()))
                .thenReturn(List.of());

        when(metaRepository.buscarMetasPorServico(any(), any()))
                .thenReturn(List.of());

        when(contratoRepository.buscarPlanosAtivos())
                .thenReturn(new PlanosAtivosResponse(0L));

        when(agendamentoRepository.buscarAgendamentosPorServicoParaHoje(hoje))
                .thenReturn(List.of());

        when(calendarioRepository.buscarQuantidadeTotalVagasHoje(hoje))
                .thenReturn(new QuantidadeVagasDoDiaResponse(0));

        when(metaRepository.buscarReceitasPrevistas(inicio, fim))
                .thenReturn(List.of());

        when(movimentacoesRepository.buscarReceitasRecebidasUltimosMeses(inicio, fim))
                .thenReturn(List.of());

        when(contratoRepository.buscarNovosServicosPorMes(inicio, fim))
                .thenReturn(List.of());

        when(contratoRepository.buscarContratosAtivosPorCategoria())
                .thenReturn(List.of());

        when(contratoRepository.contarContratosInativos()).thenReturn(0L);

        when(movimentacoesRepository.buscarUltimasMovimentacoes())
                .thenReturn(List.of());

        DadosDashboardResponse resultado = servico.buscarDados();

        assertEquals(3, resultado.kpiReceitas().size());

        assertTrue(resultado.kpiReceitas().stream().allMatch(kpi ->
                kpi.acumuladoMes().compareTo(BigDecimal.ZERO) == 0
                        && kpi.meta().compareTo(BigDecimal.ZERO) == 0
                        && kpi.percentualMeta().compareTo(BigDecimal.ZERO) == 0));

        assertTrue(resultado.graficoReceita().stream().allMatch(grafico ->
                grafico.receitaPrevista().compareTo(BigDecimal.ZERO) == 0
                        && grafico.receitaRecebida().compareTo(BigDecimal.ZERO) == 0));

        assertTrue(resultado.graficoNovosServicos().stream().allMatch(grafico ->
                grafico.creche() == 0L
                        && grafico.hotel() == 0L
                        && grafico.dayUse() == 0L));

        assertEquals(1, resultado.graficoContratosPorServico().size());
        assertEquals(0L, resultado.graficoContratosPorServico().getFirst().quantidade());    }

    @Test
    void listaServicosConvertendoEntidadesParaResponses() {
        ServicosEntity servicoEntity = criarServico();

        when(servicosRepository.findAll())
                .thenReturn(List.of(servicoEntity));

        List<ServicoParaListaResponse> resultado = servico.buscarServicos();

        assertEquals(1, resultado.size());
        assertEquals(servicoEntity.getIdServico(), resultado.getFirst().idServico());
        assertEquals(servicoEntity.getNome(), resultado.getFirst().nome());
        assertEquals(servicoEntity.getCategoria(), resultado.getFirst().categoria());
        assertEquals(servicoEntity.getValor(), resultado.getFirst().valor());
        assertEquals(servicoEntity.getStatus(), resultado.getFirst().status());

        verify(servicosRepository).findAll();
    }

    @Test
    void retornaListaVaziaQuandoNaoExistiremServicos() {
        when(servicosRepository.findAll()).thenReturn(List.of());

        assertTrue(servico.buscarServicos().isEmpty());
    }

    @Test
    void buscaMetasPeloPrimeiroDiaDoMesEConverteServicoParaMaiusculo() {
        ServicosEntity servicoEntity = criarServico();
        MetasEntity meta = criarMeta(servicoEntity);

        LocalDate mesReferencia = LocalDate.of(2026, 11, 29);

        when(metaRepository.buscarMetaPorMesEServico(
                mesReferencia, CategoriaServico.CRECHE))
                .thenReturn(List.of(meta));

        List<MetaParaListaResponse> resultado =
                servico.buscarMetas(mesReferencia, "creche");

        assertEquals(1, resultado.size());
        assertEquals(meta.getIdMeta(), resultado.getFirst().idMeta());
        assertEquals(meta.getValor(), resultado.getFirst().valor());
        assertEquals("Creche", resultado.getFirst().servico().nome());

        verify(metaRepository).buscarMetaPorMesEServico(
                mesReferencia, CategoriaServico.CRECHE);
    }

    @Test
    void retornaListaVaziaQuandoNaoExistiremMetasParaServicoEMes() {
        LocalDate mesReferencia = LocalDate.of(2026, 11, 15);

        when(metaRepository.buscarMetaPorMesEServico(mesReferencia, CategoriaServico.HOTEL)).thenReturn(List.of());

        List<MetaParaListaResponse> resultado = servico.buscarMetas(mesReferencia, "hotel");

        assertTrue(resultado.isEmpty());

        verify(metaRepository).buscarMetaPorMesEServico(mesReferencia, CategoriaServico.HOTEL);
    }

    @Test
    void cadastraMetaEDevolveDadosSalvos() {
        ServicosEntity servicoEntity = criarServico();

        ManipulacaoMetaRequest request = new ManipulacaoMetaRequest(
                LocalDate.of(2026, 11, 1),
                new BigDecimal("1200.00"),
                servicoEntity
        );

        when(servicosRepository.findById(1))
                .thenReturn(Optional.of(servicoEntity));

        when(metaRepository.save(any(MetasEntity.class)))
                .thenAnswer(invocation -> {
                    MetasEntity meta = invocation.getArgument(0);
                    meta.setIdMeta(20L);
                    return meta;
                });

        ManipulacaoMetaResponse resultado = servico.cadastrarMeta(request);

        assertNotNull(resultado);
        assertEquals(request.mesReferencia(), resultado.mesReferencia());
        assertEquals(request.valor(), resultado.valor());
        assertEquals("Creche", resultado.servico().nome());

        verify(servicosRepository).findById(1);

        verify(metaRepository).save(argThat(meta ->
                meta.getMesReferencia().equals(request.mesReferencia())
                        && meta.getValor().equals(request.valor())
                        && meta.getServicos() == servicoEntity));
    }

    @Test
    void atualizaMetaExistente() {
        ServicosEntity servicoEntity = criarServico();
        MetasEntity metaExistente = criarMeta(servicoEntity);

        ManipulacaoMetaRequest request = new ManipulacaoMetaRequest(
                LocalDate.of(2026, 12, 1),
                new BigDecimal("1500.00"),
                servicoEntity
        );

        when(metaRepository.findById(10L)).thenReturn(Optional.of(metaExistente));
        when(servicosRepository.findById(1)).thenReturn(Optional.of(servicoEntity));
        when(metaRepository.save(any(MetasEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ManipulacaoMetaResponse resultado = servico.atualizarMeta(request, 10L);

        assertEquals(request.mesReferencia(), resultado.mesReferencia());
        assertEquals(request.valor(), resultado.valor());

        verify(metaRepository).findById(10L);

        verify(metaRepository).save(argThat(meta ->
                meta.getIdMeta().equals(10L)
                        && meta.getMesReferencia().equals(request.mesReferencia())
                        && meta.getValor().equals(request.valor())
                        && meta.getServicos() == servicoEntity
        ));
    }

    @Test
    void rejeitaAtualizacaoQuandoMetaNaoExistir() {
        ManipulacaoMetaRequest request = new ManipulacaoMetaRequest(
                LocalDate.of(2026, 12, 1),
                new BigDecimal("1500.00"),
                criarServico()
        );

        when(metaRepository.findById(99L)).thenReturn(Optional.empty());

        ResponseStatusException erro = assertThrows(
                ResponseStatusException.class,
                () -> servico.atualizarMeta(request, 99L)
        );

        assertEquals(HttpStatus.NOT_FOUND, erro.getStatusCode());

        verify(metaRepository, never()).save(any());
    }

    @Test
    void buscaMovimentacoesPendentes() {
        List<MovimentacaoPendenteResponse> pendentes = List.of(
                new MovimentacaoPendenteResponse(
                        1L,
                        LocalDate.of(2026, 11, 1),
                        "Ana",
                        "Rex",
                        "Creche",
                        new BigDecimal("500.00"),
                        10L
                )
        );

        when(movimentacoesRepository.buscarMovimentacoesPendentes())
                .thenReturn(pendentes);

        List<MovimentacaoPendenteResponse> resultado =
                servico.buscarMovimentacoesPendentes();

        assertSame(pendentes, resultado);

        verify(movimentacoesRepository).buscarMovimentacoesPendentes();
    }

    @Test
    void retornaListaVaziaQuandoNaoExistiremMovimentacoesPendentes() {
        when(movimentacoesRepository.buscarMovimentacoesPendentes())
                .thenReturn(List.of());

        assertTrue(servico.buscarMovimentacoesPendentes().isEmpty());
    }

    @Test
    void atualizaMovimentacaoExistenteEAlteraSituacaoParaPago() {
        Long id = 5L;

        MovimentacoesEntity movimentacao = new MovimentacoesEntity();
        movimentacao.setSituacao("PENDENTE");
        movimentacao.setFormaPagamento("PIX");

        ContratosEntity contrato = new ContratosEntity();

        LocalDate dataPagamento = LocalDate.of(2026, 11, 29);

        AlterarMovimentacaoRequest request = new AlterarMovimentacaoRequest(
                "Cartão",
                dataPagamento,
                contrato
        );

        when(movimentacoesRepository.existsById(id)).thenReturn(true);

        when(movimentacoesRepository.findById(id))
                .thenReturn(Optional.of(movimentacao));

        when(movimentacoesRepository.save(movimentacao))
                .thenReturn(movimentacao);

        MovimentacoesEntity resultado =
                servico.atualizarMovimentacao(request, id);

        assertSame(movimentacao, resultado);
        assertEquals(dataPagamento, resultado.getDataPagamento());
        assertEquals("Cartão", resultado.getFormaPagamento());
        assertEquals("PAGO", resultado.getSituacao());
        assertSame(contrato, resultado.getContrato());

        verify(movimentacoesRepository).save(movimentacao);
    }

    @Test
    void rejeitaAtualizacaoDeMovimentacaoNaoExistente() {
        AlterarMovimentacaoRequest request = new AlterarMovimentacaoRequest(
                "PIX",
                LocalDate.of(2026, 11, 29),
                new ContratosEntity()
        );

        when(movimentacoesRepository.existsById(99L)).thenReturn(false);

        ResponseStatusException erro = assertThrows(
                ResponseStatusException.class,
                () -> servico.atualizarMovimentacao(request, 99L)
        );

        assertEquals(HttpStatus.NOT_FOUND, erro.getStatusCode());

        verify(movimentacoesRepository, never()).findById(any());
        verify(movimentacoesRepository, never()).save(any());
    }
}