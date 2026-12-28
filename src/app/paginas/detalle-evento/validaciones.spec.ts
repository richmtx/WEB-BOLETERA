import { crearFormulario, repartirErrores, validarCorreo, validarNombre } from './validaciones';

describe('validaciones', () => {
  it('nombre: obligatorio y de 150 caracteres o menos', () => {
    expect(validarNombre('   ')).toContain('Escribe');
    expect(validarNombre('a'.repeat(151))).toContain('150');
    expect(validarNombre(` ${'a'.repeat(150)} `)).toBeNull();
    expect(validarNombre('José Ñúñez')).toBeNull();
  });

  it.each(['', 'ana', 'ana@', '@x.com', 'ana@casa', 'a na@x.com', 'ana@x..com', 'ana@x.c', `${'a'.repeat(250)}@x.com`])('correo inválido: "%s"', (correo) => {
    expect(validarCorreo(correo)).toBeTruthy();
  });

  it.each(['ana@example.com', ' ana+boletos@sub.example.com.mx '])('correo válido: "%s"', (correo) => {
    expect(validarCorreo(correo)).toBeNull();
  });

  it('el formulario lleva el mensaje en cada campo', () => {
    const { controls } = crearFormulario();
    expect(controls.nombre.errors).toEqual({ mensaje: validarNombre('') });
    expect(controls.correo.errors).toEqual({ mensaje: validarCorreo('') });
  });

  it('reparte los mensajes de la API por campo', () => {
    expect(
      repartirErrores(['El nombre del comprador es obligatorio', 'El correo del comprador debe ser un correo válido', 'Otra cosa']),
    ).toEqual({
      nombre: 'El nombre del comprador es obligatorio',
      correo: 'El correo del comprador debe ser un correo válido',
      general: 'Otra cosa',
    });
  });
});
