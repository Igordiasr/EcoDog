package br.com.ecodogpark.backend.controller;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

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
        "app.upload.dir=${java.io.tmpdir}/ecodog-test-uploads"
})
class CorsTest {
    @LocalServerPort
    private int port;

    private HttpResponse<String> preflight(String path, String origin, String method, String headers) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .header("Origin", origin)
                .header("Access-Control-Request-Method", method)
                .header("Access-Control-Request-Headers", headers)
                .method("OPTIONS", HttpRequest.BodyPublishers.noBody()).build();
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(request, HttpResponse.BodyHandlers.ofString());
        }
    }

    @Test
    void cadastroEContaAceitamLocalhost5173() throws Exception {
        String origin = "http://localhost:5173";
        var cadastro = preflight("/auth/cadastrar", origin, "POST", "content-type");
        assertEquals(200, cadastro.statusCode());
        assertEquals(origin, cadastro.headers().firstValue("Access-Control-Allow-Origin").orElseThrow());
        assertEquals("true", cadastro.headers().firstValue("Access-Control-Allow-Credentials").orElseThrow());

        var conta = preflight("/tutores/conta/550e8400-e29b-41d4-a716-446655440000", origin, "PUT", "authorization,content-type");
        assertEquals(200, conta.statusCode());
        assertEquals(origin, conta.headers().firstValue("Access-Control-Allow-Origin").orElseThrow());

        var foto = preflight("/pets/550e8400-e29b-41d4-a716-446655440000/foto", origin, "POST", "authorization,content-type");
        assertEquals(200, foto.statusCode());
        assertEquals(origin, foto.headers().firstValue("Access-Control-Allow-Origin").orElseThrow());
        assertEquals("true", foto.headers().firstValue("Access-Control-Allow-Credentials").orElseThrow());

        var saude = preflight("/tutores/550e8400-e29b-41d4-a716-446655440000/pets/550e8400-e29b-41d4-a716-446655440001", origin, "GET", "authorization");
        assertEquals(200, saude.statusCode());
        assertEquals(origin, saude.headers().firstValue("Access-Control-Allow-Origin").orElseThrow());
    }

    @ParameterizedTest
    @ValueSource(strings = {"http://127.0.0.1:5173", "http://localhost:5174", "http://127.0.0.1:5174", "https://exemplo.invalido"})
    void outrasOrigensContinuamBloqueadas(String origin) throws Exception {
        var response = preflight("/auth/cadastrar", origin, "POST", "content-type");
        assertEquals(403, response.statusCode());
        assertTrue(response.headers().firstValue("Access-Control-Allow-Origin").isEmpty());
        var foto = preflight("/pets/550e8400-e29b-41d4-a716-446655440000/foto", origin, "POST", "authorization,content-type");
        assertEquals(403, foto.statusCode());
        assertTrue(foto.headers().firstValue("Access-Control-Allow-Origin").isEmpty());
    }
}
