package com.rutinagym.respaldo.application;

import com.rutinagym.ejercicios.domain.Ejercicio;
import com.rutinagym.rutinas.domain.DiaRutina;
import com.rutinagym.rutinas.domain.EjercicioEnRutina;
import com.rutinagym.rutinas.domain.Rutina;
import com.rutinagym.sesiones.domain.Serie;
import com.rutinagym.sesiones.domain.Sesion;
import java.util.List;

/** Todo lo que guarda un usuario: lo que entra y sale en un respaldo. */
public record DatosRespaldo(
    List<Ejercicio> ejercicios,
    List<Rutina> rutinas,
    List<DiaRutina> dias,
    List<EjercicioEnRutina> ejerciciosEnRutina,
    List<Sesion> sesiones,
    List<Serie> series) {}
