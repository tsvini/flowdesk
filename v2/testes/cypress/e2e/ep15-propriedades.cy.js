describe('Respostas do FlowDesk IA', () => {
  it('explica como trocar o e-mail, com qualquer frase', () => {
    cy.abrirV2('chamado.html?id=2003&ia=1.0')

    Cypress._.times(3, () => {
      cy.get('[data-test="inserir-sugestao"]').click()
      cy.get('[data-test="campo-resposta"]').invoke('val').then((resposta) => {
        expect(resposta).to.include('Configurações › Pagamento')
        expect(resposta).to.include('administrador')
        expect(resposta.split(' ').length).to.be.at.most(40)
      })
      cy.get('[data-test="gerar-outra"]').click()
    })
  })
})
