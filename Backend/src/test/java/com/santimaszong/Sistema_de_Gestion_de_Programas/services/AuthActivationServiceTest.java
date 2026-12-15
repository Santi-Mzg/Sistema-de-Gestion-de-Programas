package com.santimaszong.Sistema_de_Gestion_de_Programas.services;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.auth.ResendActivationRequest;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.auth.ResetPasswordRequest;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.PasswordTokenEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.UserEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.UsuarioDepartamentoEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.TokenType;
import com.santimaszong.Sistema_de_Gestion_de_Programas.mappers.extensions.UserMapper;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.PasswordTokenRepository;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.UserRepository;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.auth.AuthService;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.auth.JwtService;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.EmailService;
import org.apache.commons.codec.digest.DigestUtils;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

/** Pruebas sin contexto Spring, base de datos ni proveedor de correo. */
class AuthActivationServiceTest {
    private final UserRepository users = mock(UserRepository.class);
    private final PasswordTokenRepository tokens = mock(PasswordTokenRepository.class);
    private final EmailService email = mock(EmailService.class);
    private final PasswordEncoder encoder = mock(PasswordEncoder.class);
    private final AuthService service = new AuthService(users, tokens, mock(AuthenticationManager.class),
            mock(JwtService.class), email, mock(UserMapper.class), encoder, tokens);
    private final Map<String, PasswordTokenEntity> storedTokens = new HashMap<>();
    private UserEntity user;

    @BeforeEach
    void prepare() {
        user = new UserEntity();
        user.setId(1L);
        user.setLegajo("100");
        user.setEnabled(false);
        addDepartment(true, "persona@example.invalid");
        when(users.findIdByLegajo("100")).thenReturn(Optional.of(1L));
        when(users.findForUpdateById(1L)).thenReturn(Optional.of(user));
        when(tokens.findUserIdByTokenHash(anyString())).thenAnswer(invocation ->
                storedTokens.containsKey(invocation.getArgument(0)) ? Optional.of(1L) : Optional.empty());
        when(tokens.findByTokenHash(anyString())).thenAnswer(invocation ->
                Optional.ofNullable(storedTokens.get(invocation.getArgument(0))));
        when(tokens.save(any(PasswordTokenEntity.class))).thenAnswer(invocation -> {
            PasswordTokenEntity token = invocation.getArgument(0);
            storedTokens.put(token.getTokenHash(), token);
            return token;
        });
        when(tokens.invalidateUnusedByUserIdAndType(eq(1L), any(TokenType.class))).thenAnswer(invocation -> {
            TokenType type = invocation.getArgument(1);
            int count = 0;
            for (PasswordTokenEntity token : storedTokens.values()) {
                if (token.getType() == type && !token.isUsed()) {
                    token.setUsed(true);
                    count++;
                }
            }
            return count;
        });
        when(encoder.encode("dato-sintetico")).thenReturn("hash-sintetico");
    }

    private void addDepartment(boolean active, String address) {
        UsuarioDepartamentoEntity department = new UsuarioDepartamentoEntity();
        department.setActivo(active);
        department.setEmail(address);
        user.getDepartamentos().add(department);
    }

    private PasswordTokenEntity token(String raw, TokenType type, LocalDateTime expiresAt) {
        PasswordTokenEntity token = new PasswordTokenEntity();
        token.setUser(user);
        token.setTokenHash(DigestUtils.sha256Hex(raw));
        token.setType(type);
        token.setCreatedAt(LocalDateTime.now().minusHours(2));
        token.setExpiresAt(expiresAt);
        storedTokens.put(token.getTokenHash(), token);
        return token;
    }

    @Test
    void resendReplacesActivationOnlyAndNewLinkActivatesExactlyOnce() {
        PasswordTokenEntity previous = token("activacion-anterior", TokenType.SET_PASSWORD, LocalDateTime.now().plusMinutes(5));
        PasswordTokenEntity reset = token("recuperacion-independiente", TokenType.RESET_PASSWORD, LocalDateTime.now().plusMinutes(5));
        addDepartment(true, "persona@example.invalid");
        addDepartment(false, "inactivo@example.invalid");
        LocalDateTime before = LocalDateTime.now();

        service.resendActivation(new ResendActivationRequest(" 100 "));

        ArgumentCaptor<String> rawLink = ArgumentCaptor.forClass(String.class);
        verify(email).sendEmailNuevoUsuario(eq("persona@example.invalid"), rawLink.capture());
        verifyNoMoreInteractions(email);
        PasswordTokenEntity replacement = storedTokens.get(DigestUtils.sha256Hex(rawLink.getValue()));
        assertThat(replacement).isNotNull();
        assertThat(replacement.getCreatedAt()).isBetween(before, LocalDateTime.now());
        assertThat(replacement.getExpiresAt()).isEqualTo(replacement.getCreatedAt().plusHours(1));
        assertThat(replacement.getType()).isEqualTo(TokenType.SET_PASSWORD);
        assertThat(replacement.isUsed()).isFalse();
        assertThat(user.isEnabled()).isFalse();
        assertThat(user.getPassword()).isNull();
        assertThat(previous.isUsed()).isTrue();
        assertThat(reset.isUsed()).isFalse();
        assertThatThrownBy(() -> service.setPassword(new ResetPasswordRequest("activacion-anterior", "dato-sintetico")))
                .isInstanceOf(IllegalStateException.class);

        service.setPassword(new ResetPasswordRequest(rawLink.getValue(), "dato-sintetico"));
        assertThat(user.isEnabled()).isTrue();
        assertThat(user.getPassword()).isEqualTo("hash-sintetico");
        assertThat(replacement.isUsed()).isTrue();
        assertThatThrownBy(() -> service.setPassword(new ResetPasswordRequest(rawLink.getValue(), "dato-sintetico")))
                .isInstanceOf(IllegalStateException.class);
        verify(encoder, times(1)).encode(anyString());
    }

