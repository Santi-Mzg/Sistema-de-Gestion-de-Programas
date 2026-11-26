package com.santimaszong.Sistema_de_Gestion_de_Programas.controller;

import tools.jackson.databind.json.JsonMapper;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.auth.LoginRequest;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.programa.EstadoHistoricoResponseDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.programa.ProgramaCargaDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.user.UserResponseDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.EstadoPrograma;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.Rol;
import com.santimaszong.Sistema_de_Gestion_de_Programas.support.IsolatedApplicationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Contratos observables caracterizados con Boot 3 y conservados durante la migración. */
@AutoConfigureMockMvc
class ContratoApiIntegrationTest extends IsolatedApplicationTest {
    @Autowired JsonMapper mapper;
    @Autowired MockMvc mvc;

    @Test
    void conservaLosNombresAdminExistentesYLosCamposNulosDelUsuario() throws Exception {
        UserResponseDTO usuario = new UserResponseDTO();
        usuario.setAdmin(true);
        var json = mapper.readTree(mapper.writeValueAsString(usuario));
        assertThat(json.get("isAdmin").asBoolean()).isTrue();
        assertThat(json.get("admin").asBoolean()).isTrue();
        assertThat(json.has("departamentos")).isTrue();
        assertThat(json.get("departamentos").isNull()).isTrue();
    }

    @Test
    void conservaFechasIsoYNombresCanonicosDelHistorial() throws Exception {
        EstadoHistoricoResponseDTO historial = new EstadoHistoricoResponseDTO();
        historial.setFecha(LocalDateTime.of(2026, 11, 25, 10, 30, 45));
        historial.setEstado(EstadoPrograma.PENDIENTE_DE_DOCENTE);
        historial.setActorRol(Rol.SECRETARIA);
        var json = mapper.readTree(mapper.writeValueAsString(historial));
        assertThat(json.get("fecha").asText()).isEqualTo("2026-11-25T10:30:45");
        assertThat(json.get("estado").asText()).isEqualTo("PENDIENTE_DE_DOCENTE");
        assertThat(json.get("actorRol").asText()).isEqualTo("SECRETARIA");
    }

    @Test
    void conservaAliasDelDocenteYLecturaDeCamposDesconocidos() throws Exception {
        var datos = mapper.readValue("{\"profesorResponsableId\":42,\"campoAdicional\":true}", ProgramaCargaDTO.class);
        assertThat(datos.getDocenteResponsableId()).isEqualTo(42L);
        var json = mapper.readTree(mapper.writeValueAsString(datos));
        assertThat(json.get("docenteResponsableId").asLong()).isEqualTo(42L);
        assertThat(json.has("profesorResponsableId")).isFalse();
        var login = mapper.readValue("{\"legajo\":\"sintetico\",\"password\":\"prueba\",\"extra\":1}", LoginRequest.class);
        assertThat(login.legajo()).isEqualTo("sintetico");
    }

    @Test
    void publicaOpenApiConLosEnumsCompartidosYLosEndpointsActuales() throws Exception {
        var respuesta = mvc.perform(get("/v3/api-docs")).andExpect(status().isOk()).andReturn();
        var api = mapper.readTree(respuesta.getResponse().getContentAsString());
        String archivoContrato = System.getProperty("silabus.contract.output");
        if (archivoContrato != null) {
            var destino = java.nio.file.Path.of(archivoContrato).toAbsolutePath();
            java.nio.file.Files.createDirectories(destino.getParent());
            java.nio.file.Files.writeString(destino, mapper.writerWithDefaultPrettyPrinter().writeValueAsString(api));
        }
        var schemas = api.path("components").path("schemas");
        List<String> roles = new ArrayList<>();
        schemas.path("Rol").path("enum").forEach(n -> roles.add(n.asText()));
        assertThat(roles).containsExactlyInAnyOrderElementsOf(Arrays.stream(Rol.values()).map(Enum::name).toList());
        List<String> estados = new ArrayList<>();
        schemas.path("EstadoPrograma").path("enum").forEach(n -> estados.add(n.asText()));
        assertThat(estados).containsExactlyInAnyOrderElementsOf(Arrays.stream(EstadoPrograma.values()).map(Enum::name).toList());
        assertThat(api.path("paths").has("/api/auth/login")).isTrue();
        assertThat(api.path("paths").has("/api/programas/{id}")).isTrue();
    }

    @Test
    void mantieneHealthPublicoYLosEndpointsPrivadosProtegidos() throws Exception {
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
        mvc.perform(get("/api/auth/me")).andExpect(status().isUnauthorized());
    }
}
