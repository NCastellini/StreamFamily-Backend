/*
 * `npm test` lo carga antes que cualquier otro archivo. Se define acá y no en el script de
 * package.json para que funcione igual en Windows. El NODE_ENV del .env no lo pisa.
 */
process.env.NODE_ENV = 'test';