    @Test
    void expiredLinkDoesNotChangePasswordOrActivate() {
        token("vencido", TokenType.SET_PASSWORD, LocalDateTime.now().minusSeconds(1));
        assertThatThrownBy(() -> service.setPassword(new ResetPasswordRequest("vencido", "dato-sintetico")))
                .isInstanceOf(IllegalStateException.class);
        assertThat(user.isEnabled()).isFalse();
        assertThat(user.getPassword()).isNull();
        verifyNoInteractions(encoder);
        verify(users, never()).save(any());
    }

    @Test
    void unknownAndMissingLinksAreRejected() {
        assertThatThrownBy(() -> service.setPassword(new ResetPasswordRequest("inexistente", "dato-sintetico")))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> service.setPassword(new ResetPasswordRequest(null, "dato-sintetico")))
                .isInstanceOf(IllegalStateException.class);
        verifyNoInteractions(encoder);
    }

    @Test
    void usedLinkDoesNotActivate() {
        token("utilizado", TokenType.SET_PASSWORD, LocalDateTime.now().plusMinutes(5)).setUsed(true);
        assertThatThrownBy(() -> service.setPassword(new ResetPasswordRequest("utilizado", "dato-sintetico")))
                .isInstanceOf(IllegalStateException.class);
        assertThat(user.isEnabled()).isFalse();
        verifyNoInteractions(encoder);
    }

    @Test
    void resendDoesNothingForUnknownAccount() {
        service.resendActivation(new ResendActivationRequest("999"));
        verify(users, never()).findForUpdateById(any());
        verifyNoInteractions(email);
        verify(tokens, never()).save(any());
    }

    @Test
    void enabledAccountAndEstablishedPasswordArePreserved() {
        user.setEnabled(true);
        user.setPassword("hash-existente");
        service.resendActivation(new ResendActivationRequest("100"));
        token("activacion-sobrante", TokenType.SET_PASSWORD, LocalDateTime.now().plusMinutes(5));
        assertThatThrownBy(() -> service.setPassword(new ResetPasswordRequest("activacion-sobrante", "dato-sintetico")))
                .isInstanceOf(IllegalStateException.class);
        assertThat(user.getPassword()).isEqualTo("hash-existente");
        verifyNoInteractions(email, encoder);
        verify(tokens, never()).save(any());
    }

    @Test
    void disabledAccountWithEstablishedPasswordDoesNotReceiveActivation() {
        user.setPassword("hash-existente");
        service.resendActivation(new ResendActivationRequest("100"));
        assertThat(user.isEnabled()).isFalse();
        assertThat(user.getPassword()).isEqualTo("hash-existente");
        verifyNoInteractions(email);
        verify(tokens, never()).save(any());
    }

    @Test
    void noActiveDepartmentOrNoRegisteredEmailDoesNotIssueLink() {
        user.getDepartamentos().forEach(department -> department.setActivo(false));
        service.resendActivation(new ResendActivationRequest("100"));
        addDepartment(true, " ");
        addDepartment(true, null);
        service.resendActivation(new ResendActivationRequest("100"));
        verifyNoInteractions(email);
        verify(tokens, never()).save(any());
    }

    @Test
    void newResendInvalidatesPreviousResend() {
        service.resendActivation(new ResendActivationRequest("100"));
        service.resendActivation(new ResendActivationRequest("100"));
        ArgumentCaptor<String> rawLinks = ArgumentCaptor.forClass(String.class);
        verify(email, times(2)).sendEmailNuevoUsuario(anyString(), rawLinks.capture());
        assertThat(storedTokens.get(DigestUtils.sha256Hex(rawLinks.getAllValues().get(0))).isUsed()).isTrue();
        assertThat(storedTokens.get(DigestUtils.sha256Hex(rawLinks.getAllValues().get(1))).isUsed()).isFalse();
    }

    @Test
    void invalidLegajoIsRejectedWithoutRepositoryAccess() {
        clearInvocations(users, tokens);
        assertThatThrownBy(() -> service.resendActivation(new ResendActivationRequest(" "))).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> service.resendActivation(new ResendActivationRequest("abc"))).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> service.resendActivation(new ResendActivationRequest(null))).isInstanceOf(IllegalStateException.class);
        verifyNoInteractions(users, email);
    }

    @Test
    void normalResetStillChangesPasswordOfEnabledAccount() {
        user.setEnabled(true);
        user.setPassword("hash-existente");
        token("recuperacion", TokenType.RESET_PASSWORD, LocalDateTime.now().plusMinutes(5));
        service.setPassword(new ResetPasswordRequest("recuperacion", "dato-sintetico"));
        assertThat(user.isEnabled()).isTrue();
        assertThat(user.getPassword()).isEqualTo("hash-sintetico");
        verify(tokens, never()).invalidateUnusedByUserIdAndType(anyLong(), any());
    }
}
