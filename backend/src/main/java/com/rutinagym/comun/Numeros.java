package com.rutinagym.comun;

import java.math.BigDecimal;

public final class Numeros {

  private Numeros() {}

  /** 62.50 → 62.5 y 60.00 → 60 (sin notación científica): como lo escribe la app. */
  public static BigDecimal plano(BigDecimal n) {
    var sinCeros = n.stripTrailingZeros();
    return sinCeros.scale() < 0 ? sinCeros.setScale(0) : sinCeros;
  }
}
