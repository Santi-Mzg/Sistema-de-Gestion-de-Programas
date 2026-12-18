package com.santimaszong.Sistema_de_Gestion_de_Programas.util.exception;

/** Mensaje de validación de negocio apto para presentar al usuario. */
public class ValidacionProgramaException extends IllegalArgumentException {
    private final java.util.Map<String,String> errors;
    public ValidacionProgramaException(String mensaje) {
        super(mensaje);
        errors = java.util.Map.of();
    }
    public ValidacionProgramaException(String campo, String mensaje) {
        super(mensaje); errors = java.util.Map.of(campo, mensaje);
    }
    public java.util.Map<String,String> getErrors() { return errors; }
}
