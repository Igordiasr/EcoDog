package br.com.ecodogpark.backend;

import br.com.ecodogpark.backend.config.TokenConfig;
import br.com.ecodogpark.backend.entity.*;
import br.com.ecodogpark.backend.enums.TipoUsuario;
import br.com.ecodogpark.backend.repository.*;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.util.ReflectionTestUtils;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "twilio.account-sid=test", "twilio.auth-token=test", "twilio.webhook-url=http://localhost/test",
        "twilio.whatsapp-number=whatsapp:+5511000000000", "twilio.content-sid=test",
        "resend.api-key=test", "resend.from=test@example.invalid",
        "app.frontend.reset-password-url=http://localhost:5173/redefinir-senha",
        "app.upload.dir=${java.io.tmpdir}/ecodog-test-uploads", "spring.jpa.open-in-view=false"
})
class TutorSaudePetIntegrationTests {
    @LocalServerPort private int port;
    @Autowired private TokenConfig tokenConfig;
    @Autowired private UsuarioRepository usuarios;
    @Autowired private PetRepository pets;
    @Autowired private VacinasRepository vacinas;
    @Autowired private VacinasDoPetRepository vacinasDoPet;
    @Autowired private MedicacoesRepository medicacoes;
    @Autowired private MedicacoesDoPetRepository medicacoesDoPet;
    @Autowired private AlergiasRepository alergias;
    @Autowired private AlergiasDoPetRepository alergiasDoPet;

    @Test
    void consultaFichaCompletaEProtegeDadosDeOutroTutor() throws Exception {
        UsuariosEntity tutor = criarTutor("11111111111", "tutor-saude@example.com");
        UsuariosEntity outroTutor = criarTutor("22222222222", "outro-saude@example.com");
        PetsEntity pet = new PetsEntity();
        pet.setFkUsuario(tutor);
        pet.setNome("Mel");
        pet.setRaca("SRD");
        pet.setSexo("F");
        pet.setCastrado(true);
        pet.setDataNascimento(LocalDate.of(2020, 1, 2));
        pet.setObservacao("Sem observações");
        pet.setRelacaoComOutros("Sociável");
        pet.setVeterinario("Ana");
        pet.setTelefoneVeterinario("11912345678");
        pet.setConvenio(true);
        pet = pets.saveAndFlush(pet);

        VacinasEntity vacina = new VacinasEntity();
        vacina.setNome("V10");
        vacina.setTipo("Polivalente");
        vacina = vacinas.saveAndFlush(vacina);
        VacinasDoPetEntity vacinaPet = new VacinasDoPetEntity();
        vacinaPet.setPet(pet);
        vacinaPet.setVacina(vacina);
        vacinaPet.setDataAplicacao(LocalDate.of(2025, 1, 2));
        vacinaPet.setDataValidade(LocalDate.of(2027, 1, 2));
        vacinasDoPet.saveAndFlush(vacinaPet);

        MedicacoesEntity medicacao = new MedicacoesEntity();
        medicacao.setNome("Dipirona");
        medicacao.setTipo("Analgésico");
        medicacao = medicacoes.saveAndFlush(medicacao);
        MedicacoesDoPetEntity medicacaoPet = new MedicacoesDoPetEntity();
        medicacaoPet.setFkPet(pet);
        medicacaoPet.setFkMedicacao(medicacao);
        medicacaoPet.setDosagem("1 comprimido");
        medicacaoPet.setFrequencia("12 horas");
        medicacaoPet.setEmUso(false);
        medicacoesDoPet.saveAndFlush(medicacaoPet);

        AlergiasEntity alergia = new AlergiasEntity();
        alergia.setDescricao("Frango");
        alergia = alergias.saveAndFlush(alergia);
        AlergiasDoPetEntity alergiaPet = new AlergiasDoPetEntity();
        alergiaPet.setPet(pet);
        alergiaPet.setAlergia(alergia);
        alergiasDoPet.saveAndFlush(alergiaPet);

        Object segredoAnterior = ReflectionTestUtils.getField(tokenConfig, "secret");
        ReflectionTestUtils.setField(tokenConfig, "secret", "segredo-apenas-para-testes");
        try {
            String token = tokenConfig.gerarToken(tutor);
            String outroToken = tokenConfig.gerarToken(outroTutor);
            HttpResponse<String> resposta = consultar(tutor.getIdUsuario(), pet.getIdPet(), token);
            assertEquals(200, resposta.statusCode());
            assertEquals("http://localhost:5173", resposta.headers().firstValue("Access-Control-Allow-Origin").orElseThrow());
            JSONObject json = new JSONObject(resposta.body());
            assertEquals("Mel", json.getString("nome"));
            assertEquals("Ana", json.getString("veterinario"));
            assertEquals(vacina.getIdVacinas(), json.getJSONArray("vacinasDoPet").getJSONObject(0).getInt("idVacina"));
            assertEquals("2027-01-02", json.getJSONArray("vacinasDoPet").getJSONObject(0).getString("dataValidade"));
            assertEquals(medicacao.getIdMedicacoes(), json.getJSONArray("medicacoesDoPet").getJSONObject(0).getLong("idMedicacao"));
            assertFalse(json.getJSONArray("medicacoesDoPet").getJSONObject(0).getBoolean("emUso"));
            assertEquals(alergia.getIdAlergias(), json.getJSONArray("alergiasDoPet").getJSONObject(0).getInt("idAlergia"));
            assertEquals(403, consultar(tutor.getIdUsuario(), pet.getIdPet(), outroToken).statusCode());
            assertEquals(403, consultar(outroTutor.getIdUsuario(), pet.getIdPet(), outroToken).statusCode());
            assertEquals(404, consultar(tutor.getIdUsuario(), UUID.randomUUID(), token).statusCode());
            assertEquals(401, consultar(tutor.getIdUsuario(), pet.getIdPet(), null).statusCode());
        } finally {
            ReflectionTestUtils.setField(tokenConfig, "secret", segredoAnterior);
        }
    }

    private UsuariosEntity criarTutor(String cpf, String email) {
        UsuariosEntity tutor = new UsuariosEntity();
        tutor.setNome("Ana");
        tutor.setSobrenome("Silva");
        tutor.setCpf(cpf);
        tutor.setTelefone("11912345678");
        tutor.setEmail(email);
        tutor.setSenha("senha");
        tutor.setTipo(TipoUsuario.TUTOR);
        return usuarios.saveAndFlush(tutor);
    }

    private HttpResponse<String> consultar(UUID idTutor, UUID idPet, String token) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/tutores/" + idTutor + "/pets/" + idPet))
                .header("Origin", "http://localhost:5173").GET();
        if (token != null) builder.header("Authorization", "Bearer " + token);
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
        }
    }
}
