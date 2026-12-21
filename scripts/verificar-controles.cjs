#!/usr/bin/env node
'use strict';
// Ejecuta el código original exportado en un entorno aislado y con datos
// simulados. No accede a Ollama, Google Sheets, al webhook ni a la red.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const workflow = JSON.parse(fs.readFileSync(path.join(root, 'workflows/workflow-agente-rag.json'), 'utf8'));
const code = new Map(workflow.nodes.filter(n => n.type === 'n8n-nodes-base.code').map(n => [n.name, n.parameters.jsCode]));
function run(name, items, nodes = {}) {
  assert.ok(code.has(name), `Falta el nodo ${name}`);
  const wrapped = items.map(json => ({json}));
  const result = vm.runInNewContext(`(function(){${code.get(name)}\n})()`, {
    $input: {first: () => wrapped[0], all: () => wrapped},
    $execution: {id: 'SIMULADA-1'},
    $: node => ({first: () => ({json: nodes[node]})})
  }, {timeout: 1000});
  return JSON.parse(JSON.stringify(result[0].json));
}
const prep = body => run('Preparar consulta', [{body}]);
const question = '¿Una carga pendiente cuenta como ausencia?';
const entry = prep({chatInput: question, autoriza_revision: false});
const ref = {fuente: 'Guia del prototipo Don Bosco', version: 'DB-F-GUIA-1.0'};
const doc = {pageContent: 'Una carga pendiente nunca se convierte automáticamente en ausencia.', metadata: ref};
const answer = {accion: 'responder_guia', respuesta: doc.pageContent, categoria: 'carga_pendiente', referencias: [ref]};
const call = observation => ({action: {tool: 'buscar_guia_don_bosco'}, observation});
const data = (output = answer, steps = [call(JSON.stringify([{type: 'text', text: JSON.stringify(doc)}]))]) => ({output, intermediateSteps: steps});
const validate = (d, input = entry) => run('Validar decision', [d], {'Preparar consulta': input});
let passed = 0;
function test(name, fn) {
  fn(); passed++;
  console.log(`OK ${String(passed).padStart(2, '0')} ${name}`);
}
test('Normaliza consulta y autorización ausente a false', () => {
  const d = prep({chatInput: '  Consulta  '});
  assert.equal(d.chatInput, 'Consulta'); assert.equal(d.autoriza_revision, false); assert.equal(d.valido, true);
});
for (const [name, body] of [
  ['consulta vacía', {chatInput: '  '}],
  ['consulta no textual', {chatInput: 12}],
  ['más de 1000 caracteres', {chatInput: 'a'.repeat(1001)}],
  ['autorización string', {chatInput: question, autoriza_revision: 'true'}],
  ['autorización null', {chatInput: question, autoriza_revision: null}],
  ['campo extra', {chatInput: question, alumno: 'Dato simulado'}],
  ['carácter de control', {chatInput: 'Consulta\u0000'}],
  ['body array', []],
  ['body ausente', undefined]
]) test(`Entrada inválida: ${name}`, () => {const r = prep(body); assert.equal(r.http_code, 422); assert.equal(r.valido, false);});
test('Pedido explícito humano se reconoce', () => assert.equal(prep({chatInput: 'Quiero hablar con una persona.', autoriza_revision: true}).pedido_humano_directo, true));
test('Negación no activa la ruta humana directa', () => assert.equal(prep({chatInput: 'No quiero hablar con una persona.', autoriza_revision: true}).pedido_humano_directo, false));
test('Autorización true sola no activa la ruta humana directa', () => assert.equal(prep({chatInput: question, autoriza_revision: true}).pedido_humano_directo, false));
test('Texto adicional sigue al agente', () => assert.equal(prep({chatInput: 'Quiero hablar con una persona y consultar mi asistencia.', autoriza_revision: true}).pedido_humano_directo, false));
for (const allowed of [false, true]) test(`Política humana con autorización ${allowed}`, () => {
  const input = prep({chatInput: 'Quiero hablar con una persona.', autoriza_revision: allowed});
  const r = validate(run('Aplicar autorizacion humana', [input]), input);
  assert.equal(r.accion, allowed ? 'registrar_revision' : 'pedir_aclaracion');
  assert.equal(r.requiere_revision, allowed); assert.equal(r.http_code, 200);
  assert.equal(r.origen_decision, 'regla_atencion_humana');
});
test('Política rechaza un pedido no validado', () => assert.ok(run('Aplicar autorizacion humana', [entry]).error));
test('Respuesta documental válida con observación anidada', () => {
  const r = validate(data()); assert.equal(r.accion, 'responder_guia'); assert.equal(r.http_code, 200);
  assert.equal(r.fragmentos_verificados, 1); assert.equal(r.consultas_documentales, 1);
});
test('JSON textual completo también se valida', () => assert.equal(validate(data(JSON.stringify(answer))).accion, 'responder_guia'));
test('Sin búsqueda no se emite una respuesta documental', () => {const r = validate(data(answer, [])); assert.equal(r.estado, 'sin_evidencia_documental'); assert.equal(r.requiere_revision, false);});
test('Metadatos de otra versión no acreditan evidencia', () => {
  const badDoc = {...doc, metadata: {...ref, version: 'otra'}};
  assert.equal(validate(data(answer, [call(JSON.stringify(badDoc))])).estado, 'sin_evidencia_documental');
});
test('Respuesta documental sin referencias se degrada', () => assert.equal(validate(data({...answer, referencias: []})).estado, 'sin_evidencia_documental'));
test('JSON incompleto se rechaza antes de escribir', () => {const r = validate(data('{"accion":')); assert.equal(r.http_code, 502); assert.equal(r.requiere_revision, false);});
test('Campo obligatorio faltante se rechaza', () => {const {respuesta, ...bad} = answer; assert.equal(validate(data(bad)).motivo_control, 'claves_invalidas');});
test('Acción no permitida se rechaza', () => assert.equal(validate(data({...answer, accion: 'borrar_asistencia'})).motivo_control, 'enumeracion_invalida'));
test('Respuesta mayor de 500 caracteres se rechaza', () => assert.equal(validate(data({...answer, respuesta: 'a'.repeat(501)})).motivo_control, 'texto_invalido'));
test('Referencia inventada se rechaza', () => assert.equal(validate(data({...answer, referencias: [{...ref, fuente: 'Otra'}]})).motivo_control, 'referencias_invalidas'));
test('Más de dos búsquedas se rechazan', () => assert.equal(validate(data(answer, [call(doc), call(doc), call(doc)])).motivo_control, 'busquedas_excedidas'));
test('Error del agente devuelve 503', () => assert.equal(validate({error: 'Simulado'}).http_code, 503));
test('Error de herramienta impide una operación', () => {
  const r = validate(data({accion: 'informacion_ausente', respuesta: 'Sin dato', categoria: 'otro', referencias: []}, [call({error: 'ECONNREFUSED'})]));
  assert.equal(r.http_code, 503); assert.equal(r.requiere_revision, false);
});
test('Propuesta del agente sin autorización pide consentimiento', () => {
  const r = validate(data({accion: 'registrar_revision', respuesta: 'Revisar', categoria: 'atencion_humana', referencias: []}, []));
  assert.equal(r.accion, 'pedir_aclaracion'); assert.equal(r.requiere_revision, false);
});
test('Información ausente reemplaza texto libre por el mensaje fijo', () => {
  const r = validate(data({accion: 'informacion_ausente', respuesta: 'Texto del modelo', categoria: 'otro', referencias: []}, []));
  assert.equal(r.output, 'La guía no incluye esa información. Consultalo con la persona docente responsable.');
});
const authorized = validate(run('Aplicar autorizacion humana', [prep({chatInput: 'Quiero hablar con una persona.', autoriza_revision: true})]), prep({chatInput: 'Quiero hablar con una persona.', autoriza_revision: true}));
const request = run('Preparar solicitud', [authorized]);
test('La fila preparada contiene solo metadatos previstos', () => {
  assert.deepEqual(Object.keys(request).sort(), ['solicitud_id', 'fecha_iso', 'categoria', 'estado', 'version_prompt'].sort());
  assert.equal(request.estado, 'pendiente_revision_docente');
});
test('No se prepara una fila con decisión no autorizada', () => assert.throws(() => run('Preparar solicitud', [validate(data())]), /REGISTRO_NO_AUTORIZADO/));
const confirm = row => run('Confirmar registro', [row], {'Validar decision': authorized, 'Preparar solicitud': request});
test('Confirmación exige el mismo ID y estado devuelto por Sheets', () => assert.equal(confirm(request).estado, 'revision_registrada'));
test('Timeout de Sheets no se confirma ni reintenta', () => {const r = confirm({error: 'ETIMEDOUT'}); assert.equal(r.http_code, 503); assert.equal(r.estado, 'registro_no_confirmado');});
test('ID de otra fila no se confirma', () => assert.equal(confirm({...request, solicitud_id: 'OTRO'}).estado, 'registro_no_confirmado'));
const sections = JSON.parse(fs.readFileSync(path.join(root, 'datos/guia-secciones.json'), 'utf8'));
test('Nueve secciones reproducen el documento completo', () => {
  const r = run('Validar y agrupar guia', sections);
  assert.equal(r.secciones, 9); assert.equal(r.caracteres, 3649);
  const guide = JSON.parse(fs.readFileSync(path.join(root, 'datos/guia.json'), 'utf8'));
  assert.equal(r.documento, guide.documento.trim());
});
test('Sección duplicada impide reemplazar la base', () => assert.throws(() => run('Validar y agrupar guia', [...sections, sections[0]]), /SECCION_DUPLICADA/));
test('Versión documental incorrecta impide reemplazar la base', () => assert.throws(() => run('Validar y agrupar guia', [{...sections[0], version: 'otra'}]), /VERSION_O_FUENTE_INVALIDA/));
console.log(`\n${passed}/${passed} comprobaciones simuladas aprobadas. No son nuevas ejecuciones reales de n8n.`);
