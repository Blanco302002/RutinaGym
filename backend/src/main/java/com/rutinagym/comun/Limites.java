package com.rutinagym.comun;

/**
 * Límites de la app, los mismos que frontend/src/dominio/limites.ts y que los
 * CHECK de la base (V1__esquema.sql). Si cambia uno, cambian los tres.
 */
public final class Limites {

  /** Ids que genera la app: letras, números, guion y guion bajo. */
  public static final String ID = "^[A-Za-z0-9_-]{1,100}$";

  public static final int NOMBRE = 60;
  public static final int SERIES_MIN = 1;
  public static final int SERIES_MAX = 10;
  /** Texto de repeticiones objetivo ("6-10", "al fallo"). */
  public static final int REPS = 15;
  public static final int NOTAS = 100;
  public static final String PESO_MIN = "0";
  public static final String PESO_MAX = "999";
  public static final int REPS_SERIE_MIN = 1;
  public static final int REPS_SERIE_MAX = 999;
  public static final int DIA_MIN = 0;
  public static final int DIA_MAX = 6;
  public static final int ANIMO_MIN = 1;
  public static final int ANIMO_MAX = 5;

  public static final String TIPOS_DIA = "entrenamiento|descanso";
  public static final String TECNICAS = "bien|dudosa|mala";

  private Limites() {}
}
