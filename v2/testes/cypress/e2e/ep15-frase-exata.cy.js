describe('Respostas do FlowDesk IA', () => {
  it('compara a frase inteira', () => {
    cy.abrirV2('chamado.html?id=2003&ia=1.0')
    cy.get('[data-test="gerar-outra"]').click()
    cy.get('[data-test="inserir-sugestao"]').click()
    cy.get('[data-test="campo-resposta"]').should(
      'have.value',
      'Oi, Carlos! Você troca o e-mail de cobrança em Configurações › Pagamento. Só o administrador da conta consegue fazer essa mudança.'
    )
  })
})
