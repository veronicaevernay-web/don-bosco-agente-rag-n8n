# Reproducción del prototipo

1. Ejecutar n8n y Ollama en una instalación local propia. Descargar `qwen2.5:3b` y `embeddinggemma:latest` mediante Ollama. Para configuraciones y versiones admitidas, consultar la documentación oficial de n8n y Ollama enlazada en el README.
2. Crear una planilla con las pestañas `Guia_RAG` y `Revisiones`. Importar `datos/Guia_RAG.csv` en la primera y mantener `activo` como booleano TRUE o texto TRUE/true. También se admite preparar las filas desde `datos/guia-secciones.json`.
3. En `Revisiones`, usar los encabezados: `solicitud_id`, `fecha_iso`, `categoria`, `estado`, `version_prompt`.
4. Importar `workflows/workflow-agente-rag.json`. Seleccionar una credencial Google Sheets OAuth2 propia y el ID de esa planilla en los nodos de lectura y escritura. Seleccionar la conexión a Ollama en los tres nodos correspondientes. Configurar Header Auth con nombre `X-DonBosco-Key` y un valor propio.
5. Ejecutar la rama `1 Cargar guia`. Comprobar documentos, fragmentos y metadatos en OUTPUT. La demostración produjo nueve secciones y siete fragmentos, pero el conteo cambiará si cambia el texto fuente.
6. Publicar el workflow para usar la Production URL `/webhook/don-bosco-final-consulta-v3`. Para una prueba manual por Test URL, iniciar antes la ejecución del Webhook desde el canvas. Si n8n usa otra URL/puerto, ajustar el cliente.
7. Importar la colección de `postman/`, definir `base_url` y la variable secreta `don_bosco_key` localmente. No guardar ni publicar su valor. Ejecutar los casos de forma individual. La prueba de revisión autorizada agrega una fila; no usarla como consulta de carga.
8. Para Performance, seleccionar únicamente la carpeta de carga RAG. Registrar versión de entorno, concurrencia, duración, latencias, errores, fallos de assertions y recursos. Distinguir solicitudes pendientes al terminar la ventana de un fallo confirmado del servicio. Conservar también los errores brutos del reporte.
9. Aplicar los umbrales definidos en el README y detener la escalada al incumplirlos. Una detención es un resultado medido; no implica que se haya probado el nivel 10x.
10. Al reiniciar n8n o perder el índice en memoria, recargar la guía. Para otra infraestructura o un almacén persistente hace falta diseñar y probar esa adaptación.

El archivo exportado conserva los nombres de la instancia original, incluida la etiqueta “prueba”, para mantener la trazabilidad con las capturas. No contiene las claves de sus credenciales. La guía es un documento académico y las pruebas usan datos ficticios.
