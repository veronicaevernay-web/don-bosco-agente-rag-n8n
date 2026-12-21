pm.test("HTTP 200", function () {
    pm.response.to.have.status(200);
});
pm.test("Respuesta RAG válida", function () {
    const datos = pm.response.json();
    pm.expect(datos.accion).to.eql("responder_guia");
    pm.expect(datos.requiere_revision).to.eql(false);
    pm.expect(datos.mensaje).to.be.a("string").and.not.empty;
});
