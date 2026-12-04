package com.rutinagym.comun;

public class NoEncontradoException extends RuntimeException {

  public NoEncontradoException(String que, String id) {
    super("No existe " + que + " con id «" + id + "».");
  }
}
