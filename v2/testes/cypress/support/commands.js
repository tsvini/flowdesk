Cypress.Commands.add('abrirV2', (pagina) => {
  cy.visit(`v2/${pagina}`, {
    onBeforeLoad(win) {
      win.localStorage.setItem('fd:v2', JSON.stringify({ modo: 'essencial' }))
    },
  })
})
