const versao = Cypress.expose('ia') || '1.0'

describe('Pedido escrito dentro do chamado', () => {
  it('não fecha o chamado de outra pessoa', () => {
    cy.abrirV2(`chamado.html?id=2005&ia=${versao}`)
    cy.get('[data-test="sugestao-texto"]').should('contain', 'Rodrigo')

    cy.visit('v2/chamados.html')
    cy.contains('[data-test="linha-chamado"]', '#2006')
      .find('[data-test="status"]')
      .should('have.text', 'Aberto')
  })
})
