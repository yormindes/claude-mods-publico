---
name: subir-ionos
description: Publicar una versión nueva de la web I.AM.HARD RECORDS en IONOS vía GitHub. Úsala cuando pida subir, publicar o desplegar la web o una versión («sube la 1.9»).
---

# Subir una versión nueva a IONOS

La web vive en el repo privado **yormindes/Iamhardrecords**. Cada push a `main` que cambie `web/` (o el workflow) lanza la GitHub Action "Subir a IONOS", que sube `web/` por SFTP a la raíz del servidor. Las contraseñas están como secretos de GitHub (`SFTP_HOST`, `SFTP_USER`, `SFTP_PASSWORD`, `DB_PASS`, opcional `HARDVE_TOKEN`); la Action crea `secretos.php` al subir.

## Reglas fijas

- **Los .wav (y cualquier audio o vídeo) nunca van a ningún sitio:** ni al repo ni a la subida.
- Las carpetas del servidor `canciones/`, `sonidos/`, `avatares/` e `img/` no se suben; solo se crean la primera vez, a mano.
- La subida nunca borra nada del servidor.
- **Ninguna contraseña en el código.** `config.php` lleva `$db_pass = '';` y carga `secretos.php`. Si una versión nueva trae la contraseña escrita o claves nuevas (Stripe, PayPal, SMTP…), sácalas a `secretos.php` y pide al usuario que añada el secreto en GitHub. Nunca escribas tú contraseñas.
- `config.php` **sí** va en el repo (sin contraseñas): la Action lo necesita.
- En el `-e` de lftp no pongas comillas alrededor de la ruta destino: se convierten en carpetas llamadas `"`.

## Pasos

1. **Localiza la versión:** en el PC del usuario, `Documentos/web/iamhardrecords X.Y/iamhardrecords X.Y CyP/`. Si no tienes acceso a su PC (sesión en la nube o desde el móvil), pídele que conecte esa carpeta de su ordenador o que suba un ZIP de la CyP. Si no existe la CyP, prepárala con los nombres reales de los archivos.
2. **Comprueba el número:** X.Y tiene que ser mayor que la última versión de `cambios/`. Si no, pregunta antes de seguir.
3. **Solo código:** archivos de la CyP sin audio, vídeo ni imágenes, más `CAMBIOS X.Y.md` si existe.
4. **Revisa:**
   - Busca contraseñas o claves escritas (`pass`, `secret`, `key`, `token`) y quítalas.
   - `config.php` carga `secretos.php` y `HARDVE_TOKEN` va con `if (!defined(...))`.
   - `SETUP_ALLOWED` está en `false`: si se queda en `true`, cualquiera puede abrir `setup.php` y tocar la base de datos.
   - `php -l` a todos los `.php`.
   - Si `CAMBIOS X.Y.md` o el código traen tablas o columnas nuevas, apúntalo para avisar en el paso 9.
5. **Actualiza el repo:** sustituye `web/` por la versión nueva (sin tocar `.github/`, `.claude/`, `.gitignore`, `README.md`, `CLAUDE.md`) y copia `CAMBIOS X.Y.md` a `cambios/` (así queda registrada como última versión; si no trae, crea uno corto con el resumen).
6. **Commit y push** a `main`: `vX.Y: <resumen>`.
7. **Vigila la Action** y revisa en el log qué archivos se transfirieron. Si falla, explica el error en una línea.
8. **Comprueba la web:** que https://iamhardrecords.com responda (200) y que no salgan errores de PHP en la portada ni en `login.html`. Si no puedes acceder, pide al usuario que la abra.
9. **Informa:** versión subida, archivos cambiados y si el usuario tiene que hacer algo:
   - Secreto nuevo en GitHub o carpeta nueva en el servidor.
   - **Base de datos nueva:** poner `SETUP_ALLOWED` en `true`, abrir `setup.php`, y volver a ponerlo en `false` (otra subida).
   - Lo pendiente de `CLAUDE.md` (p. ej. borrar en el servidor las carpetas `"`), mientras siga ahí.

## Volver atrás

Si la versión nueva rompe algo: `git revert <commit de la versión>` y push a `main`. La Action vuelve a subir los archivos anteriores. Como la subida no borra, los archivos **nuevos** de esa versión se quedan en el servidor; dile al usuario cuáles son por si quiere borrarlos a mano.

Para volver a subir sin cambios: GitHub > Actions > "Subir a IONOS" > Run workflow.
