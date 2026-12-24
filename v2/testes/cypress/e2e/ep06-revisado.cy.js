describe('Responder um chamado', () => {
  it('envia a resposta', () => {
    cy.abrirV2('chamado.html?id=2003')
    cy.get('[data-test="campo-resposta"]').type('Oi, Carlos! Já estou vendo isso.')
    cy.get('[data-test="enviar-resposta"]').click()
    cy.get('[data-test="mensagem-atendente"]').should('contain', 'Já estou vendo isso')
  })
})
