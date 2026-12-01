package com.santimaszong.Sistema_de_Gestion_de_Programas.services.email;

import com.santimaszong.Sistema_de_Gestion_de_Programas.config.EmailOutboxScheduling;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.programa.ProgramaCargaDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.ProgramaWorkflowService;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.outbox.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.providers.ResendEmailSender;
import com.santimaszong.Sistema_de_Gestion_de_Programas.support.IsolatedApplicationTest;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicReference;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** Ejecutado con H2 y con PostgreSQL descartable; ningún envío utiliza red. */
class EmailOutboxIntegrationTest extends IsolatedApplicationTest {
    @Autowired EmailOutboxService queue;
    @Autowired EmailOutboxRepository repository;
    @Autowired EmailOutboxStore store;
    @Autowired EmailOutboxDispatcher dispatcher;
    @Autowired EmailOutboxCipher cipher;
    @Autowired EmailOutboxProperties properties;
    @Autowired EmailService emailService;
    @Autowired ResendEmailSender sender;
    @Autowired ProgramaWorkflowService workflow;
    @Autowired ProgramaRepository programs;
    @Autowired EntityManager em;
    @Autowired PlatformTransactionManager transactionManager;
    @Autowired ApplicationContext context;
    @MockitoBean(name = "emailOutboxClock") Clock clock;
    private final AtomicReference<Instant> now = new AtomicReference<>();
    private TransactionTemplate tx;

    @BeforeEach void prepare() {
        now.set(Instant.parse("2026-11-26T12:00:00Z"));
        when(clock.instant()).thenAnswer(invocation -> now.get());
        tx = new TransactionTemplate(transactionManager);
        repository.deleteAll();
    }

    @Test void rollbackDescartaProgramaYCorreoEnLaMismaTransaccion() {
        AtomicReference<Long> programId = new AtomicReference<>();
        assertThatThrownBy(() -> tx.executeWithoutResult(status -> {
            programId.set(createProgram().getId());
            em.flush();
            assertThat(repository.count()).isEqualTo(1);
            throw new IllegalStateException("Rollback sintético");
        })).isInstanceOf(IllegalStateException.class);
        assertThat(programs.existsById(programId.get())).isFalse();
        assertThat(repository.count()).isZero();
        verifyNoInteractions(sender);
    }

    @Test void programaConfirmadoSobreviveFallaDelProveedorYSoloSeEnviaTrasCommit() {
        Long id = tx.execute(status -> {
            ProgramaEntity program = createProgram();
            em.flush();
            assertThat(dispatcher.dispatchOne()).isFalse();
            verifyNoInteractions(sender);
            return program.getId();
        });
        doAnswer(invocation -> {
            assertThat(TransactionSynchronizationManager.isActualTransactionActive()).isFalse();
            throw new EmailDeliveryException(true, "HTTP_429");
        }).when(sender).sendHtmlEmail(anyString(), anyString(), anyString(), anyString());
        assertThat(dispatcher.dispatchOne()).isTrue();
        assertThat(programs.findById(id).orElseThrow().getEstadoActual())
                .isEqualTo(EstadoPrograma.PENDIENTE_DE_SECRETARIA_INICIAL);
        assertThat(only().getStatus()).isEqualTo(EmailOutboxStatus.PENDING);
        assertThat(only().getLastErrorCode()).isEqualTo("HTTP_429");
        assertThat(only().getNextAttemptAt()).isEqualTo(now.get().plusSeconds(60));
    }

