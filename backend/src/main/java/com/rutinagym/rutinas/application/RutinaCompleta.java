package com.rutinagym.rutinas.application;

import com.rutinagym.rutinas.domain.DiaRutina;
import com.rutinagym.rutinas.domain.EjercicioEnRutina;
import com.rutinagym.rutinas.domain.Rutina;
import java.util.List;

/** Una rutina con sus días (ordenados) y los ejercicios de todos sus días (ordenados). */
public record RutinaCompleta(Rutina rutina, List<DiaRutina> dias, List<EjercicioEnRutina> ejercicios) {}
