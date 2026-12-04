package com.rutinagym.comun;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class LimitesTest {

  @Test
  void largoCuentaLoQueVeUnaPersona() {
    assertThat(LargoValidator.caracteres("💪")).isEqualTo(1);
    assertThat(LargoValidator.caracteres("é")).isEqualTo(1); // é con tilde combinada
    assertThat(LargoValidator.caracteres("Sentadilla")).isEqualTo(10);
  }

  @Test
  void sesentaEmojisEntranYSesentaYUnoNo() {
    var validador = new LargoValidator();
    validador.initialize(largo(Limites.NOMBRE));
    assertThat(validador.isValid("💪".repeat(60), null)).isTrue();
    assertThat(validador.isValid("💪".repeat(61), null)).isFalse();
    assertThat(validador.isValid(null, null)).isTrue(); // lo obligatorio lo decide @NotNull
  }

  @ParameterizedTest
  @ValueSource(strings = {"press_plano", "2026-12-04_0_rutina-1a2b3c4d", "a", "0f8fad5b-d9cb-469f-a165-70867728950e"})
  void idsQueGeneraLaApp(String id) {
    assertThat(id).matches(Limites.ID);
  }

  @ParameterizedTest
  @ValueSource(strings = {"", "con espacio", "a/b", "ñandú", "<script>", "a.b"})
  void idsQueNoSeAceptan(String id) {
    assertThat(id).doesNotMatch(Limites.ID);
  }

  @Test
  void idDeCienCaracteresEntraYDeCientoUnoNo() {
    assertThat("a".repeat(100)).matches(Limites.ID);
    assertThat("a".repeat(101)).doesNotMatch(Limites.ID);
  }

  @ParameterizedTest
  @CsvSource({"62.50, 62.5", "60.00, 60", "0.00, 0", "999.00, 999", "1.25, 1.25"})
  void numerosSinCerosDeMasNiNotacionCientifica(BigDecimal desde, String esperado) {
    assertThat(Numeros.plano(desde).toString()).isEqualTo(esperado);
  }

  private static Largo largo(int max) {
    return new Largo() {
      @Override
      public int max() {
        return max;
      }

      @Override
      public String message() {
        return "";
      }

      @Override
      public Class<?>[] groups() {
        return new Class<?>[0];
      }

      @SuppressWarnings("unchecked")
      @Override
      public Class<? extends jakarta.validation.Payload>[] payload() {
        return new Class[0];
      }

      @Override
      public Class<? extends java.lang.annotation.Annotation> annotationType() {
        return Largo.class;
      }
    };
  }
}