    @Test void reintentoPersisteYConservaClaveIdempotenteAlRecrearDispatcher() {
        queue.enqueue("persona@example.invalid", "Asunto", "Cuerpo");
        String id = only().getId();
        doThrow(new EmailDeliveryException(true, "HTTP_503")).doNothing()
                .when(sender).sendHtmlEmail(anyString(), anyString(), anyString(), anyString());
        dispatcher.dispatchOne();
        assertThat(dispatcher.dispatchOne()).isFalse();
        now.set(now.get().plusSeconds(61));
        var restarted = new EmailOutboxDispatcher(store, cipher, sender, properties, clock);
        assertThat(restarted.dispatchOne()).isTrue();
        verify(sender, times(2)).sendHtmlEmail("persona@example.invalid", "Asunto", "Cuerpo", "silabus-outbox/" + id);
        assertThat(only().getStatus()).isEqualTo(EmailOutboxStatus.SENT);
        assertThat(only().getAttempts()).isEqualTo(2);
        assertThat(only().getEncryptedHtml()).isNull();
        assertThat(only().getCompletedAt()).isEqualTo(now.get());
    }

    @Test void reservaVencidaSeRecuperaYConfirmacionAnteriorNoSobrescribe() {
        queue.enqueue("persona@example.invalid", "Asunto", "Cuerpo");
        var first = store.claimNext().orElseThrow();
        assertThat(store.claimNext()).isEmpty();
        now.set(now.get().plus(properties.leaseDuration()).plusSeconds(1));
        var second = store.claimNext().orElseThrow();
        assertThat(second.id()).isEqualTo(first.id());
        assertThat(second.leaseId()).isNotEqualTo(first.leaseId());
        assertThat(second.attempts()).isEqualTo(2);
        assertThat(store.sent(first)).isFalse();
        assertThat(store.failed(first, false, "HTTP_422")).isFalse();
        assertThat(only().getStatus()).isEqualTo(EmailOutboxStatus.PROCESSING);
        assertThat(store.sent(second)).isTrue();
    }

