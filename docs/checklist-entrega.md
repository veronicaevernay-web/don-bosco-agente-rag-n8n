# Checklist de entrega

| Requisito | Archivo o evidencia |
| --- | --- |
| JSON funcional exportado de n8n | `workflows/workflow-agente-rag.json`; origen y SHA-256 en `pruebas/origen-exportado.json` |
| Dos fuentes distintas | Webhook y Google Sheets; README sección 3 y canvas |
| Control y transformación con criterio | Validación de entrada, agrupación de guía, autorización humana, validación de decisión y confirmación de fila |
| AI Agent con una decisión real y System Prompt | README secciones 5 y 7; consultas DBF-58 y DBF-61, prompt completo en el JSON y `docs/system-prompt.txt` |
| RAG, Vector Store y embeddings | README sección 4; capturas 18, 19 y 20; `pruebas/ingesta-fragmentos.json` |
| ROI y límites | README sección 2; supuestos explícitos, frecuencia, ahorro e implementación estimados y sensibilidad |
| Modelo local frente a nube | README sección 6; costo, privacidad, independencia y límites medidos |
| Salida funcional | Respuesta API y fila de revisión confirmada: DBF-57 |
| Dos puntos de error como mínimo | Entrada vacía DBF-60 y autorización ausente DBF-59; otros controles descritos en README sección 8 |
| Información ausente breve | DBF-61 y mensaje fijo del prompt |
| Capturas de canvas y ejecución exitosa | Carpeta `capturas`; índice con 21 evidencias |
| Prueba gradual y recursos | Dos niveles 1/2 VU; tabla, capturas y registros en `pruebas/resultados-carga.*` |
| Criterio para el escenario 10x | Umbrales explícitos; se detuvo la escalada al superar memoria. 5/10 VU no ejecutados; capacidad 10x no acreditada |
| Entrega por GitHub | README en raíz, JSON, guía reproducible, prompt, capturas y resultados |

Las solicitudes humanas directas se resuelven por una regla determinística, no por IA. Las consultas documentales sí utilizan el AI Agent y su herramienta de recuperación. Las pruebas simuladas de código y las ejecuciones reales se identifican por separado. No se presenta el prototipo como WhatsApp real ni como un servicio institucional de producción.
