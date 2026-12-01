package br.com.ecodogpark.backend;

import br.com.ecodogpark.backend.dto.DashboardDTO.response.*;
import br.com.ecodogpark.backend.dto.DashboardDTO.request.ManipulacaoMetaRequest;
import br.com.ecodogpark.backend.entity.MetasEntity;
import br.com.ecodogpark.backend.entity.ServicosEntity;
import br.com.ecodogpark.backend.enums.CategoriaServico;
import br.com.ecodogpark.backend.repository.*;
import br.com.ecodogpark.backend.service.DashboardService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class DashboardServiceTests {
    private ContratoRepository contratos;
    private MovimentacoesRepository movimentacoes;
    private MetaRepository metas;
    private AgendamentoRepository agendamentos;
    private CalendarioRepository calendario;
    private ServicosRepository servicos;
    private DashboardService dashboard;

    @BeforeEach
    void preparar() {
        contratos = mock(ContratoRepository.class);
        movimentacoes = mock(MovimentacoesRepository.class);
        metas = mock(MetaRepository.class);
        agendamentos = mock(AgendamentoRepository.class);
        calendario = mock(CalendarioRepository.class);
        servicos = mock(ServicosRepository.class);
        dashboard = new DashboardService(contratos, movimentacoes, metas, agendamentos,
                servicos, calendario);
        when(contratos.buscarPlanosAtivos()).thenReturn(new PlanosAtivosResponse(0L));
        when(contratos.contarContratosInativos()).thenReturn(0L);
    }

    @Test
    void carregaSemCalendarioParaHojeSemInventarVagas() {
        when(agendamentos.buscarAgendamentosPorServicoParaHoje(any())).thenReturn(List.of(new AgendamentosPorServicoResponse("CRECHE", 2L)));
        when(calendario.buscarQuantidadeTotalVagasHoje(any())).thenReturn(new QuantidadeVagasDoDiaResponse(0));

        DadosDashboardResponse dados = dashboard.buscarDados();

        assertEquals(2L, dados.petsPrevistosKpi().agendamentosPorServico().get(0).quantidadeAgendada());
        assertEquals(dados.petsPrevistosKpi().agendamentosPorServico(), dados.agendamentosPorServico());
        assertEquals(0, dados.petsPrevistosKpi().totalVagasDoDia());
    }

    @Test
    void consultaMetasPelaDataExataEValidaCategoria() {
        LocalDate data = LocalDate.of(2026, 3, 17);
        dashboard.buscarMetas(data, "creche");
        verify(metas).buscarMetaPorMesEServico(data, CategoriaServico.CRECHE);
        var erro = assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> dashboard.buscarMetas(data, "inexistente"));
        assertEquals(org.springframework.http.HttpStatus.BAD_REQUEST, erro.getStatusCode());
    }

    @Test
    void salvaMetaComServicoExistenteEmVezDeObjetoIncompleto() {
        ServicosEntity referencia = new ServicosEntity();
        referencia.setIdServico(2);
        ServicosEntity servico = new ServicosEntity();
        servico.setIdServico(2);
        servico.setNome("Creche");
        servico.setCategoria(CategoriaServico.CRECHE);
        when(servicos.findById(2)).thenReturn(Optional.of(servico));
        when(metas.save(any())).thenAnswer(chamada -> chamada.getArgument(0));
        var request = new ManipulacaoMetaRequest(LocalDate.of(2026, 3, 17), new BigDecimal("200"), referencia);

        var resposta = dashboard.cadastrarMeta(request);

        assertEquals("Creche", resposta.servico().nome());
        verify(metas).save(argThat(meta -> meta.getServicos() == servico));
    }

    @Test
    void retornaVagasECalculaReceitasPelaCategoriaCorreta() {
        when(calendario.buscarQuantidadeTotalVagasHoje(any())).thenReturn(new QuantidadeVagasDoDiaResponse(12));
        when(movimentacoes.buscarTotalRecebidoPorServico(any(), any()))
                .thenReturn(List.of(new ValorPorServicoResponse(CategoriaServico.CRECHE, new BigDecimal("150"))));
        when(metas.buscarMetasPorServico(any(), any()))
                .thenReturn(List.of(new ValorPorServicoResponse(CategoriaServico.CRECHE, new BigDecimal("200"))));

        DadosDashboardResponse dados = dashboard.buscarDados();

        assertEquals(12, dados.petsPrevistosKpi().totalVagasDoDia());
        KpiReceitasResponse creche = dados.kpiReceitas().get(0);
        assertEquals("CRECHE", creche.categoria());
        assertEquals(0, new BigDecimal("150").compareTo(creche.acumuladoMes()));
        assertEquals(0, new BigDecimal("200").compareTo(creche.meta()));
        assertEquals(0, new BigDecimal("75.0").compareTo(creche.percentualMeta()));
        assertEquals(0, BigDecimal.ZERO.compareTo(dados.kpiReceitas().get(1).acumuladoMes()));
    }
}
