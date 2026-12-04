package com.rutinagym.comun;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import java.text.Normalizer;

public class LargoValidator implements ConstraintValidator<Largo, String> {

  private int max;

  @Override
  public void initialize(Largo anotacion) {
    max = anotacion.max();
  }

  @Override
  public boolean isValid(String texto, ConstraintValidatorContext contexto) {
    return texto == null || caracteres(texto) <= max;
  }

  /** "é" armada con tilde combinada o un emoji cuentan 1. */
  public static int caracteres(String texto) {
    String nfc = Normalizer.normalize(texto, Normalizer.Form.NFC);
    return nfc.codePointCount(0, nfc.length());
  }
}
