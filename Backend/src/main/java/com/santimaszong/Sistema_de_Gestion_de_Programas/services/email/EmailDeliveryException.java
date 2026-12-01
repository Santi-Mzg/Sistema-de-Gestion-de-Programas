package com.santimaszong.Sistema_de_Gestion_de_Programas.services.email;

/** Clasificación sin cuerpo de respuesta, destinatarios ni credenciales del proveedor. */
public class EmailDeliveryException extends RuntimeException {
    private final boolean retryable;
    private final String code;
    public EmailDeliveryException(boolean retryable, String code) {
        super("El proveedor de correo no confirmó el envío"); this.code = code; this.retryable = retryable;
    }
    public boolean isRetryable() { return retryable; }
    public String getCode() { return code; }
}
