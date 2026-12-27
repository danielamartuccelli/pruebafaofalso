# Tablero Una Vida Mejor · propuesta (borrador, datos inventados)

## Cómo funciona
- **GitHub Pages** muestra la página. Todo lo que ves son datos inventados.
- Dos usuarios: `editora` llena y publica; `lectura` solo mira. Las contraseñas no van en este repositorio.
- Editas, y con **Publicar** la página guarda `datos.json` en el repositorio. Los demás lo ven en 1 o 2 minutos, al recargar.
- Para publicar necesitas, una sola vez por equipo, un **token** de GitHub. Ese token es la protección real de escritura.

## Subirlo (una vez)
1. Crea una cuenta en github.com y un repositorio **público**, por ejemplo `tablero`. No pongas en el nombre tu institución.
2. Descomprime el ZIP. En el repositorio: **Add file > Upload files**, arrastra los archivos (no la carpeta) y pulsa **Commit changes**.
3. **Settings > Pages > Deploy from a branch > main / (root) > Save**.
4. En unos minutos la dirección será `https://TU_USUARIO.github.io/tablero/`.

## Conectar la publicación (una vez)
1. En GitHub: tu foto > **Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token**.
2. **Repository access:** Only select repositories > solo `tablero`.
3. **Permissions > Contents:** Read and write. Ponle fecha de vencimiento.
4. En la página, entra como `editora`, abre **Ajustes**, pega el token y guarda.

## Uso diario
- **Registrar con toques:** proyecto, tipo, qué pasó, siguiente paso, fecha y persona. Luego Go.
- **Dictar o pegar:** la página propone avisos; corriges los campos en rojo y decides Go o KO. Tus abreviaturas (q, tmb, pq...) se corrigen solas; la lista se edita en Ajustes.
- **Pasos encadenados:** al marcar uno como hecho te pregunta qué sigue.
- **Actividades clave:** la estrella las muestra también en la consultoría y en el proyecto.
- **PDF:** botón "Guardar en PDF" de la Cartera y elegir "Guardar como PDF".

## Lo que NO hace
| Pediste | Límite | Alternativa |
|---|---|---|
| Contraseña fácil | No protege de verdad. Los datos van cifrados, pero en un sitio público una contraseña así se adivina pronto | Solo datos inventados. Para datos reales: contraseñas largas, y aun así confirmar en tu oficina qué puede ir ahí |
| Subir un audio y que se llene | Una página sola no transcribe archivos | Dictar en la página, o transcribir en el teléfono y pegar el texto |
| Que reconozca tu voz | No puede saber quién habla | El usuario `editora` identifica que eres tú |
| Que entienda como una IA | Usa palabras clave; puede equivocarse | Siempre revisas antes de guardar (Go o KO) |
| Autocorrector | Corrige tus atajos y marca faltas con el corrector del navegador; no reescribe frases | Agregar más atajos en Ajustes |

El dictado del navegador puede enviar el audio a servidores de su fabricante: no dictes nada reservado.

## Cuidado
- El token queda guardado en tu navegador. No lo pongas en una computadora compartida.
- Si más adelante subes una versión nueva del programa, **no vuelvas a subir `datos.json`**: borraría lo que registraste.
- No pude probar la publicación contra GitHub real, ni el micrófono, ni los equipos de tu oficina.
