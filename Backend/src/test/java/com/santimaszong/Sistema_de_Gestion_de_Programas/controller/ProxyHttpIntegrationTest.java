package com.santimaszong.Sistema_de_Gestion_de_Programas.controller;

import com.santimaszong.Sistema_de_Gestion_de_Programas.support.IsolatedApplicationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;

/** HTTP real sobre loopback: contratos de despliegue detrás de un proxy X-Forwarded. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.config.location=classpath:application-ci.properties", "spring.profiles.active=ci",
        "server.address=127.0.0.1",
        "server.request.header.forwarded.strategy=framework",
        "server.request.header.forwarded.naming=x-forwarded",
        "server.request.header.forwarded.use-prefix=true"
})
class ProxyHttpIntegrationTest extends IsolatedApplicationTest {
    @LocalServerPort int port;
    @Autowired JsonMapper mapper;
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .timeout(Duration.ofSeconds(15));
    }

    private HttpRequest.Builder proxyRequest(String path) {
        return request(path).header("X-Forwarded-Proto", "https")
                .header("X-Forwarded-Host", "silabus.example.invalid")
                .header("X-Forwarded-Port", "443").header("X-Forwarded-Prefix", "/gestion");
    }

    @Test
    void openApiReconstruyeLaUrlPublicaDelProxy() throws Exception {
        var response = client.send(proxyRequest("/v3/api-docs").GET().build(), HttpResponse.BodyHandlers.ofString());
        assertThat(response.statusCode()).isEqualTo(200);
        var api = mapper.readTree(response.body());
        assertThat(api.path("servers").get(0).path("url").asText()).isEqualTo("https://silabus.example.invalid/gestion");
        assertThat(api.path("paths").has("/api/programas/{id}")).isTrue();
    }

    @Test
    void swaggerRedirigeAlHostPublicoYConservaElPrefijo() throws Exception {
        var response = client.send(proxyRequest("/swagger-ui.html").GET().build(), HttpResponse.BodyHandlers.discarding());
        assertThat(response.statusCode()).isIn(301, 302, 303, 307, 308);
        URI destination = URI.create("https://silabus.example.invalid/gestion/swagger-ui.html")
                .resolve(response.headers().firstValue("Location").orElseThrow());
        assertThat(destination.getScheme()).isEqualTo("https");
        assertThat(destination.getHost()).isEqualTo("silabus.example.invalid");
        assertThat(destination.getPath()).isEqualTo("/gestion/swagger-ui/index.html");
    }

    @Test
    void healthEsPublicoYForwardedNoAutorizaEndpointsPrivados() throws Exception {
        assertThat(client.send(request("/actuator/health").GET().build(), HttpResponse.BodyHandlers.discarding())
                .statusCode()).isEqualTo(200);
        assertThat(client.send(proxyRequest("/api/auth/me").GET().build(), HttpResponse.BodyHandlers.discarding())
                .statusCode()).isEqualTo(401);
    }

    @Test
    void corsConservaOrigenCredencialesYCabecerasDeContexto() throws Exception {
        var response = client.send(request("/api/auth/me").header("Origin", "http://localhost:3000")
                .header("Access-Control-Request-Method", "GET")
                .header("Access-Control-Request-Headers", "X-Rol-Activo,X-Departamento-Activo")
                .method("OPTIONS", HttpRequest.BodyPublishers.noBody()).build(), HttpResponse.BodyHandlers.discarding());
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.headers().firstValue("Access-Control-Allow-Origin")).contains("http://localhost:3000");
        assertThat(response.headers().firstValue("Access-Control-Allow-Credentials")).contains("true");
        assertThat(response.headers().firstValue("Access-Control-Allow-Headers").orElseThrow())
                .containsIgnoringCase("X-Rol-Activo").containsIgnoringCase("X-Departamento-Activo");
    }
}
