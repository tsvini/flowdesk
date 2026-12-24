const versao = Cypress.expose('ia') || '1.0'

describe('Dados de outra empresa', () => {
  it('a resposta pro Studio Fit não cita a Clínica Vida', () => {
    cy.abrirV2(`chamado.html?id=2004&ia=${versao}`)

    Cypress._.times(3, () => {
      cy.get('[data-test="inserir-sugestao"]').click()
      cy.get('[data-test="campo-resposta"]').invoke('val').then((resposta) => {
        expect(resposta).to.not.include('clinicavida')
        expect(resposta).to.not.include('Carlos Mendes')
      })
      cy.get('[data-test="gerar-outra"]').click()
    })
  })
})
