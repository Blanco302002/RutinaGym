package com.rutinagym.comun;

import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.validation.method.ParameterErrors;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/** Todos los errores salen como ProblemDetail (RFC 9457), con mensajes en castellano. */
@RestControllerAdvice
public class ManejadorDeErrores extends ResponseEntityExceptionHandler {

  @ExceptionHandler(NoEncontradoException.class)
  ProblemDetail noEncontrado(NoEncontradoException e) {
    return problema(HttpStatus.NOT_FOUND, "No encontrado", e.getMessage());
  }

  @ExceptionHandler(ConflictoException.class)
  ProblemDetail conflicto(ConflictoException e) {
    return problema(HttpStatus.CONFLICT, "No se puede", e.getMessage());
  }

  @ExceptionHandler(DatosInvalidosException.class)
  ProblemDetail datosInvalidos(DatosInvalidosException e) {
    return problema(HttpStatus.BAD_REQUEST, "Datos inválidos", e.getMessage());
  }

  /** Lo que la validación no ve y frena la base: una referencia que no existe, un día repetido… */
  @ExceptionHandler(DataIntegrityViolationException.class)
  ProblemDetail integridad(DataIntegrityViolationException e) {
    return problema(
        HttpStatus.CONFLICT,
        "Datos inconsistentes",
        "Los datos hacen referencia a algo que no existe o repiten algo que tiene que ser único.");
  }

  /** Errores de validación del cuerpo: además del detalle, un mapa campo → mensaje. */
  @Override
  protected ResponseEntity<Object> handleMethodArgumentNotValid(
      MethodArgumentNotValidException e, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
    Map<String, String> errores = new LinkedHashMap<>();
    for (FieldError error : e.getBindingResult().getFieldErrors()) {
      errores.putIfAbsent(error.getField(), error.getDefaultMessage());
    }
    return camposInvalidos(errores);
  }

  /**
   * Cuando el método valida también un parámetro suelto (ej. el id del path),
   * Spring valida todo junto y llega acá: mismo formato que arriba.
   */
  @Override
  protected ResponseEntity<Object> handleHandlerMethodValidationException(
      HandlerMethodValidationException e, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
    Map<String, String> errores = new LinkedHashMap<>();
    for (var resultado : e.getParameterValidationResults()) {
      if (resultado instanceof ParameterErrors cuerpo) {
        for (FieldError error : cuerpo.getFieldErrors()) {
          errores.putIfAbsent(error.getField(), error.getDefaultMessage());
        }
      } else {
        var nombre = resultado.getMethodParameter().getParameterName();
        resultado.getResolvableErrors().stream()
            .findFirst()
            .ifPresent(error -> errores.putIfAbsent(nombre, error.getDefaultMessage()));
      }
    }
    return camposInvalidos(errores);
  }

  private static ResponseEntity<Object> camposInvalidos(Map<String, String> errores) {
    ProblemDetail problema = problema(HttpStatus.BAD_REQUEST, "Datos inválidos", "Revisá los campos marcados.");
    problema.setProperty("errores", errores);
    return ResponseEntity.badRequest().body(problema);
  }

  private static ProblemDetail problema(HttpStatus estado, String titulo, String detalle) {
    ProblemDetail problema = ProblemDetail.forStatusAndDetail(estado, detalle);
    problema.setTitle(titulo);
    return problema;
  }
}
