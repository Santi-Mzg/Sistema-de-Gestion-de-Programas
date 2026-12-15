package com.santimaszong.Sistema_de_Gestion_de_Programas.controller;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.auth.ResendActivationRequest;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.auth.AuthService;
import com.santimaszong.Sistema_de_Gestion_de_Programas.util.exception.GlobalExceptionHandler;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** HTTP aislado: no inicia Spring Boot, seeders ni integraciones. */
class AuthActivationControllerTest {
    private final AuthService service = mock(AuthService.class);
    private MockMvc mvc;

    @BeforeEach
    void prepare() {
        mvc = MockMvcBuilders.standaloneSetup(new AuthController(service))
                .setControllerAdvice(new GlobalExceptionHandler()).build();
    }

    @Test
    void requestReturnsGenericMessageWithoutTokenOrEmail() throws Exception {
        mvc.perform(post("/api/auth/resend-activation").contentType(MediaType.APPLICATION_JSON).content("{\"legajo\":\"100\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Si la cuenta está pendiente de activación y tiene un acceso activo, recibirá un nuevo enlace en sus correos registrados."))
                .andExpect(jsonPath("$.token").doesNotExist())
                .andExpect(jsonPath("$.email").doesNotExist());
        verify(service).resendActivation(new ResendActivationRequest("100"));
    }

    @Test
    void invalidInputReturnsError() throws Exception {
        doThrow(new IllegalStateException("Ingrese un legajo válido."))
                .when(service).resendActivation(new ResendActivationRequest("abc"));
        mvc.perform(post("/api/auth/resend-activation").contentType(MediaType.APPLICATION_JSON).content("{\"legajo\":\"abc\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void invalidActivationDoesNotReportSuccess() throws Exception {
        doThrow(new IllegalStateException("El enlace no es válido, venció o ya fue utilizado."))
                .when(service).setPassword(any());
        mvc.perform(post("/api/auth/set-password").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"vencido-sintetico\",\"password\":\"dato-sintetico\"}"))
                .andExpect(status().isBadRequest());
    }
}
