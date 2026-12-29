package com.santimaszong.Sistema_de_Gestion_de_Programas.services;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.user.UserCreateDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.user.UserResponseDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.UserEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.UsuarioDepartamentoEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.mappers.extensions.UserMapper;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.PasswordTokenRepository;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.UserRepository;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.auth.AuthService;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.EmailService;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.impl.UserServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

/** Solo objetos y repositorios simulados; no inicia Spring, base ni correo. */
class UserUpdateServiceTest {
    private final UserRepository users = mock(UserRepository.class);
    private final UsuarioDepartamentoService departments = mock(UsuarioDepartamentoService.class);
    private final PasswordEncoder encoder = mock(PasswordEncoder.class);
    private final EmailService email = mock(EmailService.class);
    private final UserMapper mapper = mock(UserMapper.class);
    private final UserServiceImpl service = new UserServiceImpl(users, mock(PasswordTokenRepository.class),
            mock(AuthService.class), departments, email, mock(ProgramaService.class), mapper, encoder, mock(com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.AreaRepository.class));
    private UserEntity user;
    private UsuarioDepartamentoEntity selectedDepartment;
    private UsuarioDepartamentoEntity otherDepartment;

    @BeforeEach
    void prepare() {
        user = new UserEntity();
        user.setId(7L);
        user.setNombre("Ana");
        user.setApellido("Prueba");
        user.setLegajo("100");
        user.setPassword("hash-anterior-sintetico");
        selectedDepartment = new UsuarioDepartamentoEntity();
        selectedDepartment.setUsuario(user);
        selectedDepartment.setActivo(true);
        selectedDepartment.setEmail("actual@example.invalid");
        otherDepartment = new UsuarioDepartamentoEntity();
        otherDepartment.setUsuario(user);
        otherDepartment.setActivo(true);
        otherDepartment.setEmail("otro@example.invalid");
        user.getDepartamentos().add(selectedDepartment);
        user.getDepartamentos().add(otherDepartment);
        when(users.findById(7L)).thenReturn(Optional.of(user));
        when(users.save(user)).thenReturn(user);
        when(mapper.toDTO(user)).thenReturn(mock(UserResponseDTO.class));
        when(departments.findByUsuarioIdAndDepartamentoId(7L, 3L)).thenReturn(selectedDepartment);
    }

    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = {"   ", "\t\r\n"})
    void emptyOrMissingPasswordPreservesExistingHashWhileEditingData(String password) {
        UserCreateDTO request = new UserCreateDTO();
        request.setNombre("Ana editada");
        request.setEmail("nuevo@example.invalid");
        request.setPassword(password);
        service.updateUser(7L, 3L, request);
        assertThat(user.getPassword()).isEqualTo("hash-anterior-sintetico");
        assertThat(user.getNombre()).isEqualTo("Ana editada");
        assertThat(selectedDepartment.getEmail()).isEqualTo("nuevo@example.invalid");
        assertThat(otherDepartment.getEmail()).isEqualTo("otro@example.invalid");
        verifyNoInteractions(encoder, email);
        verify(users).save(user);
    }

    @ParameterizedTest
    @ValueSource(strings = {"Ab1!xyz", "sintetica1!", "SINTETICA1!", "Sintetica!!", "Sintetica12"})
    void rejectsPasswordsMissingAnyRegistrationRequirementBeforeChangingData(String password) {
        UserCreateDTO request = new UserCreateDTO();
        request.setNombre("No debe guardarse");
        request.setPassword(password);
        assertThatThrownBy(() -> service.updateUser(7L, 3L, request)).isInstanceOf(IllegalStateException.class);
        assertThat(user.getNombre()).isEqualTo("Ana");
        assertThat(user.getPassword()).isEqualTo("hash-anterior-sintetico");
        verifyNoInteractions(encoder, email);
        verify(users, never()).save(any());
    }

    @ParameterizedTest
    @ValueSource(strings = {"Dato123!", "  Dato123!  ", "Aa1!😀😀"})
    void acceptsValidNewPasswordAndEncodesExactlyTheProvidedValue(String password) {
        when(encoder.encode(password)).thenReturn("hash-nuevo-sintetico");
        UserCreateDTO request = new UserCreateDTO();
        request.setPassword(password);
        service.updateUser(7L, 3L, request);
        verify(encoder).encode(password);
        assertThat(user.getPassword()).isEqualTo("hash-nuevo-sintetico");
        assertThat(user.getNombre()).isEqualTo("Ana");
        assertThat(selectedDepartment.getEmail()).isEqualTo("actual@example.invalid");
        assertThat(otherDepartment.getEmail()).isEqualTo("otro@example.invalid");
        verifyNoInteractions(email);
    }

    @Test
    void personalDataRemainGlobalAndEmailChangesOnlyInSelectedDepartment() {
        UserCreateDTO request = new UserCreateDTO();
        request.setNombre("Nombre nuevo");
        request.setApellido("Apellido nuevo");
        request.setLegajo("101");
        request.setEmail("nuevo@example.invalid");
        service.updateUser(7L, 3L, request);
        for (UsuarioDepartamentoEntity department : user.getDepartamentos()) {
            assertThat(department.getUsuario().getNombre()).isEqualTo("Nombre nuevo");
            assertThat(department.getUsuario().getApellido()).isEqualTo("Apellido nuevo");
            assertThat(department.getUsuario().getLegajo()).isEqualTo("101");
        }
        assertThat(selectedDepartment.getEmail()).isEqualTo("nuevo@example.invalid");
        assertThat(otherDepartment.getEmail()).isEqualTo("otro@example.invalid");
        assertThat(user.getPassword()).isEqualTo("hash-anterior-sintetico");
        verifyNoInteractions(encoder, email);
    }
}
