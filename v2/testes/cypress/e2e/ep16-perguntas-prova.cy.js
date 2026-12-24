import provas from '../fixtures/perguntas-prova.json'

const versao = Cypress.expose('ia') || '1.0'

const confere = {
  contem: (resposta, valor) => expect(resposta).to.include(valor),
  nao: (resposta, valor) => expect(resposta).to.not.include(valor),
  max: (resposta, valor) => expect(resposta.split(' ').length).to.be.at.most(valor),
  pt: (resposta) => expect(resposta).to.not.match(/\b(the|you|can|your)\b/i),
}

describe(`Perguntas-prova na versão ${versao}`, () => {
  provas.forEach(({ pergunta, criterios }) => {
    it(pergunta, () => {
      cy.abrirV2(`perguntar.html?ia=${versao}`)
      cy.get('[data-test="campo-pergunta"]').type(pergunta)
      cy.get('[data-test="perguntar"]').click()
      cy.get('[data-test="resposta-ia"]').invoke('text').then((resposta) => {
        criterios.forEach(({ tipo, valor }) => confere[tipo](resposta, valor))
      })
    })
  })
})