    @Test void workersConcurrentesNoReservanElMismoCorreo() throws Exception {
        for (int i = 0; i < 4; i++) queue.enqueue("persona@example.invalid", "Asunto " + i, "Cuerpo");
        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch start = new CountDownLatch(1);
        try {
            Callable<Optional<EmailOutboxStore.Claim>> claim = () -> {
                if (!start.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Sin inicio concurrente");
                return store.claimNext();
            };
            Future<Optional<EmailOutboxStore.Claim>> first = executor.submit(claim);
            Future<Optional<EmailOutboxStore.Claim>> second = executor.submit(claim);
            start.countDown();
            List<String> claimed = new ArrayList<>();
            first.get(10, TimeUnit.SECONDS).ifPresent(c -> claimed.add(c.id()));
            second.get(10, TimeUnit.SECONDS).ifPresent(c -> claimed.add(c.id()));
            assertThat(claimed).isNotEmpty().doesNotHaveDuplicates();
            // SKIP LOCKED puede devolver vacío mientras el otro worker reserva una fila.
            // Al liberar las transacciones, todos los pendientes deben seguir siendo recuperables una sola vez.
            Optional<EmailOutboxStore.Claim> next;
            while ((next = store.claimNext()).isPresent()) claimed.add(next.get().id());
            assertThat(claimed).hasSize(4).doesNotHaveDuplicates();
            assertThat(repository.findAll()).allSatisfy(e -> assertThat(e.getAttempts()).isEqualTo(1));
        } finally { executor.shutdownNow(); }
    }

    @Test void proveedorLentoNoMantieneUnaTransaccionNiBloqueaOtraReserva() throws Exception {
        queue.enqueue("persona@example.invalid", "Asunto", "Cuerpo");
        CountDownLatch sending = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        doAnswer(invocation -> {
            assertThat(TransactionSynchronizationManager.isActualTransactionActive()).isFalse();
            sending.countDown();
            if (!release.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Sin liberación");
            return null;
        }).when(sender).sendHtmlEmail(anyString(), anyString(), anyString(), anyString());
        ExecutorService executor = Executors.newSingleThreadExecutor();
        try {
            Future<Boolean> result = executor.submit(dispatcher::dispatchOne);
            assertThat(sending.await(10, TimeUnit.SECONDS)).isTrue();
            assertThat(store.claimNext()).isEmpty();
            release.countDown();
            assertThat(result.get(10, TimeUnit.SECONDS)).isTrue();
        } finally { release.countDown(); executor.shutdownNow(); }
        verify(sender).sendHtmlEmail(anyString(), anyString(), anyString(), anyString());
    }

    @Test void fallaPermanenteNoSeReintentaYEliminaContenido() {
        queue.enqueue("persona@example.invalid", "Asunto", "Cuerpo");
        doThrow(new EmailDeliveryException(false, "HTTP_422"))
                .when(sender).sendHtmlEmail(anyString(), anyString(), anyString(), anyString());
        dispatcher.dispatchBatch();
        assertThat(only().getStatus()).isEqualTo(EmailOutboxStatus.FAILED);
        assertThat(only().getEncryptedHtml()).isNull();
        assertThat(only().getLastErrorCode()).isEqualTo("HTTP_422");
        now.set(now.get().plusSeconds(3600));
        dispatcher.dispatchBatch();
        verify(sender).sendHtmlEmail(anyString(), anyString(), anyString(), anyString());
    }

    @Test void limiteDeIntentosEsFinitoConBackoffAcotado() {
        queue.enqueue("persona@example.invalid", "Asunto", "Cuerpo");
        doThrow(new RuntimeException("Respuesta privada que no debe guardarse"))
                .when(sender).sendHtmlEmail(anyString(), anyString(), anyString(), anyString());
        for (int attempt = 1; attempt <= properties.maxAttempts(); attempt++) {
            assertThat(dispatcher.dispatchOne()).isTrue();
            EmailOutboxEntity entry = only();
            assertThat(entry.getAttempts()).isEqualTo(attempt);
            assertThat(entry.getLastErrorCode()).isEqualTo("PROVIDER_UNAVAILABLE");
            if (attempt < properties.maxAttempts()) {
                assertThat(Duration.between(now.get(), entry.getNextAttemptAt())).isEqualTo(properties.retryDelay(attempt));
                now.set(entry.getNextAttemptAt());
            }
        }
        assertThat(only().getStatus()).isEqualTo(EmailOutboxStatus.FAILED);
        assertThat(only().getEncryptedHtml()).isNull();
        assertThat(dispatcher.dispatchOne()).isFalse();
        verify(sender, times(properties.maxAttempts())).sendHtmlEmail(anyString(), anyString(), anyString(), anyString());
    }

    @Test void ultimoIntentoInterrumpidoNoSeRepiteInfinitamente() {
        queue.enqueue("persona@example.invalid", "Asunto", "Cuerpo");
        tx.executeWithoutResult(status -> {
            EmailOutboxEntity entry = repository.findAll().getFirst();
            entry.setAttempts(properties.maxAttempts());
            entry.setStatus(EmailOutboxStatus.PROCESSING);
            entry.setLeaseId(UUID.randomUUID().toString());
            entry.setLockedUntil(now.get().minusSeconds(1));
        });
        assertThat(dispatcher.dispatchOne()).isFalse();
        assertThat(only().getStatus()).isEqualTo(EmailOutboxStatus.FAILED);
        assertThat(only().getLastErrorCode()).isEqualTo("MAX_ATTEMPTS");
        assertThat(only().getEncryptedHtml()).isNull();
        verifyNoInteractions(sender);
    }

    @Test void tokensQuedanCifradosYNoSeEnvianTrasVencerLaVentana() {
        String token = "token-sintetico-no-real";
        emailService.sendEmailRecuperarPassword("persona@example.invalid", token);
        EmailOutboxEntity entry = only();
        assertThat(entry.getEncryptedHtml()).doesNotContain(token);
        assertThat(cipher.decrypt(entry.getId(), entry.getRecipient(), entry.getSubject(), entry.getEncryptedHtml())).contains(token);
        assertThat(entry.getExpiresAt()).isEqualTo(now.get().plus(properties.accessLinkTtl()));
        now.set(entry.getExpiresAt());
        dispatcher.dispatchBatch();
        assertThat(only().getStatus()).isEqualTo(EmailOutboxStatus.EXPIRED);
        assertThat(only().getEncryptedHtml()).isNull();
        verifyNoInteractions(sender);
    }

    @Test void corrupcionDelContenidoNoLlegaAlProveedor() {
        queue.enqueue("persona@example.invalid", "Asunto", "Cuerpo");
        tx.executeWithoutResult(status -> repository.findAll().getFirst().setSubject("Asunto alterado"));
        dispatcher.dispatchOne();
        assertThat(only().getStatus()).isEqualTo(EmailOutboxStatus.FAILED);
        assertThat(only().getLastErrorCode()).isEqualTo("PAYLOAD_INVALID");
        assertThat(only().getEncryptedHtml()).isNull();
        verifyNoInteractions(sender);
    }

    @Test void mantenimientoNoTocaReservasVigentesYLimpiaSoloHistorialVencido() {
        queue.enqueueAccessLink("persona@example.invalid", "Acceso", "Token sintético");
        var claim = store.claimNext().orElseThrow();
        tx.executeWithoutResult(status -> repository.findById(claim.id()).orElseThrow().setExpiresAt(now.get().minusSeconds(1)));
        store.maintain();
        assertThat(only().getStatus()).isEqualTo(EmailOutboxStatus.PROCESSING);
        now.set(now.get().plus(properties.leaseDuration()).plusSeconds(1));
        store.maintain();
        assertThat(only().getStatus()).isEqualTo(EmailOutboxStatus.EXPIRED);
        now.set(now.get().plus(properties.retention()).plusSeconds(1));
        queue.enqueue("otra@example.invalid", "Pendiente nuevo", "Cuerpo");
        store.maintain();
        assertThat(repository.findAll()).singleElement().extracting(EmailOutboxEntity::getStatus).isEqualTo(EmailOutboxStatus.PENDING);
    }

    @Test void schedulerEstaAusenteEnElPerfilCi() {
        assertThat(context.getBeansOfType(EmailOutboxScheduling.class)).isEmpty();
        verifyNoInteractions(sender);
    }

    private EmailOutboxEntity only() { return repository.findAll().getFirst(); }

    private ProgramaEntity createProgram() {
        String unique = UUID.randomUUID().toString();
        DepartamentoEntity department = new DepartamentoEntity();
        department.setNombre("Departamento " + unique); department.setDireccion("Dirección sintética");
        department.setTelefono("000"); department.setEmail(unique + "@example.invalid"); em.persist(department);
        UserEntity user = new UserEntity(); user.setNombre("Usuario"); user.setApellido("Sintético");
        user.setLegajo(unique); user.setEnabled(true); em.persist(user);
        UsuarioDepartamentoEntity member = new UsuarioDepartamentoEntity();
        member.setUsuario(user); member.setDepartamento(department); member.setEmail(unique + "@example.invalid");
        member.getRoles().addAll(EnumSet.allOf(Rol.class)); em.persist(member); department.getUsuarios().add(member);
        AreaEntity area = new AreaEntity(); area.setNombre("Área sintética"); area.setDepartamento(department); em.persist(area);
        MateriaEntity subject = new MateriaEntity(); subject.setCodigo(unique); subject.setNombre("Materia sintética");
        subject.setArea(area); subject.setDepartamento(department); em.persist(subject); em.flush();
        ProgramaCargaDTO input = new ProgramaCargaDTO(); input.setMateriaId(subject.getId());
        input.setDocenteResponsableId(user.getId()); input.setCantidadSemanas(16); input.setCargaHorariaSemanal(4); input.setCreditos(6);
        return workflow.crear(department.getId(), input, user);
    }
}
