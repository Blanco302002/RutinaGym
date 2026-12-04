package com.rutinagym.comun;

import static java.lang.annotation.ElementType.FIELD;
import static java.lang.annotation.ElementType.PARAMETER;
import static java.lang.annotation.ElementType.TYPE_USE;
import static java.lang.annotation.RetentionPolicy.RUNTIME;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import java.lang.annotation.Documented;
import java.lang.annotation.Retention;
import java.lang.annotation.Target;

/**
 * Largo máximo en caracteres que ve una persona (como char_length de Postgres
 * y largo() del frontend). @Size cuenta unidades UTF-16: un emoji valdría 2.
 */
@Documented
@Constraint(validatedBy = LargoValidator.class)
@Target({FIELD, PARAMETER, TYPE_USE})
@Retention(RUNTIME)
public @interface Largo {

  int max();

  String message() default "Máximo {max} caracteres.";

  Class<?>[] groups() default {};

  Class<? extends Payload>[] payload() default {};
}
