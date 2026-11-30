package br.com.ecodogpark.backend;

import br.com.ecodogpark.backend.dto.DashboardDTO.request.ManipulacaoMetaRequest;
import br.com.ecodogpark.backend.entity.ServicosEntity;
import br.com.ecodogpark.backend.enums.CategoriaServico;
import br.com.ecodogpark.backend.enums.ModalidadeServico;
import br.com.ecodogpark.backend.repository.ServicosRepository;
import br.com.ecodogpark.backend.service.DashboardService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
        "twilio.account-sid=test", "twilio.auth-token=test", "twilio.whatsapp-number=whatsapp:+5511000000000",
        "twilio.content-sid=test", "twilio.webhook-url=http://localhost/webhook",
        "resend.api-key=test", "resend.from=test@example.com", "app.frontend.reset-password-url=http://localhost/reset"
})
@Transactional
class DashboardIntegrationTests {
    @Autowired DashboardService dashboard;
    @Autowired ServicosRepository servicos;

    @Test
    void buscaDadosSemCalendarioComConsultasReais() {
        var dados = dashboard.buscarDados();
        assertNotNull(dados.agendamentosPorServico());
        assertEquals(dados.agendamentosPorServico(), dados.petsPrevistosKpi().agendamentosPorServico());
        assertNull(dados.petsPrevistosKpi().totalVagasDoDia());
        assertEquals(3, dados.kpiReceitas().size());
        assertEquals(12, dados.graficoReceita().size());
        assertEquals(6, dados.graficoNovosServicos().size());
    }

    @Test
    void cadastraEConsultaMetaNaDataEnviada() {
        ServicosEntity servico = new ServicosEntity();
        servico.setNome("Creche de teste");
        servico.setCategoria(CategoriaServico.CRECHE);
        servico.setModalidade(ModalidadeServico.PLANO);
        servico.setStatus(true);
        servico = servicos.saveAndFlush(servico);

        ServicosEntity referencia = new ServicosEntity();
        referencia.setIdServico(servico.getIdServico());
        LocalDate data = LocalDate.of(2026, 3, 17);
        dashboard.cadastrarMeta(new ManipulacaoMetaRequest(data, new BigDecimal("200"), referencia));

        var metas = dashboard.buscarMetas(data, "CRECHE");
        assertEquals(1, metas.size());
        assertEquals(data, metas.get(0).mesReferencia());
        assertEquals(servico.getIdServico(), metas.get(0).servico().idServico());
        assertTrue(dashboard.buscarMetas(data.withDayOfMonth(1), "CRECHE").isEmpty());
    }
}
