describe('Aviso de card em teste', () => {
  it('avisa o time no FlowChat', () => {
    cy.abrirV2('quadro.html?ep=27')
    cy.get('[data-test="ligar-aviso"]').check()
    cy.get('[data-test="mover-FD-231"]').click()
    cy.get('[data-test="coluna-teste"]').should('contain', 'FD-231')

    cy.visit('v2/chat.html')
    cy.get('[data-test="aviso-em-teste"]').should('contain', 'FD-231')
  })
})
