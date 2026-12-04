package com.rutinagym.comun;

import java.util.UUID;

/** Clave de todo lo que guarda un usuario: el id de la app es único dentro de cada usuario. */
public record ClaveUsuario(UUID usuarioId, String id) {}
