# Registro del despliegue de Sílabus en la UNS

Diciembre de 2026.

La idea de esta etapa fue empezar a llevar Sílabus al servidor de la universidad, para que el frontend, el backend y la base de datos funcionen dentro de la infraestructura de la UNS. Mientras hacía esa migración, necesitaba mantener disponible el sistema que ya estaba desplegado en Vercel, Render y Aiven.

El trabajo se fue haciendo de a poco: primero conseguir acceso al servidor, después preparar el entorno y levantar la aplicación, y finalmente dejar resueltos algunos aspectos de mantenimiento, como los registros y los respaldos.

## Esperar la VM y tener acceso por VPN

La primera parte fue contar con la máquina virtual y el acceso a la VPN de la universidad. Hasta tener ambas cosas disponibles no podía empezar a preparar el servidor.

Una vez habilitado el acceso, pude conectarme por SSH a `silabus.uns.edu.ar`, con el usuario `santi` y el puerto `22240`. La VM tenía Ubuntu Server y estaba prácticamente vacía, así que había que preparar todo lo necesario para ejecutar Sílabus.

Antes de instalar, revisé qué recursos tenía la máquina y qué herramientas estaban disponibles. Eso permitió conocer el punto de partida y organizar el despliegue desde cero.

## Configurar las claves SSH y pedir sudo

Para facilitar el acceso desde mi PC, configuré un par de claves SSH. La clave privada quedó en mi equipo y la pública se instaló en el servidor. Así pude autenticarme con la clave sin ingresar la contraseña de la cuenta remota en cada conexión.

En ese proceso apareció la passphrase: es la contraseña que protege la clave privada y es distinta de la contraseña del usuario del servidor. Configurar las claves SSH tampoco daba permisos administrativos; eran dos cosas separadas.

Al intentar avanzar con las instalaciones, comprobé que mi usuario no tenía sudo. Tuve que solicitar esos permisos al administrador del servidor. Cuando estuvieron habilitados, pude continuar con la instalación de las herramientas y la configuración de los servicios.

## Instalar lo necesario para ejecutar el sistema

Para el despliegue elegí usar Docker y Compose. La idea fue que cada parte del sistema tuviera sus dependencias dentro de un contenedor, en lugar de instalar Java, Node y PostgreSQL directamente en Ubuntu.

Instalé Docker Engine y sus herramientas, y comprobé que el motor estuviera funcionando. Compose quedó como la forma de organizar los tres servicios: frontend, backend y base de datos.

También quedó configurado el arranque de Docker con el servidor y la recuperación de los contenedores según su política de reinicio. Todavía falta hacer una prueba de reinicio completo de la VM para comprobar ese comportamiento en conjunto.

## Preparar las imágenes y llevarlas a la VM

Antes de levantar la aplicación, ajusté los archivos de construcción de las imágenes para el entorno de la UNS. El frontend pasó a usar Node 24 y el backend mantuvo Java 21. También se agregaron comprobaciones de salud y exclusiones para evitar incorporar archivos privados o artefactos locales a la construcción.

Las primeras imágenes se construyeron en mi PC. Eso permitió comprobar que ambas partes se podían empaquetar antes de llevarlas al servidor.

Después las exporté a un archivo y las transferí a la VM mediante SSH. Se compararon las huellas del archivo en ambos equipos para comprobar que hubiera llegado completo. Finalmente, cargué las imágenes en Docker dentro del servidor.

En esta primera etapa no se usó un registro de imágenes: la distribución fue manual, desde la PC a la VM.

## Separar las ramas de despliegue

Durante todo este trabajo necesitaba conservar el despliegue anterior. Por eso usé la rama `migracion-uns` para preparar los cambios del servidor institucional sin mezclarlos de entrada con la versión que ya estaba funcionando.

Al principio creé esa rama localmente en la VM, cuando todavía no estaba publicada en GitHub. Más adelante publiqué los cambios desde mi PC y vinculé la rama de la VM con la rama remota.

Después quedó definida una separación más clara: `produccion-cloud` para Vercel y Render, manteniendo Aiven como su base de datos; `migracion-uns` para la preparación del despliegue institucional; y `main` como destino final de la migración.

Vercel y Render ya quedaron siguiendo `produccion-cloud`. El paso de la migración a `main` sigue pendiente.

Los cambios del proyecto se preparan y publican desde la PC, y después se traen al servidor. También quedó clara una diferencia importante: hacer un pull actualiza los archivos del repositorio, pero no cambia las imágenes que ya están ejecutándose.

## Crear la base y levantar Sílabus

Para la VM decidí empezar con una base PostgreSQL nueva, sin importar los datos de Aiven. La base quedó dentro de Docker, con almacenamiento persistente para conservar la información aunque se recree su contenedor.

Preparé la configuración del entorno en un archivo privado del servidor. Ahí quedaron la conexión a la base, el secreto de los tokens y las claves de los servicios externos. Ese archivo no se publicó en GitHub; en el repositorio quedó solamente una plantilla de ejemplo.

Primero levanté PostgreSQL y comprobé que la base estuviera disponible. Después inicié el backend, que creó las tablas y ejecutó el seeder con los datos iniciales. Por último levanté el frontend y comprobé que la página de inicio de sesión respondiera desde la propia VM.

