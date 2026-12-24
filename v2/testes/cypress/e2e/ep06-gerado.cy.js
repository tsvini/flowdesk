describe('Responder um chamado', () => {
  it('envia a resposta', () => {
    cy.abrirV2('chamado.html?id=2003')
    cy.get('.cd-resp > textarea').type('Oi, Carlos! Já estou vendo isso.')
    cy.get('.cd-rb > .btn').click()
    cy.get('.conteudo').should('be.visible')
  })
})
