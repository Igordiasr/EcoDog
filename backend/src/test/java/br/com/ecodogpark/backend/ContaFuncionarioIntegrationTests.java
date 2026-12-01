package br.com.ecodogpark.backend;

import br.com.ecodogpark.backend.config.TokenConfig;
import br.com.ecodogpark.backend.entity.UsuariosEntity;
import br.com.ecodogpark.backend.enums.TipoUsuario;
import br.com.ecodogpark.backend.repository.UsuarioRepository;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "twilio.account-sid=test", "twilio.auth-token=test", "twilio.webhook-url=http://localhost/test",
        "twilio.whatsapp-number=whatsapp:+5511000000000", "twilio.content-sid=test",
        "resend.api-key=test", "resend.from=test@example.invalid",
        "app.frontend.reset-password-url=http://localhost:5173/redefinir-senha",
        "spring.datasource.url=jdbc:h2:mem:conta-funcionario;MODE=MySQL;DB_CLOSE_DELAY=-1",
        "app.upload.dir=${java.io.tmpdir}/ecodog-test-uploads", "spring.jpa.open-in-view=false"
})
class ContaFuncionarioIntegrationTests {
    @LocalServerPort private int port;
    @Autowired private TokenConfig tokenConfig;
    @Autowired private UsuarioRepository usuarios;
    @Autowired private PasswordEncoder encoder;

    @Test
    void permiteSomenteConsultaEAlteracaoDaPropriaConta() throws Exception {
        UsuariosEntity monitor = criarUsuario(TipoUsuario.MONITOR, "44444444441", "conta-monitor@example.com");
        UsuariosEntity admin = criarUsuario(TipoUsuario.ADMINISTRADOR, "44444444442", "conta-admin@example.com");
        UsuariosEntity tutor = criarUsuario(TipoUsuario.TUTOR, "44444444443", "conta-tutor@example.com");
        UsuariosEntity outroTutor = criarUsuario(TipoUsuario.TUTOR, "44444444444", "outro-tutor@example.com");
        Object segredoAnterior = ReflectionTestUtils.getField(tokenConfig, "secret");
        ReflectionTestUtils.setField(tokenConfig, "secret", "segredo-apenas-para-testes");
        try {
            String monitorToken = tokenConfig.gerarToken(monitor);
            String adminToken = tokenConfig.gerarToken(admin);
            String tutorToken = tokenConfig.gerarToken(tutor);
            for (var usuario : new UsuariosEntity[] { monitor, admin }) {
                String token = usuario == monitor ? monitorToken : adminToken;
                HttpResponse<String> resposta = requisicao("GET", "/usuarios/conta?id=" + tutor.getIdUsuario(), token, null);
                assertEquals(200, resposta.statusCode());
                JSONObject json = new JSONObject(resposta.body());
                assertEquals(usuario.getIdUsuario().toString(), json.getString("id"));
                assertEquals(usuario.getEmail(), json.getString("email"));
                assertEquals("11912345678", json.getString("telefone"));
                assertFalse(json.has("senha"));
                assertEquals(422, requisicao("PATCH", "/usuarios/conta/senha", token, "{\"senhaAtual\":\"incorreta\",\"novaSenha\":\"NovaSenha123\"}").statusCode());
                assertTrue(encoder.matches("senhaAntiga123", usuarios.findById(usuario.getIdUsuario()).orElseThrow().getSenha()));
                assertEquals(400, requisicao("PATCH", "/usuarios/conta/senha", token, "{\"senhaAtual\":\"senhaAntiga123\",\"novaSenha\":\"curta\"}").statusCode());
                assertEquals(204, requisicao("PATCH", "/usuarios/conta/senha?id=" + tutor.getIdUsuario(), token, "{\"senhaAtual\":\"senhaAntiga123\",\"novaSenha\":\"NovaSenha123\"}").statusCode());
                assertTrue(encoder.matches("NovaSenha123", usuarios.findById(usuario.getIdUsuario()).orElseThrow().getSenha()));
                assertEquals(200, requisicao("POST", "/auth/login", null, "{\"email\":\"" + usuario.getEmail() + "\",\"senha\":\"NovaSenha123\"}").statusCode());
                assertNotEquals(200, requisicao("POST", "/auth/login", null, "{\"email\":\"" + usuario.getEmail() + "\",\"senha\":\"senhaAntiga123\"}").statusCode());
            }
            assertTrue(encoder.matches("senhaAntiga123", usuarios.findById(tutor.getIdUsuario()).orElseThrow().getSenha()));
            assertEquals(403, requisicao("GET", "/usuarios/conta", tutorToken, null).statusCode());
            assertEquals(403, requisicao("PATCH", "/usuarios/conta/senha", tutorToken, "{\"senhaAtual\":\"senhaAntiga123\",\"novaSenha\":\"NovaSenha123\"}").statusCode());
            assertEquals(403, requisicao("GET", "/usuarios/monitores/" + monitor.getIdUsuario(), monitorToken, null).statusCode());
            assertEquals(200, requisicao("GET", "/usuarios/monitores/" + monitor.getIdUsuario(), adminToken, null).statusCode());
            assertEquals(403, requisicao("PATCH", "/tutores/conta/" + tutor.getIdUsuario() + "/senha", monitorToken, "{\"senhaAtual\":\"senhaAntiga123\",\"novaSenha\":\"NovaSenha123\"}").statusCode());
            assertEquals(403, requisicao("PATCH", "/tutores/conta/" + outroTutor.getIdUsuario() + "/senha", tutorToken, "{\"senhaAtual\":\"senhaAntiga123\",\"novaSenha\":\"NovaSenha123\"}").statusCode());
            assertEquals(204, requisicao("PATCH", "/tutores/conta/" + tutor.getIdUsuario() + "/senha", tutorToken, "{\"senhaAtual\":\"senhaAntiga123\",\"novaSenha\":\"NovaSenha123\"}").statusCode());
            assertTrue(encoder.matches("NovaSenha123", usuarios.findById(tutor.getIdUsuario()).orElseThrow().getSenha()));
            assertTrue(encoder.matches("senhaAntiga123", usuarios.findById(outroTutor.getIdUsuario()).orElseThrow().getSenha()));
            assertEquals(401, requisicao("GET", "/usuarios/conta", null, null).statusCode());
            assertEquals(401, requisicao("PATCH", "/usuarios/conta/senha", null, "{\"senhaAtual\":\"senhaAntiga123\",\"novaSenha\":\"NovaSenha123\"}").statusCode());
        } finally {
            ReflectionTestUtils.setField(tokenConfig, "secret", segredoAnterior);
        }
    }

    private UsuariosEntity criarUsuario(TipoUsuario tipo, String cpf, String email) {
        UsuariosEntity usuario = new UsuariosEntity();
        usuario.setNome("Ana");
        usuario.setSobrenome("Silva");
        usuario.setCpf(cpf);
        usuario.setTelefone("11912345678");
        usuario.setEmail(email);
        usuario.setSenha(encoder.encode("senhaAntiga123"));
        usuario.setTipo(tipo);
        return usuarios.saveAndFlush(usuario);
    }

    private HttpResponse<String> requisicao(String metodo, String caminho, String token, String corpo) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + caminho));
        if (token != null) builder.header("Authorization", "Bearer " + token);
        if (corpo == null) builder.GET();
        else builder.header("Content-Type", "application/json").method(metodo, HttpRequest.BodyPublishers.ofString(corpo));
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
        }
    }
}