Los tres contenedores quedaron saludables en las verificaciones realizadas. Eso confirmó que la instalación básica estaba funcionando, aunque todavía no reemplaza las pruebas completas de uso del sistema.

Para las primeras pruebas se mantuvieron Resend y Gemini. La idea es reemplazarlos más adelante por servicios de la UNS, pero ese cambio todavía no está implementado. También se conservó por ahora la contraseña inicial del administrador definida en el seeder, que habrá que revisar antes de habilitar el uso real.

## Adaptar las pruebas automáticas

Al publicar la rama de migración, también revisé el pipeline para que ejecutara sus controles sobre esos cambios y usara Node 24 en las tareas del frontend. El pipeline de `produccion-cloud` quedó separado para trabajar sobre esa rama.

En esa revisión apareció un detalle del entorno de pruebas de seguridad: tenía configurada una base temporal, pero todavía podía seleccionar los proveedores reales de correo e inteligencia artificial.

Se ajustaron los perfiles para que esas pruebas usen correo simulado y tengan deshabilitadas las llamadas a Gemini. El entorno de la VM conserva las integraciones reales. Se hicieron pruebas aisladas para comprobar esa selección sin iniciar la aplicación completa ni contactar a los proveedores externos.

El pipeline sigue siendo una herramienta de verificación. Por ahora no despliega automáticamente los cambios en la VM.

## Limitar los registros del sistema

Una vez que la aplicación estuvo levantada, revisé cómo se estaban guardando los logs. Los contenedores no tenían límites de rotación, así que podían seguir acumulando registros y ocupar cada vez más espacio.

Agregué límites para que cada contenedor conserve hasta cinco archivos de unos 10 MB. Después apliqué el cambio, comprobé que los servicios volvieran a quedar saludables y guardé la misma configuración en el repositorio.

Esto cubre los registros que captura Docker. Queda revisar por separado otros archivos de log de la aplicación y del servidor.

## Probar los respaldos y programarlos

Aunque la base todavía era nueva y tenía principalmente los datos iniciales, aproveché para probar el procedimiento de respaldo antes de empezar a cargar información de uso real.

Primero generé una copia manual de PostgreSQL. Hubo algunos intentos que quedaron vacíos o esperando, así que se revisó la ejecución hasta obtener un archivo válido. No se dio por bueno solamente porque existiera: se comprobó su lectura y después se hizo una restauración de prueba.

La restauración se realizó en otra base, separada de la que utiliza Sílabus. Allí pude comprobar que se recuperaban las tablas y que las cantidades de registros coincidían con la original.

Después preparé un script y un temporizador de systemd para automatizar el trabajo. Quedó programado un respaldo diario a las tres de la mañana, hora argentina, con conservación de las copias de los últimos catorce días. Si falla la generación o la comprobación de una copia, no se eliminan las anteriores.

También incorporé al repositorio el script, el servicio, el temporizador y una guía de operación.

Las copias automáticas todavía se guardan en la misma VM. Falta tener otra copia fuera del servidor y revisar el resultado de las ejecuciones diarias del temporizador.

## En qué punto quedó el despliegue

Con las últimas comprobaciones, la VM quedó con PostgreSQL, backend y frontend funcionando dentro de Docker, la base inicializada, los registros de los contenedores limitados y los respaldos diarios programados.

La configuración y los archivos de operación quedaron versionados, mientras que las credenciales permanecen fuera del repositorio. La actualización de las imágenes sigue siendo manual.

Lo que todavía falta para acceder normalmente desde el navegador es la configuración del proxy institucional. Por ahora el frontend está disponible únicamente desde la propia VM. Hay que coordinar con el administrador cómo recibirá las conexiones del proxy y cómo se publicará el dominio con HTTPS.

Por eso, el estado actual es una instalación interna funcionando, con parte del mantenimiento preparada, pero todavía pendiente de completar su acceso público y las pruebas de uso.

## Lo que queda por hacer

El próximo paso es resolver lo del proxy institucional y comprobar el acceso por `https://silabus.uns.edu.ar`. Con eso disponible, voy a poder probar el inicio de sesión, las cookies, las redirecciones y los enlaces desde el dominio real.

Después falta recorrer los flujos principales con usuarios y datos de prueba: carga de programas, revisiones, rechazos, aprobaciones, generación de PDF y las funciones que utilizan correo o inteligencia artificial. Que los contenedores estén saludables no demuestra por sí solo que todos esos recorridos estén bien.

También queda comprobar una ejecución diaria del respaldo, guardar copias fuera de la VM y hacer una prueba controlada de reinicio del servidor. Antes del uso real hay que revisar la credencial inicial del administrador y terminar de definir cómo se actualizará y recuperará el sistema si una nueva versión presenta problemas.

Cuando esa etapa esté verificada, el objetivo es integrar `migracion-uns` en `main` y dejar la VM siguiendo esa rama. `produccion-cloud` seguirá manteniendo separado el despliegue anterior mientras sea necesario.

Los procedimientos técnicos de instalación y recuperación de respaldos quedaron en la [guía de operación de deploy/uns](../deploy/uns/README.md). Este documento queda como registro de las etapas y decisiones del despliegue.
