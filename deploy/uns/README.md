# Respaldos de PostgreSQL en UNS

Archivos de referencia para el procedimiento instalado manualmente en la VM.
Versionarlos no instala ni modifica el servicio. Comparar con los archivos de
la VM antes de reemplazar una instalacion existente.

## Alcance y requisitos

- Repositorio: `/home/santi/silabus`; Compose: `compose.uns.yml`.
- Configuracion privada: `/home/santi/silabus/.env.uns`, fuera de Git.
- Servicio de Compose: `postgres`; usuario: `silabus`; base: `silabus_uns`.
- PostgreSQL debe estar iniciado. El script no inicia la aplicacion ni el seeder.
- Se usan Bash, Docker con Compose y herramientas del sistema: `timeout`,
  `mktemp`, `ln`, `find`, `date` y `rm`. La VM configurada ya dispone de ellas.
- Las copias automaticas se guardan en `/var/backups/silabus`, con acceso de root.
  Las copias manuales en `/home/santi/silabus-backups` quedan fuera de la limpieza.

Si cambia la ruta, el nombre de la base o su usuario, revisar el script y el
servicio antes de reinstalarlos. No incorporar contrasenas al script ni a Git.

## Comportamiento

1. Genera un respaldo PostgreSQL de formato custom en un archivo temporal privado.
2. Rechaza archivos vacios y comprueba su indice con `pg_restore --list`.
3. Publica un archivo `silabus-<fecha UTC>.dump` sin sobrescribir otro existente.
4. Solo despues del exito elimina archivos `silabus-*.dump` de la carpeta
   automatica con mas de 14 dias. No recorre subcarpetas ni elimina otros nombres.
5. Ante un fallo elimina el temporal y termina con error. Si falla la limpieza,
   el servicio tambien informa fallo, aunque la copia nueva ya puede existir.

El script limita la generacion a cinco minutos y la lectura del indice a un
minuto, con diez segundos adicionales antes de forzar la terminacion de cada
comando cliente. Revisar esos limites si crece la base.

El temporizador ejecuta el servicio diariamente a las **03:00 de Argentina**.
Con `Persistent=true`, al reactivarlo se recupera una ejecucion pendiente si
estuvo inactivo durante el horario; no se recrea una copia por cada dia perdido.
El servicio reintenta tras un minuto ante un fallo, con un limite de tres
arranques en una hora. No envia avisos externos: consultar el journal.

`pg_restore --list` comprueba el indice, no demuestra una restauracion completa.
Repetir periodicamente el ensayo de restauracion descrito mas abajo.

## Comparar con una instalacion existente

Ejecutar en la VM, despues de traer estos archivos mediante Git:

```bash
cd /home/santi/silabus
sudo cmp -- deploy/uns/silabus-backup /usr/local/sbin/silabus-backup
sudo cmp -- deploy/uns/silabus-backup.service /etc/systemd/system/silabus-backup.service
sudo cmp -- deploy/uns/silabus-backup.timer /etc/systemd/system/silabus-backup.timer
```

`cmp` devuelve 0 sin salida si los archivos son identicos, 1 si difieren y otro
codigo si hubo error. Una diferencia requiere revision antes de reemplazarla;
puede ser una personalizacion necesaria. No compartir credenciales si se
agregaron manualmente a una instalacion anterior.

Antes de reemplazar una instalacion existente, conservar sus tres archivos:

```bash
sudo install -d -m 700 -o root -g root /var/backups/silabus-config
config_backup_dir="$(sudo mktemp -d /var/backups/silabus-config/install-XXXXXXXX)"
printf 'Configuracion anterior: %s\n' "$config_backup_dir"
sudo cp --target-directory="$config_backup_dir" -- /usr/local/sbin/silabus-backup /etc/systemd/system/silabus-backup.service /etc/systemd/system/silabus-backup.timer
```

Ejecutar en una misma sesion SSH y detenerse ante errores. En una instalacion
nueva, omitir este resguardo si los archivos todavia no existen.

## Instalar o actualizar

Estos comandos escriben archivos del sistema. En una actualizacion, revisar
primero las diferencias y conservar la configuracion anterior.

```bash
cd /home/santi/silabus
sudo install -d -m 700 -o root -g root /var/backups/silabus
sudo install -m 700 -o root -g root deploy/uns/silabus-backup /usr/local/sbin/silabus-backup
sudo install -m 644 -o root -g root deploy/uns/silabus-backup.service /etc/systemd/system/silabus-backup.service
sudo install -m 644 -o root -g root deploy/uns/silabus-backup.timer /etc/systemd/system/silabus-backup.timer
```

Los archivos usan finales de linea LF, fijados en `.gitattributes`. El servicio
invoca Bash explicitamente; el script utiliza arreglos y no se ejecuta con `sh`.

Validar antes de activar. Si un comando falla, no continuar:

```bash
sudo bash -n /usr/local/sbin/silabus-backup
sudo systemd-analyze verify /etc/systemd/system/silabus-backup.service /etc/systemd/system/silabus-backup.timer
systemd-analyze calendar '*-*-* 03:00:00 America/Argentina/Buenos_Aires'
sudo systemctl daemon-reload
```

Probar mediante systemd. Esto genera una copia y aplica la retencion de 14 dias:

```bash
sudo systemctl start silabus-backup.service
sudo systemctl show silabus-backup.service --property=Result --property=ExecMainStatus --property=ExecMainStartTimestamp --property=ExecMainExitTimestamp
sudo journalctl -u silabus-backup.service -n 30 --no-pager
sudo ls -lh /var/backups/silabus/
```

Esperar `Result=success`, `ExecMainStatus=0`, fechas completas y un `.dump` no
vacio. Un servicio `oneshot` exitoso termina inactivo; no debe quedar ejecutando
continuamente. Si falla, revisar los registros antes de reintentar. Si se alcanzo
el limite de arranques, corregir la causa y usar
`sudo systemctl reset-failed silabus-backup.service` antes de iniciar otra vez.

Una vez comprobado el servicio:

```bash
sudo systemctl enable --now silabus-backup.timer
sudo systemctl restart silabus-backup.timer
systemctl list-timers --all silabus-backup.timer
```

El reinicio del temporizador aplica cambios de horario si ya estaba activo;
puede recuperar una ejecucion pendiente. No reinicia PostgreSQL ni la aplicacion.
La tabla puede mostrar UTC aunque la expresion use la zona argentina.

## Ensayo de restauracion en una base temporal

El ensayo crea y escribe una base separada. No restaura sobre `silabus_uns`, no
arranca la aplicacion ni ejecuta su seeder. Usar solo respaldos de confianza.
El archivo contiene datos y hashes de autenticacion: no publicarlo ni compartir
salidas que puedan exponer registros reales.

En una misma sesion SSH Bash, seleccionar explicitamente un archivo existente;
reemplazar `REEMPLAZAR.dump` por su nombre. Los respaldos automaticos son de root,
por eso se leen mediante `sudo cat` y una tuberia, sin imprimirlos en la terminal.

```bash
cd /home/santi/silabus
sudo -v
set -o pipefail
backup_file="/var/backups/silabus/REEMPLAZAR.dump"
sudo test -s "$backup_file"
```

Si el archivo no existe o esta vacio, detenerse. Comprobar su indice:

```bash
sudo -n cat -- "$backup_file" | sudo -n timeout --kill-after=10s 1m docker compose --env-file .env.uns -f compose.uns.yml exec -T postgres pg_restore --list > /dev/null
echo $?
```

Si devuelve 0, crear una base temporal nueva y restaurar alli:

```bash
restore_db="silabus_restore_check_$(date -u +%Y%m%d_%H%M%S)"
sudo -n docker compose --env-file .env.uns -f compose.uns.yml exec -T --interactive=false postgres createdb -U silabus -T template0 "$restore_db"
```

Si `createdb` falla, no continuar: no reutilizar una base que ya exista.

```bash
sudo -n cat -- "$backup_file" | sudo -n timeout --kill-after=10s 5m docker compose --env-file .env.uns -f compose.uns.yml exec -T postgres pg_restore --exit-on-error --no-password -U silabus -d "$restore_db"
echo $?
```

Esperar 0. Con datos sinteticos, comparar tablas y conteos con la fuente; en una
base activa, escrituras posteriores al respaldo pueden producir diferencias
legitimas. Los conteos no prueban igualdad de cada valor ni los flujos de la
aplicacion. Para contar filas sin mostrar registros, ejecutar este bloque en
cada base que se quiera verificar, ajustando `check_db`:

```bash
check_db="$restore_db"
sudo -n docker compose --env-file .env.uns -f compose.uns.yml exec -T postgres psql -U silabus -d "$check_db" -v ON_ERROR_STOP=1 <<'SQL'
SELECT string_agg(
  format('SELECT %L AS tabla, count(*) AS filas FROM %I.%I',
         tablename, schemaname, tablename),
  ' UNION ALL ' ORDER BY tablename
)
FROM pg_tables
WHERE schemaname = 'public'
\gexec
SQL
```

Conservar el nombre de la base temporal y eliminarla solo al terminar y aprobar
su limpieza. El comando siguiente protege la base original mediante el prefijo
del nombre, pero aun requiere comprobar que sea la base temporal del ensayo:

```bash
case "$restore_db" in
  silabus_restore_check_*)
    sudo docker compose --env-file .env.uns -f compose.uns.yml exec -T --interactive=false postgres dropdb -U silabus "$restore_db"
    ;;
  *) printf 'Nombre de base temporal inesperado; no se elimina.\n' >&2 ;;
esac
```

## Limites y recuperacion de configuracion

- Las copias estan en la misma VM: falta una copia fuera del servidor para
  protegerse de su perdida. Este procedimiento no configura transferencias.
- El dump respalda una base; no incluye roles globales del cluster, las imagenes
  Docker, `.env.uns` ni archivos externos de la aplicacion.
- Conservar por separado la configuracion privada necesaria para reconstruir el
  entorno, fuera del repositorio y con acceso restringido.
- Para volver a una instalacion anterior del respaldo, recuperar sus tres
  archivos desde `/var/backups/silabus-config`, validar la sintaxis, ejecutar
  `systemctl daemon-reload` y reiniciar el temporizador. Revisar y aprobar las
  rutas exactas antes de reemplazar archivos. Esa operacion no restaura datos.

Referencias: [pg_dump](https://www.postgresql.org/docs/17/app-pgdump.html),
[pg_restore](https://www.postgresql.org/docs/17/app-pgrestore.html),
[systemd.timer](https://www.freedesktop.org/software/systemd/man/latest/systemd.timer.html).
