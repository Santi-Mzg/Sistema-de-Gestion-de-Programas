package com.santimaszong.Sistema_de_Gestion_de_Programas.services.auth;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.auth.ForgotPasswordRequest;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.auth.ResetPasswordRequest;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.auth.ResendActivationRequest;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.PasswordTokenEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.UsuarioDepartamentoEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.TokenType;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.PasswordTokenRepository;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.EmailService;
import org.apache.commons.codec.digest.DigestUtils;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.auth.LoginRequest;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.user.UserResponseDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.UserEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.mappers.extensions.UserMapper;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.UserRepository;

import jakarta.persistence.EntityNotFoundException;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepo;
    private final PasswordTokenRepository tokenRepository;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final EmailService emailService;
    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;
    private final PasswordTokenRepository tokenRepo;



    public String login(LoginRequest req, HttpServletResponse response) {
        Authentication auth = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        req.legajo(),
                        req.password()
                )
        );

        UserDetails userDetails = (UserDetails) auth.getPrincipal();

        return jwtService.generateToken(userDetails.getUsername());
    }


    public UserResponseDTO me(Authentication authentication) {
        UserDetails userDetails = (UserDetails) authentication.getPrincipal();
        UserEntity user = userRepo.findByLegajoWithDepartamentosActivos(userDetails.getUsername())
                .orElseThrow(() -> new EntityNotFoundException("Usuario autenticado no encontrado"));

        return userMapper.toDTO(user);
    }

    @Transactional
    public void setPassword(ResetPasswordRequest req) {
        if (req.token() == null || req.token().isBlank()) throw enlaceInvalido();
        String hash = DigestUtils.sha256Hex(req.token());
        // Buscar solo el ID evita cargar un token obsoleto antes de adquirir el bloqueo.
        Long userId = tokenRepo.findUserIdByTokenHash(hash).orElseThrow(this::enlaceInvalido);
        UserEntity user = userRepo.findForUpdateById(userId).orElseThrow(this::enlaceInvalido);
        PasswordTokenEntity token = tokenRepo.findByTokenHash(hash).orElseThrow(this::enlaceInvalido);

        if (token.isExpired() || token.isUsed()) throw enlaceInvalido();
        if (token.getType() == TokenType.SET_PASSWORD && (user.isEnabled() || user.getPassword() != null))
            throw enlaceInvalido();

        boolean tieneDepartamentoActivo =
                user.getDepartamentos().stream()
                        .anyMatch(UsuarioDepartamentoEntity::isActivo);

        if (!tieneDepartamentoActivo) {
            throw new IllegalStateException(
                    "El usuario no posee accesos activos al sistema"
            );
        }

        user.setPassword(
                passwordEncoder.encode(req.password())
        );

        if (token.getType() == TokenType.SET_PASSWORD) {
            user.setEnabled(true);
        }

        token.setUsed(true);
        token.setExpiresAt(LocalDateTime.now());

        userRepo.save(user);
    }

    @Transactional
    public void resendActivation(ResendActivationRequest req) {
        if (req.legajo() == null || !req.legajo().trim().matches("\\d+"))
            throw new IllegalStateException("Ingrese un legajo válido.");

        Long userId = userRepo.findIdByLegajo(req.legajo().trim()).orElse(null);
        if (userId == null) return;
        // Mismo bloqueo que al consumir el enlace: serializa activación y reenvíos.
        UserEntity user = userRepo.findForUpdateById(userId).orElse(null);
        if (user == null || user.isEnabled() || user.getPassword() != null) return;

        Set<String> emails = user.getDepartamentos().stream()
                .filter(UsuarioDepartamentoEntity::isActivo)
                .map(UsuarioDepartamentoEntity::getEmail)
                .filter(Objects::nonNull)
                .map(String::trim)
                .filter(email -> !email.isEmpty())
                .collect(Collectors.toSet());
        if (emails.isEmpty()) return;

        tokenRepository.invalidateUnusedByUserIdAndType(userId, TokenType.SET_PASSWORD);
        LocalDateTime now = LocalDateTime.now();
        String rawToken = generateRawToken();
        PasswordTokenEntity token = new PasswordTokenEntity();
        token.setUser(user);
        token.setTokenHash(DigestUtils.sha256Hex(rawToken));
        token.setType(TokenType.SET_PASSWORD);
        token.setCreatedAt(now);
        token.setExpiresAt(now.plusHours(1));
        token.setUsed(false);
        tokenRepository.save(token);

        for (String email : emails) emailService.sendEmailNuevoUsuario(email, rawToken);
    }

    private IllegalStateException enlaceInvalido() {
        return new IllegalStateException("El enlace no es válido, venció o ya fue utilizado.");
    }

    @Transactional
    public void forgotPassword(ForgotPasswordRequest req) {
        if (req.legajo() == null || !req.legajo().trim().matches("[0-9]+"))
            throw new com.santimaszong.Sistema_de_Gestion_de_Programas.util.exception.ValidacionFormularioException(
                    java.util.Map.of("legajo", "Ingrese un legajo válido, solo con números"));
        UserEntity user = userRepo.findByLegajoWithDepartamentosActivos(req.legajo().trim())
                .orElseThrow(() -> new EntityNotFoundException("Usuario no encontrado"));

        if (!user.isEnabled()) {
            throw new IllegalStateException(
                    "El usuario no posee accesos activos al sistema"
            );
        }

        Set<String> emails = user.getDepartamentos().stream()
                .filter(UsuarioDepartamentoEntity::isActivo)
                .map(UsuarioDepartamentoEntity::getEmail)
                .collect(Collectors.toSet());


        PasswordTokenEntity token = new PasswordTokenEntity();
        token.setUser(user);
        String rawToken = generateRawToken();
        String hashedToken = DigestUtils.sha256Hex(rawToken);
        token.setTokenHash(hashedToken);
        token.setType(TokenType.RESET_PASSWORD);
        token.setCreatedAt(LocalDateTime.now());
        token.setExpiresAt(LocalDateTime.now().plusHours(1));
        token.setUsed(false);

        tokenRepository.save(token);

        for(String e : emails){
            emailService.sendEmailRecuperarPassword(e, rawToken);
        }
    }

    public String generateRawToken() {
        SecureRandom random = new SecureRandom();
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

}
