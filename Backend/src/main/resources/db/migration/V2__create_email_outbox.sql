-- M2: ejecutar de forma revisada antes de desplegar el backend con outbox.
-- No modifica programas ni datos existentes. No contiene credenciales ni cuerpos de correo.
CREATE TABLE IF NOT EXISTS email_outbox (
    id VARCHAR(36) PRIMARY KEY,
    recipient VARCHAR(320) NOT NULL,
    subject VARCHAR(500) NOT NULL,
    encrypted_html TEXT,
    status VARCHAR(16) NOT NULL,
    attempts INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    next_attempt_at TIMESTAMP WITH TIME ZONE NOT NULL,
    lease_id VARCHAR(36),
    locked_until TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    last_error_code VARCHAR(40),
    CONSTRAINT ck_email_outbox_status CHECK (status IN ('PENDING', 'PROCESSING', 'SENT', 'FAILED', 'EXPIRED')),
    CONSTRAINT ck_email_outbox_attempts CHECK (attempts >= 0)
);
CREATE INDEX IF NOT EXISTS idx_email_outbox_due ON email_outbox (status, next_attempt_at, created_at);
CREATE INDEX IF NOT EXISTS idx_email_outbox_lease ON email_outbox (status, locked_until);
CREATE INDEX IF NOT EXISTS idx_email_outbox_retention ON email_outbox (completed_at);
